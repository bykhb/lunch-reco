class ChatGPTService {
    constructor() {
        this.chatHistory = [];
        this.isApiAvailable = !!CONFIG.OPENAI_API_KEY;
        this.systemPrompt = this.createSystemPrompt();
    }

    createSystemPrompt() {
        return `당신은 점심 메뉴 추천 전문가입니다. 사용자의 점심 식사 기록을 분석하여 개인화된 메뉴를 추천해주세요.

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
- 이모지를 적절히 사용하여 친근감을 표현하세요

금지사항:
- 의학적 조언은 하지 마세요
- 개인정보는 요청하지 마세요
- 부정확한 영양 정보는 제공하지 마세요`;
    }

    async sendMessage(userMessage, context = {}) {
        if (!this.isApiAvailable) {
            console.warn('ChatGPT API not available, using fallback');
            return this.getFallbackResponse(userMessage, context);
        }

        try {
            const messages = this.buildMessages(userMessage, context);
            
            const response = await fetch(CONFIG.OPENAI_API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${CONFIG.OPENAI_API_KEY}`
                },
                body: JSON.stringify({
                    model: CONFIG.MODEL,
                    messages: messages,
                    max_tokens: 500,
                    temperature: 0.7,
                    presence_penalty: 0.1,
                    frequency_penalty: 0.1
                })
            });

            if (!response.ok) {
                throw new Error(`API request failed: ${response.status}`);
            }

            const data = await response.json();
            const aiResponse = data.choices[0].message.content;

            // Add to chat history
            this.addToChatHistory(userMessage, aiResponse);

            return {
                success: true,
                message: aiResponse,
                usage: data.usage
            };

        } catch (error) {
            console.error('ChatGPT API Error:', error);
            return {
                success: false,
                message: this.getFallbackResponse(userMessage, context),
                error: error.message
            };
        }
    }

    buildMessages(userMessage, context) {
        const messages = [
            { role: 'system', content: this.systemPrompt }
        ];

        // Add context about user's meal history
        if (context.mealData && context.mealData.length > 0) {
            const contextMessage = this.buildContextMessage(context);
            messages.push({ role: 'system', content: contextMessage });
        }

        // Add recent chat history (last 10 exchanges)
        const recentHistory = this.chatHistory.slice(-10);
        recentHistory.forEach(exchange => {
            messages.push({ role: 'user', content: exchange.user });
            messages.push({ role: 'assistant', content: exchange.assistant });
        });

        // Add current user message
        messages.push({ role: 'user', content: userMessage });

        return messages;
    }

    buildContextMessage(context) {
        let contextStr = '사용자의 정보:\n';

        // Current user context
        if (context.currentUser) {
            contextStr += `\n현재 사용자: ${context.currentUser}\n`;
            
            if (context.userMeals && context.userMeals.length > 0) {
                contextStr += `\n${context.currentUser}님의 식사 기록 (${context.userMeals.length}개):\n`;
                
                // Recent user meals
                const recentUserMeals = context.userMeals
                    .sort((a, b) => b.dateObj - a.dateObj)
                    .slice(0, 8);
                
                recentUserMeals.forEach(meal => {
                    contextStr += `- ${meal.date} (${meal.day}): ${meal.dish}\n`;
                });

                // User's favorite dishes
                const userDishFreq = {};
                context.userMeals.forEach(meal => {
                    userDishFreq[meal.dish] = (userDishFreq[meal.dish] || 0) + 1;
                });

                const userTopDishes = Object.entries(userDishFreq)
                    .sort(([,a], [,b]) => b - a)
                    .slice(0, 3);

                contextStr += `\n${context.currentUser}님이 자주 먹는 메뉴:\n`;
                userTopDishes.forEach(([dish, count], index) => {
                    contextStr += `${index + 1}. ${dish} (${count}회)\n`;
                });

                // User eating patterns
                const userDayFreq = {};
                context.userMeals.forEach(meal => {
                    userDayFreq[meal.day] = (userDayFreq[meal.day] || 0) + 1;
                });
                const favoriteDay = Object.keys(userDayFreq).reduce((a, b) => 
                    userDayFreq[a] > userDayFreq[b] ? a : b, '');
                
                contextStr += `\n${context.currentUser}님의 식사 패턴:\n`;
                contextStr += `- 가장 자주 먹는 요일: ${favoriteDay}요일\n`;
                contextStr += `- 메뉴 다양성: ${Object.keys(userDishFreq).length}가지 메뉴\n`;
            } else {
                contextStr += `\n${context.currentUser}님의 개별 식사 기록을 찾을 수 없습니다.\n`;
            }
        }

        // Overall meal history for context
        if (context.mealData && context.mealData.length > 0) {
            const recentMeals = context.mealData.slice(-10);
            contextStr += `\n전체 식사 기록 (최근 ${recentMeals.length}개):\n`;
            recentMeals.forEach(meal => {
                contextStr += `- ${meal.date} (${meal.day}): ${meal.dish} (${meal.name})\n`;
            });

            // Overall frequency analysis
            const dishFreq = {};
            context.mealData.forEach(meal => {
                dishFreq[meal.dish] = (dishFreq[meal.dish] || 0) + 1;
            });

            const topDishes = Object.entries(dishFreq)
                .sort(([,a], [,b]) => b - a)
                .slice(0, 5);

            contextStr += `\n전체 인기 메뉴 TOP 5:\n`;
            topDishes.forEach(([dish, count], index) => {
                contextStr += `${index + 1}. ${dish} (${count}회)\n`;
            });
        }

        // Location info
        if (context.location) {
            contextStr += `\n현재 위치: ${context.location.name || '위치 정보 사용 가능'}`;
        }

        // Nearby restaurants
        if (context.nearbyRestaurants && context.nearbyRestaurants.length > 0) {
            contextStr += `\n\n주변 맛집 정보:\n`;
            context.nearbyRestaurants.slice(0, 5).forEach(restaurant => {
                contextStr += `- ${restaurant.name} (${restaurant.category}, ${restaurant.distance}m, ⭐${restaurant.rating})\n`;
            });
        }

        // Current time context
        const now = new Date();
        const timeStr = now.toLocaleString('ko-KR');
        const dayOfWeek = ['일', '월', '화', '수', '목', '금', '토'][now.getDay()];
        contextStr += `\n현재 시간: ${timeStr} (${dayOfWeek}요일)`;

        return contextStr;
    }

    addToChatHistory(userMessage, assistantResponse) {
        this.chatHistory.push({
            user: userMessage,
            assistant: assistantResponse,
            timestamp: new Date().toISOString()
        });

        // Keep only recent history
        if (this.chatHistory.length > CONFIG.MAX_CHAT_HISTORY) {
            this.chatHistory = this.chatHistory.slice(-CONFIG.MAX_CHAT_HISTORY);
        }
    }

    getFallbackResponse(userMessage, context) {
        // Simple fallback responses when API is not available
        const lowerMessage = userMessage.toLowerCase();

        if (lowerMessage.includes('안녕') || lowerMessage.includes('hi')) {
            return '안녕하세요! 점심 메뉴 추천을 도와드릴게요. 🍽️ (현재 오프라인 모드로 동작 중입니다)';
        }

        if (lowerMessage.includes('오늘') && lowerMessage.includes('점심')) {
            const suggestions = ['비빔밥', '김치찌개', '불고기정식', '파스타', '샐러드'];
            const randomSuggestion = suggestions[Math.floor(Math.random() * suggestions.length)];
            return `오늘 점심으로 ${randomSuggestion} 어떠세요? 😊`;
        }

        if (lowerMessage.includes('추천')) {
            return '맛있는 메뉴를 추천해드리고 싶지만, 현재 AI 서비스가 연결되지 않았습니다. config.js에서 OpenAI API 키를 설정해주세요! 🔑';
        }

        return 'ChatGPT API가 설정되지 않아 기본 응답만 가능합니다. config.js 파일에서 API 키를 설정해주세요! ⚙️';
    }

    clearHistory() {
        this.chatHistory = [];
    }

    getHistoryCount() {
        return this.chatHistory.length;
    }

    exportHistory() {
        return JSON.stringify(this.chatHistory, null, 2);
    }
}
