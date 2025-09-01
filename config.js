// Configuration file for API keys and settings
const CONFIG = {
    // OpenAI API Configuration
    OPENAI_API_KEY: '', // Add your OpenAI API key here
    OPENAI_API_URL: 'https://api.openai.com/v1/chat/completions',
    MODEL: 'gpt-3.5-turbo', // or 'gpt-4' if you have access
    
    // Kakao Map API (recommended for Korea)
    KAKAO_REST_API_KEY: '', // Add your Kakao REST API key here
    KAKAO_JAVASCRIPT_API_KEY: '', // Add your Kakao JavaScript API key here
    
    // Naver Map API (alternative option)
    NAVER_CLIENT_ID: '', // Add your Naver Client ID here
    NAVER_CLIENT_SECRET: '', // Add your Naver Client Secret here
    
    // Google Sheets API (for direct data import)
    GOOGLE_SHEETS_API_KEY: '', // Add your Google Sheets API key here
    
    // Application Settings
    MAX_CHAT_HISTORY: 20,
    LOCATION_TIMEOUT: 10000, // 10 seconds
    SEARCH_RADIUS: 2000, // 2km radius for restaurant search
    
    // Default location (Seoul, South Korea) - fallback if geolocation fails
    DEFAULT_LOCATION: {
        lat: 37.5665,
        lng: 126.9780,
        name: '서울, 대한민국'
    },
    
    // Restaurant categories for filtering
    RESTAURANT_CATEGORIES: [
        '한식', '중식', '일식', '양식', '분식', '치킨', '피자', 
        '카페', '베트남요리', '태국요리', '인도요리', '멕시칸'
    ]
};

// Instructions for setting up API keys
if (!CONFIG.OPENAI_API_KEY) {
    console.warn(`
    ⚠️  OpenAI API Key가 설정되지 않았습니다!
    
    1. OpenAI 계정에서 API 키를 발급받으세요: https://platform.openai.com/api-keys
    2. config.js 파일의 OPENAI_API_KEY에 키를 입력하세요
    3. 페이지를 새로고침하세요
    
    현재는 기본 로컬 추천 시스템이 작동합니다.
    `);
}

if (!CONFIG.KAKAO_REST_API_KEY) {
    console.warn(`
    ⚠️  Kakao Map API Key가 설정되지 않았습니다!
    
    실제 맛집 데이터를 사용하려면:
    1. Kakao Developers에서 앱을 생성하세요: https://developers.kakao.com/
    2. 플랫폼 추가 > 웹 > 도메인 등록
    3. 제품 설정 > 카카오맵 > 활성화
    4. REST API 키를 config.js에 입력하세요
    
    현재는 샘플 데이터가 표시됩니다.
    `);
}
