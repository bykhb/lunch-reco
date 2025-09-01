const express = require('express');
const db = require('../config/database');
const router = express.Router();

// GET /api/analytics/user/:username - Get user-specific analytics
router.get('/user/:username', async (req, res) => {
  try {
    const { username } = req.params;
    
    // Basic stats
    const basicStats = await db.get(`
      SELECT 
        COUNT(*) as total_meals,
        COUNT(DISTINCT restaurant_name) as unique_restaurants,
        MIN(date) as first_meal,
        MAX(date) as last_meal
      FROM meals 
      WHERE user_name LIKE ?
    `, [`%${username}%`]);

    // Favorite dishes
    const favoriteDishes = await db.all(`
      SELECT restaurant_name, COUNT(*) as count
      FROM meals 
      WHERE user_name LIKE ?
      GROUP BY restaurant_name
      ORDER BY count DESC
      LIMIT 10
    `, [`%${username}%`]);

    // Day of week analysis
    const dayAnalysis = await db.all(`
      SELECT day_of_week, COUNT(*) as count
      FROM meals 
      WHERE user_name LIKE ?
      GROUP BY day_of_week
      ORDER BY count DESC
    `, [`%${username}%`]);

    // Monthly activity
    const monthlyActivity = await db.all(`
      SELECT 
        strftime('%Y-%m', date) as month,
        COUNT(*) as meal_count
      FROM meals 
      WHERE user_name LIKE ?
      GROUP BY strftime('%Y-%m', date)
      ORDER BY month DESC
      LIMIT 12
    `, [`%${username}%`]);

    // Recent meals (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const recentMeals = await db.all(`
      SELECT *
      FROM meals 
      WHERE user_name LIKE ? AND date >= ?
      ORDER BY date DESC
    `, [`%${username}%`, thirtyDaysAgo.toISOString().split('T')[0]]);

    // Diversity score (unique restaurants / total meals * 100)
    const diversityScore = basicStats.total_meals > 0 
      ? Math.round((basicStats.unique_restaurants / basicStats.total_meals) * 100)
      : 0;

    res.json({
      user: username,
      basicStats: {
        ...basicStats,
        diversityScore
      },
      favoriteDishes,
      dayAnalysis,
      monthlyActivity,
      recentMealsCount: recentMeals.length,
      generatedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error generating user analytics:', error);
    res.status(500).json({ error: 'Failed to generate analytics' });
  }
});

// GET /api/analytics/overview - Get overall system analytics
router.get('/overview', async (req, res) => {
  try {
    // Overall stats
    const overallStats = await db.get(`
      SELECT 
        COUNT(*) as total_meals,
        COUNT(DISTINCT user_name) as total_users,
        COUNT(DISTINCT restaurant_name) as total_restaurants,
        MIN(date) as first_meal,
        MAX(date) as last_meal
      FROM meals
    `);

    // Most popular restaurants
    const popularRestaurants = await db.all(`
      SELECT restaurant_name, COUNT(*) as visit_count
      FROM meals
      GROUP BY restaurant_name
      ORDER BY visit_count DESC
      LIMIT 10
    `);

    // Most active users
    const activeUsers = await db.all(`
      SELECT user_name, COUNT(*) as meal_count
      FROM meals
      GROUP BY user_name
      ORDER BY meal_count DESC
      LIMIT 10
    `);

    // Activity by day of week
    const dayActivity = await db.all(`
      SELECT day_of_week, COUNT(*) as count
      FROM meals
      GROUP BY day_of_week
      ORDER BY 
        CASE day_of_week
          WHEN '월' THEN 1
          WHEN '화' THEN 2
          WHEN '수' THEN 3
          WHEN '목' THEN 4
          WHEN '금' THEN 5
          WHEN '토' THEN 6
          WHEN '일' THEN 7
        END
    `);

    // Monthly trends
    const monthlyTrends = await db.all(`
      SELECT 
        strftime('%Y-%m', date) as month,
        COUNT(*) as meal_count,
        COUNT(DISTINCT user_name) as active_users
      FROM meals
      GROUP BY strftime('%Y-%m', date)
      ORDER BY month DESC
      LIMIT 12
    `);

    res.json({
      overallStats,
      popularRestaurants,
      activeUsers,
      dayActivity,
      monthlyTrends,
      generatedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error generating overview analytics:', error);
    res.status(500).json({ error: 'Failed to generate overview analytics' });
  }
});

// GET /api/analytics/recommendations/:username - Get recommendation data for user
router.get('/recommendations/:username', async (req, res) => {
  try {
    const { username } = req.params;
    
    // Get user's recent meals (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const recentMeals = await db.all(`
      SELECT restaurant_name
      FROM meals 
      WHERE user_name LIKE ? AND date >= ?
    `, [`%${username}%`, sevenDaysAgo.toISOString().split('T')[0]]);

    const recentRestaurants = recentMeals.map(m => m.restaurant_name);

    // Get all restaurants user hasn't visited recently
    const unvisitedRecently = await db.all(`
      SELECT DISTINCT restaurant_name, COUNT(*) as total_visits
      FROM meals
      WHERE restaurant_name NOT IN (${recentRestaurants.map(() => '?').join(',') || 'NULL'})
      GROUP BY restaurant_name
      ORDER BY total_visits DESC
      LIMIT 10
    `, recentRestaurants);

    // Get user's favorite day patterns
    const userDayPattern = await db.all(`
      SELECT day_of_week, COUNT(*) as count
      FROM meals
      WHERE user_name LIKE ?
      GROUP BY day_of_week
      ORDER BY count DESC
    `, [`%${username}%`]);

    // Get restaurants similar users like
    const similarUserRecommendations = await db.all(`
      SELECT m2.restaurant_name, COUNT(*) as recommendation_score
      FROM meals m1
      JOIN meals m2 ON m1.restaurant_name = m2.restaurant_name 
        AND m1.user_name != m2.user_name
      WHERE m1.user_name LIKE ?
        AND m2.restaurant_name NOT IN (${recentRestaurants.map(() => '?').join(',') || 'NULL'})
      GROUP BY m2.restaurant_name
      ORDER BY recommendation_score DESC
      LIMIT 5
    `, [`%${username}%`, ...recentRestaurants]);

    res.json({
      user: username,
      recentMeals: recentRestaurants,
      unvisitedRecently,
      userDayPattern,
      similarUserRecommendations,
      generatedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error generating recommendations:', error);
    res.status(500).json({ error: 'Failed to generate recommendations' });
  }
});

module.exports = router;
