class LunchRecommendationSystem {
    constructor() {
        this.meals = [];
        this.stats = {
            totalMeals: 0,
            uniqueDishes: 0,
            mostFrequent: '',
            weeklyCount: 0,
            avgWeekly: 0
        };
        
        // Initialize services
        this.locationService = new LocationService();
        this.chatGPTService = new ChatGPTService();
        this.googleSheetsService = new GoogleSheetsService();
        this.currentLocation = null;
        this.nearbyRestaurants = [];
        
        // User management
        this.currentUser = null;
        this.userMeals = [];
        this.allUsers = [];
        this.showingUserMeals = false;
        
        this.initializeEventListeners();
        this.initializeServices();
        this.loadSampleData();
        this.updateStats();
    }

    initializeEventListeners() {
        const sendButton = document.getElementById('sendButton');
        const messageInput = document.getElementById('messageInput');
        const uploadButton = document.getElementById('uploadButton');
        const fileInput = document.getElementById('fileInput');
        const getLocationButton = document.getElementById('getLocationButton');
        
        // User profile elements
        const userNameInput = document.getElementById('userNameInput');
        const setUserButton = document.getElementById('setUserButton');
        const changeUserButton = document.getElementById('changeUserButton');
        const showAllMeals = document.getElementById('showAllMeals');
        const showUserMeals = document.getElementById('showUserMeals');
        
        // Google Sheets elements
        const sheetsUrlInput = document.getElementById('sheetsUrlInput');
        const loadSheetsButton = document.getElementById('loadSheetsButton');

        sendButton.addEventListener('click', () => this.sendMessage());
        messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });

        uploadButton.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', (e) => this.handleFileUpload(e));
        getLocationButton.addEventListener('click', () => this.getLocation());
        
        // User profile event listeners
        setUserButton.addEventListener('click', () => this.setUser());
        changeUserButton.addEventListener('click', () => this.changeUser());
        userNameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.setUser();
        });
        
        // Meal filter event listeners
        showAllMeals.addEventListener('click', () => this.showAllMeals());
        showUserMeals.addEventListener('click', () => this.showUserMeals());
        
        // Google Sheets event listeners
        loadSheetsButton.addEventListener('click', () => this.loadGoogleSheets());
        sheetsUrlInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.loadGoogleSheets();
        });
    }

    async initializeServices() {
        // Check API status
        this.updateAPIStatus();
        
        // Try to get location automatically on load
        this.getLocation();
    }

    updateAPIStatus() {
        const apiStatus = document.getElementById('api-status');
        if (this.chatGPTService.isApiAvailable) {
            apiStatus.textContent = '✅ ChatGPT 연결됨';
            apiStatus.className = 'api-status connected';
        } else {
            apiStatus.textContent = '⚠️ API 키 필요';
            apiStatus.className = 'api-status error';
        }
    }

    async getLocation() {
        const button = document.getElementById('getLocationButton');
        const locationElement = document.getElementById('currentLocation');
        
        button.disabled = true;
        button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 위치 확인중...';
        
        try {
            this.currentLocation = await this.locationService.getCurrentLocation();
            
            locationElement.innerHTML = `
                <strong><i class="fas fa-map-marker-alt"></i> ${this.currentLocation.name}</strong><br>
                <small>정확도: ${this.currentLocation.accuracy ? Math.round(this.currentLocation.accuracy) + 'm' : '알 수 없음'}</small>
            `;
            
            // Find nearby restaurants
            await this.findNearbyRestaurants();
            
            this.locationService.showLocationStatus('위치를 성공적으로 확인했습니다!', 'success');
            
        } catch (error) {
            locationElement.innerHTML = '<small>위치를 확인할 수 없습니다</small>';
            console.error('Location error:', error);
        } finally {
            button.disabled = false;
            button.innerHTML = '<i class="fas fa-crosshairs"></i> 내 위치 찾기';
        }
    }

    async findNearbyRestaurants() {
        try {
            const result = await this.locationService.findNearbyRestaurants(this.currentLocation);
            this.nearbyRestaurants = result.restaurants;
            this.updateRestaurantsList(result.source);
        } catch (error) {
            console.error('Error finding restaurants:', error);
        }
    }

    updateRestaurantsList(source = 'unknown') {
        const restaurantsList = document.getElementById('restaurantsList');
        
        if (this.nearbyRestaurants.length === 0) {
            restaurantsList.innerHTML = '<p class="no-data">주변 맛집을 찾을 수 없습니다</p>';
            return;
        }

        // Add data source indicator
        const sourceIndicator = this.getSourceIndicator(source);
        
        restaurantsList.innerHTML = `
            <div class="data-source-indicator">${sourceIndicator}</div>
            ${this.nearbyRestaurants.map(restaurant => `
                <div class="restaurant-item" onclick="window.lunchSystem.selectRestaurant('${restaurant.id}')">
                    <div class="restaurant-name">${restaurant.name}</div>
                    <div class="restaurant-details">
                        <span class="restaurant-category">${restaurant.category}</span>
                        <span class="restaurant-rating">⭐ ${restaurant.rating}</span>
                        <span class="restaurant-distance">${restaurant.distance}m</span>
                    </div>
                    <div class="restaurant-specialty">${restaurant.specialty}</div>
                    <div class="restaurant-status">
                        <span class="${restaurant.isOpen ? 'status-open' : 'status-closed'}">
                            ${restaurant.isOpen ? '영업중' : '영업종료'}
                        </span>
                        <span class="wait-time">${restaurant.priceRange} • ${restaurant.estimatedWaitTime}분 대기</span>
                    </div>
                    ${restaurant.address ? `<div class="restaurant-address"><small>${restaurant.address}</small></div>` : ''}
                </div>
            `).join('')}
        `;
    }

    getSourceIndicator(source) {
        const indicators = {
            'kakao': '<small class="source-indicator kakao">📍 Kakao Map 실시간 데이터</small>',
            'naver': '<small class="source-indicator naver">🗺️ Naver Map 실시간 데이터</small>',
            'mock': '<small class="source-indicator mock">⚠️ 샘플 데이터 (API 키 설정 필요)</small>',
            'fallback': '<small class="source-indicator fallback">⚠️ 오프라인 데이터</small>'
        };
        
        return indicators[source] || '<small class="source-indicator">📊 데이터 로드됨</small>';
    }

    selectRestaurant(restaurantId) {
        const restaurant = this.nearbyRestaurants.find(r => r.id === restaurantId);
        if (restaurant) {
            const message = `${restaurant.name}에서 뭐 먹을까?`;
            this.addMessage(message, 'user');
            
            // Add restaurant-specific recommendation
            setTimeout(() => {
                const response = `${restaurant.name}은 ${restaurant.category} 전문점이에요! 🍽️\n\n` +
                    `📍 거리: ${restaurant.distance}m\n` +
                    `⭐ 평점: ${restaurant.rating}\n` +
                    `💰 가격대: ${restaurant.priceRange}\n` +
                    `⏰ 대기시간: 약 ${restaurant.estimatedWaitTime}분\n\n` +
                    `추천 메뉴: ${restaurant.specialty}\n\n` +
                    `지금 ${restaurant.isOpen ? '영업중' : '영업종료'}입니다!`;
                
                this.addMessage(response, 'bot');
            }, 500);
        }
    }

    loadSampleData() {
        // Sample data based on the image provided
        const sampleMeals = [
            { date: '2023-01-16', day: '월', name: '이세현', dish: '우육면간' },
            { date: '2023-01-17', day: '화', name: '김지수', dish: '타코까리' },
            { date: '2023-01-18', day: '수', name: '종운남+지운남', dish: '아마야' },
            { date: '2023-01-19', day: '목', name: '신유진남', dish: '부타이 2각' },
            { date: '2023-01-27', day: '금', name: '홍성남+최원석', dish: '티밥' },
            { date: '2023-01-31', day: '화', name: '오세진', dish: '달래해장' },
            { date: '2023-02-01', day: '수', name: '우익남', dish: '우스시계' },
            { date: '2023-02-03', day: '금', name: '두강+장규', dish: '어전기는' },
            { date: '2023-02-06', day: '월', name: '하연남', dish: '아마야' },
            { date: '2023-02-09', day: '목', name: '육인지', dish: '탁원우' },
            { date: '2023-02-16', day: '목', name: '사토', dish: '탄탄면국밥+더스곳패불리스' },
            { date: '2023-02-17', day: '금', name: '미연남', dish: '바비골밥' },
            { date: '2023-02-20', day: '월', name: '주영남', dish: '짬뽕지존' },
            { date: '2023-02-22', day: '수', name: '허은남', dish: '진가와' },
            { date: '2023-02-23', day: '목', name: '희정남', dish: '동종한' },
            { date: '2023-04-03', day: '월', name: '제빌달장남+희정남', dish: '진가와' },
            { date: '2023-04-05', day: '수', name: '준형+문호선', dish: '홈게집닭' },
            { date: '2023-04-06', day: '목', name: '센터장남+틸', dish: '아그라' },
            { date: '2023-04-10', day: '월', name: '유수빈+하경', dish: '종로수제비' },
            { date: '2023-04-13', day: '목', name: '채원+현경+준형', dish: '티밥-생리드' },
            { date: '2023-04-14', day: '금', name: '익렬남+정원남', dish: '차월' },
            { date: '2023-04-18', day: '화', name: '수진+의창+유민', dish: '딘진' },
            { date: '2023-04-19', day: '수', name: '정인남+두강', dish: '한중면옥' },
            { date: '2023-04-24', day: '월', name: '서연+도현', dish: '너버린' },
            { date: '2023-04-25', day: '화', name: '은혜+윤지남', dish: '안쪼' },
            { date: '2023-04-27', day: '목', name: '오세진', dish: '티밥' },
            { date: '2023-05-02', day: '화', name: '지수', dish: '모스버거' },
            { date: '2023-05-04', day: '목', name: '민재+지운+진석+대한+경훈+시연', dish: '왕비집' },
            { date: '2023-05-08', day: '월', name: '재우영남+세택+수빈', dish: '롱브레드' },
            { date: '2023-05-09', day: '화', name: '운성남+오세진', dish: '개미집' }
        ];

        this.meals = sampleMeals.map(meal => ({
            ...meal,
            dateObj: new Date(meal.date)
        }));

        this.updateMealsList();
        this.updateStats();
        this.updateUsersList();
    }

    // User Management Methods
    setUser() {
        const userNameInput = document.getElementById('userNameInput');
        const userName = userNameInput.value.trim();
        
        if (!userName) {
            this.showUserStatus('이름을 입력해주세요.', 'error');
            return;
        }

        this.currentUser = userName;
        this.filterUserMeals();
        this.updateUserProfile();
        this.showUserStatus(`${userName}님의 프로필을 설정했습니다! 🎉`, 'success');
        
        // Enable user meals filter
        document.getElementById('showUserMeals').disabled = false;
        
        userNameInput.value = '';
    }

    changeUser() {
        this.currentUser = null;
        this.userMeals = [];
        this.showingUserMeals = false;
        
        // Hide user profile and show input
        document.getElementById('currentUser').style.display = 'none';
        document.getElementById('userNameInput').style.display = 'block';
        document.getElementById('setUserButton').style.display = 'block';
        
        // Reset meals view to all
        this.showAllMeals();
        document.getElementById('showUserMeals').disabled = true;
        
        this.showUserStatus('새로운 사용자를 입력하세요.', 'info');
    }

    filterUserMeals() {
        if (!this.currentUser) {
            this.userMeals = [];
            return;
        }

        // Filter meals for current user (case-insensitive partial match)
        this.userMeals = this.meals.filter(meal => 
            meal.name.toLowerCase().includes(this.currentUser.toLowerCase()) ||
            this.currentUser.toLowerCase().includes(meal.name.toLowerCase())
        );

        console.log(`Found ${this.userMeals.length} meals for user: ${this.currentUser}`);
    }

    updateUserProfile() {
        if (!this.currentUser) return;

        // Show user profile section
        document.getElementById('currentUser').style.display = 'block';
        document.getElementById('userNameInput').style.display = 'none';
        document.getElementById('setUserButton').style.display = 'none';
        
        // Update user display
        document.getElementById('displayUserName').textContent = this.currentUser;
        document.getElementById('userTotalMeals').textContent = this.userMeals.length;
        
        // Calculate user's favorite dish
        const userFavorite = this.getUserFavoriteDish();
        document.getElementById('userFavoriteDish').textContent = userFavorite || '-';
        
        // Update user-specific analytics
        this.updateUserAnalytics();
    }

    updateUserAnalytics() {
        if (!this.currentUser || this.userMeals.length === 0) return;

        // Calculate favorite day of week
        const dayCount = {};
        this.userMeals.forEach(meal => {
            dayCount[meal.day] = (dayCount[meal.day] || 0) + 1;
        });
        
        const favoriteDay = Object.keys(dayCount).reduce((a, b) => 
            dayCount[a] > dayCount[b] ? a : b, '');
        
        // Calculate monthly count (last 30 days)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        const recentMeals = this.userMeals.filter(meal => 
            meal.dateObj >= thirtyDaysAgo);
        
        // Calculate diversity score (unique dishes / total meals * 100)
        const uniqueDishes = [...new Set(this.userMeals.map(meal => meal.dish))].length;
        const diversityScore = this.userMeals.length > 0 ? 
            Math.round((uniqueDishes / this.userMeals.length) * 100) : 0;
        
        // Update UI
        document.getElementById('favoriteDay').textContent = `${favoriteDay}요일`;
        document.getElementById('monthlyCount').textContent = `${recentMeals.length}회`;
        document.getElementById('diversityScore').textContent = `${diversityScore}%`;
    }

    getUserFavoriteDish() {
        if (this.userMeals.length === 0) return null;
        
        const dishCount = {};
        this.userMeals.forEach(meal => {
            dishCount[meal.dish] = (dishCount[meal.dish] || 0) + 1;
        });
        
        return Object.keys(dishCount).reduce((a, b) => 
            dishCount[a] > dishCount[b] ? a : b);
    }

    showAllMeals() {
        this.showingUserMeals = false;
        document.getElementById('showAllMeals').classList.add('active');
        document.getElementById('showUserMeals').classList.remove('active');
        document.getElementById('mealsTitle').textContent = '최근 식사';
        document.getElementById('userMealStats').style.display = 'none';
        this.updateMealsList();
    }

    showUserMeals() {
        if (!this.currentUser) return;
        
        this.showingUserMeals = true;
        document.getElementById('showAllMeals').classList.remove('active');
        document.getElementById('showUserMeals').classList.add('active');
        document.getElementById('mealsTitle').textContent = `${this.currentUser}님의 식사 기록`;
        document.getElementById('userMealStats').style.display = 'block';
        this.updateMealsList();
    }

    showUserStatus(message, type = 'info') {
        const statusElement = document.getElementById('userStatus');
        statusElement.innerHTML = `<small class="${type}">${message}</small>`;
        
        // Auto-hide after 3 seconds
        setTimeout(() => {
            if (!this.currentUser) {
                statusElement.innerHTML = '<small>이름을 입력하면 개인 식사 기록을 확인할 수 있어요!</small>';
            }
        }, 3000);
    }

    updateUsersList() {
        // Extract unique users from meals data
        this.allUsers = [...new Set(this.meals.map(meal => meal.name))]
            .filter(name => name && name.trim())
            .sort();
        
        console.log(`Found ${this.allUsers.length} unique users:`, this.allUsers);
    }

    // Google Sheets Integration Methods
    async loadGoogleSheets() {
        const sheetsUrlInput = document.getElementById('sheetsUrlInput');
        const loadSheetsButton = document.getElementById('loadSheetsButton');
        const sheetsStatus = document.getElementById('sheetsStatus');
        
        const url = sheetsUrlInput.value.trim();
        if (!url) {
            this.showSheetsStatus('Google Sheets URL을 입력해주세요.', 'error');
            return;
        }

        // Disable button and show loading
        loadSheetsButton.disabled = true;
        loadSheetsButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 연결중...';
        
        try {
            this.showSheetsStatus('Google Sheets에서 데이터를 가져오는 중...', 'info');
            
            // Extract spreadsheet ID from URL
            const spreadsheetId = this.googleSheetsService.extractSpreadsheetId(url);
            
            // Load data from Google Sheets
            const newMeals = await this.googleSheetsService.loadSheetData(spreadsheetId);
            
            if (newMeals.length === 0) {
                throw new Error('데이터를 찾을 수 없습니다. 시트가 공개되어 있고 올바른 형식인지 확인해주세요.');
            }

            // Add new meals to existing data
            this.meals = [...this.meals, ...newMeals];
            this.updateMealsList();
            this.updateStats();
            this.updateUsersList();
            
            // Update current user's meals if user is set
            if (this.currentUser) {
                this.filterUserMeals();
                this.updateUserProfile();
            }

            this.showSheetsStatus(`✅ 성공! ${newMeals.length}개의 식사 기록을 가져왔습니다.`, 'success');
            sheetsUrlInput.value = '';

        } catch (error) {
            console.error('Google Sheets loading error:', error);
            
            let errorMessage = '데이터 로드 중 오류가 발생했습니다.';
            
            if (error.message.includes('API key')) {
                errorMessage = 'Google Sheets API 키가 설정되지 않았습니다. config.js를 확인해주세요.';
            } else if (error.message.includes('403') || error.message.includes('404')) {
                errorMessage = '시트에 접근할 수 없습니다. 공유 설정을 확인해주세요.';
            } else if (error.message.includes('400')) {
                errorMessage = '잘못된 URL이거나 시트 ID입니다.';
            }
            
            this.showSheetsStatus(errorMessage, 'error');
            
        } finally {
            loadSheetsButton.disabled = false;
            loadSheetsButton.innerHTML = '<i class="fas fa-link"></i> 연결';
        }
    }

    showSheetsStatus(message, type = 'info') {
        const statusElement = document.getElementById('sheetsStatus');
        statusElement.textContent = message;
        statusElement.className = `upload-status ${type}`;
        
        // Auto-hide success/info messages after 5 seconds
        if (type === 'success' || type === 'info') {
            setTimeout(() => {
                statusElement.textContent = '';
                statusElement.className = 'upload-status';
            }, 5000);
        }
    }

    handleFileUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        const uploadStatus = document.getElementById('uploadStatus');
        uploadStatus.textContent = '파일을 처리하고 있습니다...';
        uploadStatus.className = 'upload-status';

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const content = e.target.result;
                this.parseUploadedData(content);
                uploadStatus.textContent = '데이터가 성공적으로 업로드되었습니다!';
                uploadStatus.className = 'upload-status success';
            } catch (error) {
                uploadStatus.textContent = '파일 처리 중 오류가 발생했습니다.';
                uploadStatus.className = 'upload-status error';
                console.error('File upload error:', error);
            }
        };

        reader.readAsText(file);
    }

    parseUploadedData(content) {
        // Enhanced CSV parsing for Google Sheets data
        const lines = content.split('\n').filter(line => line.trim());
        const newMeals = [];

        // Detect if this is your specific format from the image
        const isKoreanFormat = lines[0] && (lines[0].includes('날짜') || lines[0].includes('요일'));
        
        lines.forEach((line, index) => {
            if (index === 0 && isKoreanFormat) return; // Skip Korean header
            
            // Handle both CSV and TSV (tab-separated)
            const parts = line.includes('\t') ? line.split('\t') : line.split(',');
            
            if (parts.length >= 4) {
                let date = parts[0].trim();
                let day = parts[1].trim();
                let name = parts[2].trim();
                let dish = parts[3].trim();
                
                // Handle your date format (MM.DD)
                if (date.match(/^\d{2}\.\d{2}$/)) {
                    date = `2023-${date.replace('.', '-')}`;
                }
                
                // Clean up data
                name = name.replace(/\+/g, '+').trim();
                dish = dish.trim();
                
                if (date && day && name && dish) {
                    newMeals.push({
                        date: date,
                        day: day,
                        name: name,
                        dish: dish,
                        dateObj: new Date(date)
                    });
                }
            }
        });

        if (newMeals.length > 0) {
            this.meals = [...this.meals, ...newMeals];
            this.updateMealsList();
            this.updateStats();
            this.updateUsersList();
            
            // Update current user's meals if user is set
            if (this.currentUser) {
                this.filterUserMeals();
                this.updateUserProfile();
            }
        }
    }

    updateMealsList() {
        const recentMealsList = document.getElementById('recentMealsList');
        
        // Choose which meals to display based on filter
        const mealsToShow = this.showingUserMeals ? this.userMeals : this.meals;
        const recentMeals = mealsToShow
            .sort((a, b) => b.dateObj - a.dateObj)
            .slice(0, 10); // Show more meals for user view

        if (mealsToShow.length === 0) {
            if (this.showingUserMeals && this.currentUser) {
                recentMealsList.innerHTML = `<p class="no-data">${this.currentUser}님의 식사 기록이 없습니다</p>`;
            } else {
                recentMealsList.innerHTML = '<p class="no-data">데이터를 업로드해주세요</p>';
            }
            return;
        }

        recentMealsList.innerHTML = recentMeals.map(meal => `
            <div class="meal-item ${this.showingUserMeals ? 'user-meal' : ''}">
                <div class="meal-date">${meal.date} (${meal.day})</div>
                <div class="meal-name">${meal.dish}</div>
                <div class="meal-type">
                    ${this.showingUserMeals ? 
                        `<i class="fas fa-user"></i> ${meal.name}` : 
                        `함께한 사람: ${meal.name}`
                    }
                </div>
            </div>
        `).join('');
    }

    updateStats() {
        const dishFrequency = {};
        const weeklyMeals = {};

        this.meals.forEach(meal => {
            // Count dish frequency
            dishFrequency[meal.dish] = (dishFrequency[meal.dish] || 0) + 1;

            // Count weekly meals
            const weekKey = this.getWeekKey(meal.dateObj);
            weeklyMeals[weekKey] = (weeklyMeals[weekKey] || 0) + 1;
        });

        const uniqueDishes = Object.keys(dishFrequency).length;
        const mostFrequent = Object.keys(dishFrequency).reduce((a, b) => 
            dishFrequency[a] > dishFrequency[b] ? a : b, '');

        const recentWeekKey = this.getWeekKey(new Date());
        const weeklyCount = weeklyMeals[recentWeekKey] || 0;

        const totalWeeks = Object.keys(weeklyMeals).length;
        const avgWeekly = totalWeeks > 0 ? (this.meals.length / totalWeeks).toFixed(1) : 0;

        this.stats = {
            totalMeals: this.meals.length,
            uniqueDishes,
            mostFrequent,
            weeklyCount,
            avgWeekly
        };

        // Update UI
        document.getElementById('total-meals').textContent = `총 식사 기록: ${this.stats.totalMeals}개`;
        document.getElementById('unique-dishes').textContent = `고유 메뉴: ${this.stats.uniqueDishes}개`;
        document.getElementById('mostFrequent').textContent = this.stats.mostFrequent || '-';
        document.getElementById('weeklyCount').textContent = this.stats.weeklyCount;
        document.getElementById('avgWeekly').textContent = this.stats.avgWeekly;
    }

    getWeekKey(date) {
        const year = date.getFullYear();
        const week = Math.ceil((((date - new Date(year, 0, 1)) / 86400000) + 1) / 7);
        return `${year}-W${week}`;
    }

    async sendMessage() {
        const messageInput = document.getElementById('messageInput');
        const message = messageInput.value.trim();
        
        if (!message) return;

        this.addMessage(message, 'user');
        messageInput.value = '';

        // Show typing indicator
        this.showTypingIndicator();

        try {
            let response;
            
            if (this.chatGPTService.isApiAvailable) {
                // Use ChatGPT API
                const context = {
                    mealData: this.meals,
                    location: this.currentLocation,
                    nearbyRestaurants: this.nearbyRestaurants,
                    currentUser: this.currentUser,
                    userMeals: this.userMeals
                };
                
                const result = await this.chatGPTService.sendMessage(message, context);
                response = result.message;
                
                if (!result.success) {
                    response += '\n\n⚠️ API 오류가 발생했습니다. 기본 추천 시스템을 사용합니다.';
                }
            } else {
                // Use fallback local system
                response = this.generateResponse(message);
            }
            
            this.hideTypingIndicator();
            this.addMessage(response, 'bot');
            
        } catch (error) {
            this.hideTypingIndicator();
            console.error('Error sending message:', error);
            const fallbackResponse = this.generateResponse(message);
            this.addMessage(fallbackResponse + '\n\n⚠️ 연결 오류로 기본 시스템을 사용했습니다.', 'bot');
        }
    }

    showTypingIndicator() {
        const chatMessages = document.getElementById('chatMessages');
        const typingDiv = document.createElement('div');
        typingDiv.id = 'typing-indicator';
        typingDiv.className = 'message bot-message';
        typingDiv.innerHTML = `
            <div class="message-avatar">
                <i class="fas fa-robot"></i>
            </div>
            <div class="message-content">
                <div class="typing-dots">
                    <span></span><span></span><span></span>
                </div>
                AI가 생각하고 있어요...
            </div>
        `;
        
        chatMessages.appendChild(typingDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    hideTypingIndicator() {
        const typingIndicator = document.getElementById('typing-indicator');
        if (typingIndicator) {
            typingIndicator.remove();
        }
    }

    addMessage(content, sender) {
        const chatMessages = document.getElementById('chatMessages');
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;

        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'message-avatar';
        avatarDiv.innerHTML = sender === 'user' ? '<i class="fas fa-user"></i>' : '<i class="fas fa-robot"></i>';

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.innerHTML = content;

        messageDiv.appendChild(avatarDiv);
        messageDiv.appendChild(contentDiv);
        chatMessages.appendChild(messageDiv);

        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    generateResponse(message) {
        const lowerMessage = message.toLowerCase();

        if (lowerMessage.includes('오늘') && (lowerMessage.includes('점심') || lowerMessage.includes('메뉴'))) {
            return this.getTodayRecommendation();
        } else if (lowerMessage.includes('자주') && lowerMessage.includes('먹는')) {
            return this.getFrequentMeals();
        } else if (lowerMessage.includes('새로운') || lowerMessage.includes('새') && lowerMessage.includes('메뉴')) {
            return this.getNewRecommendations();
        } else if (lowerMessage.includes('이번 주') || lowerMessage.includes('주간')) {
            return this.getWeeklyRecommendation();
        } else if (lowerMessage.includes('분석') || lowerMessage.includes('통계')) {
            return this.getAnalysis();
        } else if (lowerMessage.includes('안녕') || lowerMessage.includes('hi') || lowerMessage.includes('hello')) {
            return this.getGreeting();
        } else {
            return this.getGeneralRecommendation();
        }
    }

    getTodayRecommendation() {
        const today = new Date();
        const dayOfWeek = today.getDay(); // 0 = Sunday, 1 = Monday, etc.
        const recentMeals = this.getRecentMeals(7);
        const recentDishes = recentMeals.map(meal => meal.dish);

        // Get dishes not eaten recently
        const allDishes = [...new Set(this.meals.map(meal => meal.dish))];
        const notRecentlyEaten = allDishes.filter(dish => !recentDishes.includes(dish));

        let recommendations = [];
        
        if (notRecentlyEaten.length > 0) {
            recommendations = this.getRandomItems(notRecentlyEaten, 3);
        } else {
            recommendations = this.getRandomItems(allDishes, 3);
        }

        const dayNames = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
        const todayName = dayNames[dayOfWeek];

        let response = `<p>좋은 ${todayName}입니다! 😊 오늘의 점심 메뉴를 추천해드릴게요:</p>`;
        
        recommendations.forEach((dish, index) => {
            const frequency = this.meals.filter(meal => meal.dish === dish).length;
            const lastEaten = this.getLastEatenDate(dish);
            
            response += `<div class="recommendation-item">
                <strong>${index + 1}. ${dish}</strong>
                과거 ${frequency}번 드셨고, 마지막으로 ${lastEaten}에 드셨어요.
            </div>`;
        });

        if (recentMeals.length > 0) {
            response += `<p>참고로 최근 일주일 동안 드신 메뉴들은 피했어요: ${recentDishes.slice(0, 3).join(', ')} 등</p>`;
        }

        return response;
    }

    getFrequentMeals() {
        const dishFrequency = {};
        this.meals.forEach(meal => {
            dishFrequency[meal.dish] = (dishFrequency[meal.dish] || 0) + 1;
        });

        const sortedDishes = Object.entries(dishFrequency)
            .sort(([,a], [,b]) => b - a)
            .slice(0, 5);

        let response = '<p>자주 드시는 메뉴 TOP 5를 알려드릴게요! 📊</p>';
        
        sortedDishes.forEach(([dish, count], index) => {
            const percentage = ((count / this.meals.length) * 100).toFixed(1);
            response += `<div class="recommendation-item">
                <strong>${index + 1}. ${dish}</strong>
                ${count}번 (${percentage}%) 드셨어요
            </div>`;
        });

        return response;
    }

    getNewRecommendations() {
        // Get dishes eaten less frequently
        const dishFrequency = {};
        this.meals.forEach(meal => {
            dishFrequency[meal.dish] = (dishFrequency[meal.dish] || 0) + 1;
        });

        const rareDishes = Object.entries(dishFrequency)
            .filter(([, count]) => count <= 2)
            .map(([dish]) => dish);

        if (rareDishes.length === 0) {
            return '<p>와! 정말 다양한 메뉴를 드셨네요. 🎉 기존에 드신 메뉴 중에서 오랫동안 안 드신 것들을 추천해드릴게요:</p>' + 
                   this.getOldFavoriteRecommendations();
        }

        const recommendations = this.getRandomItems(rareDishes, 3);
        let response = '<p>새로운 메뉴를 원하시는군요! 드신 적이 거의 없는 메뉴들을 추천해드릴게요: ✨</p>';

        recommendations.forEach((dish, index) => {
            const count = dishFrequency[dish];
            const lastEaten = this.getLastEatenDate(dish);
            
            response += `<div class="recommendation-item">
                <strong>${index + 1}. ${dish}</strong>
                과거 ${count}번만 드셨고, ${lastEaten}에 마지막으로 드셨어요
            </div>`;
        });

        return response;
    }

    getWeeklyRecommendation() {
        const thisWeek = this.getThisWeekMeals();
        const thisWeekDishes = thisWeek.map(meal => meal.dish);
        
        const allDishes = [...new Set(this.meals.map(meal => meal.dish))];
        const notThisWeek = allDishes.filter(dish => !thisWeekDishes.includes(dish));

        let response = `<p>이번 주 식사 분석이에요! 📅</p>`;
        response += `<p>이번 주에 ${thisWeek.length}번 식사하셨고, 드신 메뉴는: ${thisWeekDishes.join(', ')}</p>`;

        if (notThisWeek.length > 0) {
            const recommendations = this.getRandomItems(notThisWeek, 3);
            response += '<p>이번 주에 안 드신 메뉴들 중에서 추천해드릴게요:</p>';
            
            recommendations.forEach((dish, index) => {
                response += `<div class="recommendation-item">
                    <strong>${index + 1}. ${dish}</strong>
                    이번 주에 아직 안 드셨어요!
                </div>`;
            });
        } else {
            response += '<p>이번 주에 정말 다양하게 드셨네요! 👏</p>';
        }

        return response;
    }

    getAnalysis() {
        const dishFrequency = {};
        const monthlyStats = {};
        
        this.meals.forEach(meal => {
            dishFrequency[meal.dish] = (dishFrequency[meal.dish] || 0) + 1;
            
            const monthKey = `${meal.dateObj.getFullYear()}-${meal.dateObj.getMonth() + 1}`;
            monthlyStats[monthKey] = (monthlyStats[monthKey] || 0) + 1;
        });

        const avgMonthly = Object.values(monthlyStats).reduce((a, b) => a + b, 0) / Object.keys(monthlyStats).length;
        const mostActiveMonth = Object.entries(monthlyStats).reduce((a, b) => a[1] > b[1] ? a : b, ['', 0]);

        let response = '<p>식사 패턴 분석 결과입니다! 📈</p>';
        response += `<div class="recommendation-item">
            <strong>총 식사 횟수:</strong> ${this.stats.totalMeals}회<br>
            <strong>월평균 식사:</strong> ${avgMonthly.toFixed(1)}회<br>
            <strong>가장 활발했던 달:</strong> ${mostActiveMonth[0]} (${mostActiveMonth[1]}회)<br>
            <strong>메뉴 다양성:</strong> ${this.stats.uniqueDishes}가지
        </div>`;

        return response;
    }

    getGreeting() {
        const responses = [
            '안녕하세요! 오늘도 맛있는 점심 찾고 계신가요? 🍽️',
            '반가워요! 점심 메뉴 고민 해결사가 되어드릴게요! 😊',
            '안녕하세요! 당신의 점심 데이터를 분석해서 최고의 추천을 해드릴게요! 📊'
        ];
        return this.getRandomItems(responses, 1)[0];
    }

    getGeneralRecommendation() {
        const recentMeals = this.getRecentMeals(5);
        const recentDishes = recentMeals.map(meal => meal.dish);
        const allDishes = [...new Set(this.meals.map(meal => meal.dish))];
        const availableDishes = allDishes.filter(dish => !recentDishes.includes(dish));

        let recommendations = [];
        if (availableDishes.length > 0) {
            recommendations = this.getRandomItems(availableDishes, 3);
        } else {
            recommendations = this.getRandomItems(allDishes, 3);
        }

        let response = '<p>점심 메뉴를 추천해드릴게요! 🍽️</p>';
        
        recommendations.forEach((dish, index) => {
            response += `<div class="recommendation-item">
                <strong>${index + 1}. ${dish}</strong>
                어떠세요?
            </div>`;
        });

        response += '<p>더 구체적인 추천을 원하시면 "오늘 점심 뭐 먹을까?", "새로운 메뉴 추천해줘" 같은 질문을 해보세요!</p>';

        return response;
    }

    // Helper methods
    getRecentMeals(days) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);
        
        return this.meals
            .filter(meal => meal.dateObj >= cutoffDate)
            .sort((a, b) => b.dateObj - a.dateObj);
    }

    getThisWeekMeals() {
        const today = new Date();
        const startOfWeek = new Date(today);
        startOfWeek.setDate(today.getDate() - today.getDay());
        
        return this.meals.filter(meal => meal.dateObj >= startOfWeek);
    }

    getLastEatenDate(dish) {
        const meals = this.meals
            .filter(meal => meal.dish === dish)
            .sort((a, b) => b.dateObj - a.dateObj);
        
        if (meals.length === 0) return '기록 없음';
        
        const lastMeal = meals[0];
        const daysDiff = Math.floor((new Date() - lastMeal.dateObj) / (1000 * 60 * 60 * 24));
        
        if (daysDiff === 0) return '오늘';
        if (daysDiff === 1) return '어제';
        if (daysDiff < 7) return `${daysDiff}일 전`;
        if (daysDiff < 30) return `${Math.floor(daysDiff / 7)}주 전`;
        return `${Math.floor(daysDiff / 30)}개월 전`;
    }

    getOldFavoriteRecommendations() {
        const now = new Date();
        const oneMonthAgo = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
        
        const oldFavorites = this.meals
            .filter(meal => meal.dateObj < oneMonthAgo)
            .map(meal => meal.dish);
            
        const uniqueOldFavorites = [...new Set(oldFavorites)];
        const recommendations = this.getRandomItems(uniqueOldFavorites, 3);
        
        let response = '';
        recommendations.forEach((dish, index) => {
            response += `<div class="recommendation-item">
                <strong>${index + 1}. ${dish}</strong>
                오랫동안 안 드신 메뉴예요!
            </div>`;
        });
        
        return response;
    }

    getRandomItems(array, count) {
        const shuffled = [...array].sort(() => 0.5 - Math.random());
        return shuffled.slice(0, Math.min(count, array.length));
    }
}

// Initialize the system when the page loads
document.addEventListener('DOMContentLoaded', () => {
    window.lunchSystem = new LunchRecommendationSystem();
});
