class LocationService {
    constructor() {
        this.currentLocation = null;
        this.watchId = null;
        this.isLocationEnabled = false;
        this.mapAPIService = new MapAPIService();
    }

    async getCurrentLocation() {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                console.warn('Geolocation is not supported by this browser');
                resolve(CONFIG.DEFAULT_LOCATION);
                return;
            }

            const options = {
                enableHighAccuracy: true,
                timeout: CONFIG.LOCATION_TIMEOUT,
                maximumAge: 300000 // 5 minutes cache
            };

            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const location = {
                        lat: position.coords.latitude,
                        lng: position.coords.longitude,
                        accuracy: position.coords.accuracy,
                        timestamp: new Date().toISOString()
                    };
                    
                    this.currentLocation = location;
                    this.isLocationEnabled = true;
                    
                    // Get address name
                    this.getLocationName(location).then(name => {
                        location.name = name;
                        resolve(location);
                    }).catch(() => {
                        location.name = `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`;
                        resolve(location);
                    });
                },
                (error) => {
                    console.warn('Geolocation error:', error.message);
                    this.handleLocationError(error);
                    resolve(CONFIG.DEFAULT_LOCATION);
                },
                options
            );
        });
    }

    async getLocationName(location) {
        // Use reverse geocoding to get readable address
        try {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${location.lat}&lon=${location.lng}&accept-language=ko,en`
            );
            const data = await response.json();
            
            if (data.display_name) {
                // Extract meaningful parts of the address
                const addressParts = data.display_name.split(',');
                return addressParts.slice(0, 3).join(', ').trim();
            }
        } catch (error) {
            console.warn('Reverse geocoding failed:', error);
        }
        
        return `위도 ${location.lat.toFixed(4)}, 경도 ${location.lng.toFixed(4)}`;
    }

    handleLocationError(error) {
        let message = '';
        switch (error.code) {
            case error.PERMISSION_DENIED:
                message = "위치 정보 접근이 거부되었습니다. 브라우저 설정에서 위치 권한을 허용해주세요.";
                break;
            case error.POSITION_UNAVAILABLE:
                message = "위치 정보를 사용할 수 없습니다.";
                break;
            case error.TIMEOUT:
                message = "위치 정보 요청이 시간 초과되었습니다.";
                break;
            default:
                message = "위치 정보를 가져오는 중 알 수 없는 오류가 발생했습니다.";
                break;
        }
        
        this.showLocationStatus(message, 'error');
    }

    showLocationStatus(message, type = 'info') {
        const statusElement = document.getElementById('locationStatus');
        if (statusElement) {
            statusElement.textContent = message;
            statusElement.className = `location-status ${type}`;
            
            // Auto-hide after 5 seconds
            setTimeout(() => {
                statusElement.textContent = '';
                statusElement.className = 'location-status';
            }, 5000);
        }
    }

    async findNearbyRestaurants(location = null) {
        const searchLocation = location || this.currentLocation || CONFIG.DEFAULT_LOCATION;
        
        try {
            console.log('🔍 Searching for nearby restaurants...');
            const restaurants = await this.mapAPIService.searchNearbyRestaurants(
                searchLocation, 
                CONFIG.SEARCH_RADIUS
            );
            
            console.log(`✅ Found ${restaurants.length} restaurants`);
            
            return {
                location: searchLocation,
                restaurants: restaurants,
                count: restaurants.length,
                source: this.mapAPIService.primaryAPI
            };
            
        } catch (error) {
            console.error('Error finding restaurants:', error);
            
            // Fallback to mock data
            const mockRestaurants = this.generateMockRestaurants(searchLocation);
            return {
                location: searchLocation,
                restaurants: mockRestaurants,
                count: mockRestaurants.length,
                source: 'fallback'
            };
        }
    }

    generateMockRestaurants(location) {
        const restaurantTypes = [
            { name: '맛나 한식당', category: '한식', rating: 4.5, distance: 150, specialty: '김치찌개, 불고기' },
            { name: '사천각', category: '중식', rating: 4.2, distance: 220, specialty: '짜장면, 탕수육' },
            { name: '스시 마루', category: '일식', rating: 4.7, distance: 180, specialty: '초밥, 라멘' },
            { name: '파스타 하우스', category: '양식', rating: 4.3, distance: 300, specialty: '파스타, 리조또' },
            { name: '분식천국', category: '분식', rating: 4.1, distance: 120, specialty: '떡볶이, 김밥' },
            { name: '치킨마을', category: '치킨', rating: 4.4, distance: 250, specialty: '양념치킨, 간장치킨' },
            { name: '도미노피자', category: '피자', rating: 4.0, distance: 400, specialty: '페퍼로니, 불고기피자' },
            { name: '카페베네', category: '카페', rating: 3.9, distance: 80, specialty: '커피, 샌드위치' },
            { name: '포베이', category: '베트남요리', rating: 4.6, distance: 350, specialty: '쌀국수, 반미' },
            { name: '타이방콕', category: '태국요리', rating: 4.4, distance: 280, specialty: '팟타이, 똠얌꿍' }
        ];

        // Randomly select and modify restaurants based on location
        return restaurantTypes
            .sort(() => Math.random() - 0.5) // Shuffle
            .slice(0, 6) // Take first 6
            .map((restaurant, index) => ({
                ...restaurant,
                id: `restaurant_${index}`,
                distance: Math.floor(Math.random() * 500) + 50, // 50-550m
                rating: +(Math.random() * 1.5 + 3.5).toFixed(1), // 3.5-5.0
                isOpen: Math.random() > 0.1, // 90% chance of being open
                estimatedWaitTime: Math.floor(Math.random() * 20) + 5, // 5-25 minutes
                priceRange: ['₩', '₩₩', '₩₩₩'][Math.floor(Math.random() * 3)],
                coordinates: {
                    lat: location.lat + (Math.random() - 0.5) * 0.01,
                    lng: location.lng + (Math.random() - 0.5) * 0.01
                }
            }));
    }

    startLocationTracking() {
        if (!navigator.geolocation) return;

        const options = {
            enableHighAccuracy: true,
            timeout: CONFIG.LOCATION_TIMEOUT,
            maximumAge: 60000 // 1 minute cache
        };

        this.watchId = navigator.geolocation.watchPosition(
            (position) => {
                this.currentLocation = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    accuracy: position.coords.accuracy,
                    timestamp: new Date().toISOString()
                };
            },
            (error) => console.warn('Location tracking error:', error),
            options
        );
    }

    stopLocationTracking() {
        if (this.watchId) {
            navigator.geolocation.clearWatch(this.watchId);
            this.watchId = null;
        }
    }

    calculateDistance(lat1, lng1, lat2, lng2) {
        const R = 6371; // Radius of the Earth in km
        const dLat = this.deg2rad(lat2 - lat1);
        const dLng = this.deg2rad(lng2 - lng1);
        const a = 
            Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(this.deg2rad(lat1)) * Math.cos(this.deg2rad(lat2)) * 
            Math.sin(dLng/2) * Math.sin(dLng/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        const distance = R * c; // Distance in km
        return Math.round(distance * 1000); // Return in meters
    }

    deg2rad(deg) {
        return deg * (Math.PI/180);
    }
}
