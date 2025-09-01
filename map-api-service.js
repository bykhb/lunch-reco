class MapAPIService {
    constructor() {
        this.kakaoAvailable = !!CONFIG.KAKAO_REST_API_KEY;
        this.naverAvailable = !!CONFIG.NAVER_CLIENT_ID;
        this.primaryAPI = this.kakaoAvailable ? 'kakao' : (this.naverAvailable ? 'naver' : 'mock');
    }

    async searchNearbyRestaurants(location, radius = CONFIG.SEARCH_RADIUS) {
        console.log(`🔍 Searching restaurants using ${this.primaryAPI} API...`);
        
        switch (this.primaryAPI) {
            case 'kakao':
                return await this.searchKakaoRestaurants(location, radius);
            case 'naver':
                return await this.searchNaverRestaurants(location, radius);
            default:
                console.warn('🚫 No API keys configured, using mock data');
                return this.generateMockRestaurants(location);
        }
    }

    async searchKakaoRestaurants(location, radius) {
        try {
            const categories = ['FD6', 'CE7']; // 음식점, 카페
            const allRestaurants = [];

            for (const category of categories) {
                const restaurants = await this.fetchKakaoPlaces(location, radius, category);
                allRestaurants.push(...restaurants);
            }

            // Remove duplicates and sort by distance
            const uniqueRestaurants = this.removeDuplicates(allRestaurants, 'id');
            return this.formatKakaoResults(uniqueRestaurants);

        } catch (error) {
            console.error('Kakao API Error:', error);
            return this.generateMockRestaurants(location);
        }
    }

    async fetchKakaoPlaces(location, radius, category) {
        const url = 'https://dapi.kakao.com/v2/local/search/category.json';
        const params = new URLSearchParams({
            category_group_code: category,
            x: location.lng,
            y: location.lat,
            radius: radius,
            size: 15,
            sort: 'distance'
        });

        const response = await fetch(`${url}?${params}`, {
            headers: {
                'Authorization': `KakaoAK ${CONFIG.KAKAO_REST_API_KEY}`
            }
        });

        if (!response.ok) {
            throw new Error(`Kakao API request failed: ${response.status}`);
        }

        const data = await response.json();
        return data.documents || [];
    }

    formatKakaoResults(restaurants) {
        return restaurants.map((place, index) => ({
            id: `kakao_${place.id}`,
            name: place.place_name,
            category: this.getKoreanCategory(place.category_name),
            rating: this.generateRating(), // Kakao doesn't provide ratings in basic search
            distance: parseInt(place.distance) || Math.floor(Math.random() * 500) + 50,
            address: place.road_address_name || place.address_name,
            phone: place.phone || '',
            coordinates: {
                lat: parseFloat(place.y),
                lng: parseFloat(place.x)
            },
            isOpen: this.estimateOpenStatus(),
            estimatedWaitTime: Math.floor(Math.random() * 20) + 5,
            priceRange: this.estimatePriceRange(place.category_name),
            specialty: this.getSpecialtyFromCategory(place.category_name),
            source: 'kakao',
            placeUrl: place.place_url || ''
        })).slice(0, 8); // Limit to 8 results
    }

    async searchNaverRestaurants(location, radius) {
        try {
            // Naver Local Search API
            const query = '맛집';
            const url = 'https://openapi.naver.com/v1/search/local.json';
            const params = new URLSearchParams({
                query: query,
                display: 20,
                start: 1,
                sort: 'random'
            });

            // Note: Naver API has CORS restrictions, so this would need a backend proxy
            // For now, we'll use mock data with a message
            console.warn('🚧 Naver API requires backend proxy due to CORS restrictions');
            return this.generateMockRestaurants(location, 'naver');

        } catch (error) {
            console.error('Naver API Error:', error);
            return this.generateMockRestaurants(location);
        }
    }

    async getRestaurantDetails(restaurantId, source = 'kakao') {
        if (source === 'kakao' && this.kakaoAvailable) {
            return await this.getKakaoPlaceDetails(restaurantId);
        }
        return null;
    }

    async getKakaoPlaceDetails(placeId) {
        try {
            // For detailed info, you might need Kakao Local API or web scraping
            // This is a placeholder for additional restaurant details
            return {
                photos: [],
                reviews: [],
                openingHours: [],
                menu: []
            };
        } catch (error) {
            console.error('Error fetching place details:', error);
            return null;
        }
    }

    // Helper methods
    getKoreanCategory(categoryName) {
        const categoryMap = {
            '음식점': '음식점',
            '한식': '한식',
            '중식': '중식',
            '일식': '일식',
            '양식': '양식',
            '분식': '분식',
            '치킨': '치킨',
            '피자': '피자',
            '카페': '카페',
            '패스트푸드': '패스트푸드',
            '아시아음식': '아시아음식'
        };

        // Extract main category from full category path
        for (const [key, value] of Object.entries(categoryMap)) {
            if (categoryName.includes(key)) {
                return value;
            }
        }

        return '음식점'; // Default
    }

    getSpecialtyFromCategory(categoryName) {
        const specialties = {
            '한식': '김치찌개, 불고기, 된장찌개',
            '중식': '짜장면, 탕수육, 짬뽕',
            '일식': '초밥, 라멘, 돈까스',
            '양식': '파스타, 스테이크, 리조또',
            '분식': '떡볶이, 김밥, 순대',
            '치킨': '양념치킨, 후라이드치킨',
            '피자': '페퍼로니, 불고기피자',
            '카페': '아메리카노, 라떼, 디저트',
            '패스트푸드': '햄버거, 감자튀김',
            '아시아음식': '쌀국수, 팟타이, 커리'
        };

        for (const [category, specialty] of Object.entries(specialties)) {
            if (categoryName.includes(category)) {
                return specialty;
            }
        }

        return '다양한 메뉴';
    }

    generateRating() {
        // Generate realistic rating between 3.5 and 5.0
        return +(Math.random() * 1.5 + 3.5).toFixed(1);
    }

    estimateOpenStatus() {
        const now = new Date();
        const hour = now.getHours();
        
        // Most restaurants open between 10 AM and 10 PM
        return hour >= 10 && hour <= 22;
    }

    estimatePriceRange(categoryName) {
        const priceMap = {
            '한식': '₩₩',
            '중식': '₩₩',
            '일식': '₩₩₩',
            '양식': '₩₩₩',
            '분식': '₩',
            '치킨': '₩₩',
            '피자': '₩₩',
            '카페': '₩',
            '패스트푸드': '₩'
        };

        for (const [category, price] of Object.entries(priceMap)) {
            if (categoryName.includes(category)) {
                return price;
            }
        }

        return '₩₩'; // Default
    }

    removeDuplicates(array, key) {
        return array.filter((item, index, self) =>
            index === self.findIndex(t => t[key] === item[key])
        );
    }

    generateMockRestaurants(location, source = 'mock') {
        const mockRestaurants = [
            { name: '맛나 한식당', category: '한식', specialty: '김치찌개, 불고기' },
            { name: '사천각', category: '중식', specialty: '짜장면, 탕수육' },
            { name: '스시 마루', category: '일식', specialty: '초밥, 라멘' },
            { name: '파스타 하우스', category: '양식', specialty: '파스타, 리조또' },
            { name: '분식천국', category: '분식', specialty: '떡볶이, 김밥' },
            { name: '치킨마을', category: '치킨', specialty: '양념치킨, 간장치킨' },
            { name: '도미노피자', category: '피자', specialty: '페퍼로니, 불고기피자' },
            { name: '카페베네', category: '카페', specialty: '커피, 샌드위치' },
            { name: '포베이', category: '베트남요리', specialty: '쌀국수, 반미' },
            { name: '타이방콕', category: '태국요리', specialty: '팟타이, 똠얌꿍' }
        ];

        return mockRestaurants
            .sort(() => Math.random() - 0.5)
            .slice(0, 6)
            .map((restaurant, index) => ({
                id: `${source}_${index}`,
                ...restaurant,
                rating: this.generateRating(),
                distance: Math.floor(Math.random() * 500) + 50,
                address: `${location.name} 근처`,
                phone: '02-0000-0000',
                coordinates: {
                    lat: location.lat + (Math.random() - 0.5) * 0.01,
                    lng: location.lng + (Math.random() - 0.5) * 0.01
                },
                isOpen: this.estimateOpenStatus(),
                estimatedWaitTime: Math.floor(Math.random() * 20) + 5,
                priceRange: this.estimatePriceRange(restaurant.category),
                source: source,
                placeUrl: ''
            }));
    }
}
