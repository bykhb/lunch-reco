const express = require('express');
const db = require('../config/database');
const router = express.Router();

// POST /api/chat/message - Send message to ChatGPT with context
router.post('/message', async (req, res) => {
  try {
    const { message, user_name, location } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Get user context if provided
    let userContext = null;
    if (user_name) {
      userContext = await getUserContext(user_name);
    }

    // Get location-based restaurants if location provided
    let nearbyRestaurants = [];
    if (location?.lat && location?.lng) {
      nearbyRestaurants = await getNearbyRestaurants(location.lat, location.lng);
    }

    // Build context for ChatGPT
    const context = buildChatContext({
      userContext,
      nearbyRestaurants,
      location,
      message
    });

    // If OpenAI API key is configured, make API call
    if (process.env.OPENAI_API_KEY) {
      try {
        const response = await callOpenAI(message, context);
        res.json({
          success: true,
          message: response,
          context: {
            userMealsCount: userContext?.totalMeals || 0,
            nearbyRestaurantsCount: nearbyRestaurants.length
          }
        });
      } catch (apiError) {
        console.error('OpenAI API error:', apiError);
        // Fallback to local response
        const fallbackResponse = generateFallbackResponse(message, userContext);
        res.json({
          success: false,
          message: fallbackResponse,
          error: 'OpenAI API 오류가 발생했습니다. 기본 추천을 제공합니다.',
          context: {
            userMealsCount: userContext?.totalMeals || 0,
            nearbyRestaurantsCount: nearbyRestaurants.length
          }
        });
      }
    } else {
      // Use local fallback response
      const fallbackResponse = generateFallbackResponse(message, userContext);
      res.json({
        success: false,
        message: fallbackResponse,
        warning: 'OpenAI API 키가 설정되지 않았습니다.',
        context: {
          userMealsCount: userContext?.totalMeals || 0,
          nearbyRestaurantsCount: nearbyRestaurants.length
        }
      });
    }

  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ error: 'Failed to process chat message' });
  }
});

// Helper function to get user context
async function getUserContext(userName) {
  try {
    // Get user's basic stats
    const userStats = await db.get(`
      SELECT 
        COUNT(*) as totalMeals,
        COUNT(DISTINCT restaurant_name) as uniqueRestaurants,
        MAX(date) as lastMeal
      FROM meals
      WHERE user_name LIKE ?
    `, [`%${userName}%`]);

    // Get user's favorite dishes
    const favoriteDishes = await db.all(`
      SELECT restaurant_name, COUNT(*) as count
      FROM meals
      WHERE user_name LIKE ?
      GROUP BY restaurant_name
      ORDER BY count DESC
      LIMIT 5
    `, [`%${userName}%`]);

    // Get recent meals (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const recentMeals = await db.all(`
      SELECT restaurant_name, date
      FROM meals
      WHERE user_name LIKE ? AND date >= ?
      ORDER BY date DESC
    `, [`%${userName}%`, sevenDaysAgo.toISOString().split('T')[0]]);

    // Get day preferences
    const dayPreferences = await db.all(`
      SELECT day_of_week, COUNT(*) as count
      FROM meals
      WHERE user_name LIKE ?
      GROUP BY day_of_week
      ORDER BY count DESC
    `, [`%${userName}%`]);

    return {
      userName,
      totalMeals: userStats?.totalMeals || 0,
      uniqueRestaurants: userStats?.uniqueRestaurants || 0,
      lastMeal: userStats?.lastMeal,
      favoriteDishes,
      recentMeals,
      dayPreferences
    };
  } catch (error) {
    console.error('Error getting user context:', error);
    return null;
  }
}

// Helper function to get nearby restaurants
async function getNearbyRestaurants(lat, lng) {
  try {
    // Get popular restaurants from database
    const restaurants = await db.all(`
      SELECT 
        restaurant_name,
        COUNT(*) as visit_count,
        AVG(rating) as avg_rating
      FROM meals
      WHERE restaurant_name IS NOT NULL
      GROUP BY restaurant_name
      ORDER BY visit_count DESC
      LIMIT 10
    `);

    return restaurants.map(r => ({
      name: r.restaurant_name,
      visitCount: r.visit_count,
      rating: r.avg_rating || 4.0
    }));
  } catch (error) {
    console.error('Error getting nearby restaurants:', error);
    return [];
  }
}

// Helper function to build context for ChatGPT
function buildChatContext({ userContext, nearbyRestaurants, location, message }) {
  let context = '사용자의 점심 메뉴 추천을 위한 정보:\n\n';

  if (userContext) {
    context += `현재 사용자: ${userContext.userName}\n`;
    context += `총 식사 기록: ${userContext.totalMeals}회\n`;
    context += `고유 식당 수: ${userContext.uniqueRestaurants}개\n`;

    if (userContext.favoriteDishes.length > 0) {
      context += '\n자주 가는 식당:\n';
      userContext.favoriteDishes.forEach((dish, index) => {
        context += `${index + 1}. ${dish.restaurant_name} (${dish.count}회)\n`;
      });
    }

    if (userContext.recentMeals.length > 0) {
      context += '\n최근 7일 식사 기록:\n';
      userContext.recentMeals.forEach(meal => {
        context += `- ${meal.date}: ${meal.restaurant_name}\n`;
      });
    }

    if (userContext.dayPreferences.length > 0) {
      const topDay = userContext.dayPreferences[0];
      context += `\n가장 자주 식사하는 요일: ${topDay.day_of_week}요일 (${topDay.count}회)\n`;
    }
  }

  if (nearbyRestaurants.length > 0) {
    context += '\n주변 인기 식당:\n';
    nearbyRestaurants.slice(0, 5).forEach((restaurant, index) => {
      context += `${index + 1}. ${restaurant.name} (방문 ${restaurant.visitCount}회, 평점 ${restaurant.rating.toFixed(1)})\n`;
    });
  }

  if (location) {
    context += `\n현재 위치: 위도 ${location.lat}, 경도 ${location.lng}\n`;
  }

  const now = new Date();
  const dayOfWeek = ['일', '월', '화', '수', '목', '금', '토'][now.getDay()];
  context += `\n현재 시간: ${now.toLocaleString('ko-KR')} (${dayOfWeek}요일)\n`;

  return context;
}

// Helper function to call OpenAI API
async function callOpenAI(message, context) {
  const systemPrompt = `당신은 점심 메뉴 추천 전문가입니다. 사용자의 점심 식사 기록을 분석하여 개인화된 메뉴를 추천해주세요.

역할과 특성:
- 친근하고 도움이 되는 톤으로 대화하세요
- 한국어로 응답하세요
- 사용자의 식사 패턴, 선호도, 최근 식사 기록을 고려하세요
- 건강한 식단의 다양성을 권장하세요
- 사용자의 현재 위치 주변 맛집 정보도 고려하세요

응답 형식:
- 추천 이유를 간단히 설명하세요
- 구체적인 메뉴나 음식점을 제안하세요
- 영양 균형이나 계절성도 고려하세요
- 이모지를 적절히 사용하여 친근감을 표현하세요`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`
    },
    body: JSON.stringify({
      model: 'gpt-3.5-turbo',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'system', content: context },
        { role: 'user', content: message }
      ],
      max_tokens: 500,
      temperature: 0.7
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

// Helper function to generate fallback response
function generateFallbackResponse(message, userContext) {
  const lowerMessage = message.toLowerCase();

  if (lowerMessage.includes('안녕') || lowerMessage.includes('hi')) {
    return userContext 
      ? `안녕하세요 ${userContext.userName}님! 점심 메뉴 추천을 도와드릴게요. 🍽️`
      : '안녕하세요! 점심 메뉴 추천을 도와드릴게요. 🍽️';
  }

  if (lowerMessage.includes('오늘') && lowerMessage.includes('점심')) {
    if (userContext && userContext.favoriteDishes.length > 0) {
      const suggestion = userContext.favoriteDishes[Math.floor(Math.random() * userContext.favoriteDishes.length)];
      return `오늘 점심으로 ${suggestion.restaurant_name} 어떠세요? 😊 자주 가시는 곳이니까 맛있을 거예요!`;
    }
    return '오늘 점심으로 맛있는 한식은 어떠세요? 😊';
  }

  if (lowerMessage.includes('추천')) {
    if (userContext) {
      return `${userContext.userName}님의 기록을 보니 총 ${userContext.totalMeals}번의 식사 기록이 있네요! 더 정확한 추천을 위해 OpenAI API를 설정해주세요. 🔑`;
    }
    return '맛있는 메뉴를 추천해드리고 싶지만, 더 정확한 추천을 위해 OpenAI API를 설정해주세요! 🔑';
  }

  return 'OpenAI API가 설정되지 않아 기본 응답만 가능합니다. 더 스마트한 추천을 위해 API 키를 설정해주세요! ⚙️';
}

module.exports = router;
