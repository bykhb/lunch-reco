class ApiService {
    constructor() {
        this.baseURL = 'http://localhost:3001/api';
        this.isBackendAvailable = false;
        this.checkBackendHealth();
    }

    async checkBackendHealth() {
        try {
            const response = await fetch(`${this.baseURL}/health`);
            this.isBackendAvailable = response.ok;
            console.log(`🔗 Backend ${this.isBackendAvailable ? 'connected' : 'disconnected'}`);
        } catch (error) {
            this.isBackendAvailable = false;
            console.warn('⚠️ Backend not available, using frontend-only mode');
        }
    }

    // Meals API
    async getMeals(filters = {}) {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const params = new URLSearchParams();
        Object.entries(filters).forEach(([key, value]) => {
            if (value) params.append(key, value);
        });

        const response = await fetch(`${this.baseURL}/meals?${params}`);
        if (!response.ok) {
            throw new Error(`Failed to fetch meals: ${response.status}`);
        }

        return await response.json();
    }

    async addMeal(mealData) {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const response = await fetch(`${this.baseURL}/meals`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(mealData)
        });

        if (!response.ok) {
            throw new Error(`Failed to add meal: ${response.status}`);
        }

        return await response.json();
    }

    async uploadCsv(file) {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch(`${this.baseURL}/meals/upload-csv`, {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error(`Failed to upload CSV: ${response.status}`);
        }

        return await response.json();
    }

    async deleteMeal(mealId) {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const response = await fetch(`${this.baseURL}/meals/${mealId}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            throw new Error(`Failed to delete meal: ${response.status}`);
        }

        return await response.json();
    }

    // Users API
    async getUsers() {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const response = await fetch(`${this.baseURL}/users`);
        if (!response.ok) {
            throw new Error(`Failed to fetch users: ${response.status}`);
        }

        return await response.json();
    }

    async getUserDetails(username) {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const response = await fetch(`${this.baseURL}/users/${encodeURIComponent(username)}`);
        if (!response.ok) {
            throw new Error(`Failed to fetch user details: ${response.status}`);
        }

        return await response.json();
    }

    async searchUsers(query) {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const response = await fetch(`${this.baseURL}/users/search/${encodeURIComponent(query)}`);
        if (!response.ok) {
            throw new Error(`Failed to search users: ${response.status}`);
        }

        return await response.json();
    }

    // Analytics API
    async getUserAnalytics(username) {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const response = await fetch(`${this.baseURL}/analytics/user/${encodeURIComponent(username)}`);
        if (!response.ok) {
            throw new Error(`Failed to fetch user analytics: ${response.status}`);
        }

        return await response.json();
    }

    async getOverviewAnalytics() {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const response = await fetch(`${this.baseURL}/analytics/overview`);
        if (!response.ok) {
            throw new Error(`Failed to fetch overview analytics: ${response.status}`);
        }

        return await response.json();
    }

    async getRecommendationData(username) {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const response = await fetch(`${this.baseURL}/analytics/recommendations/${encodeURIComponent(username)}`);
        if (!response.ok) {
            throw new Error(`Failed to fetch recommendation data: ${response.status}`);
        }

        return await response.json();
    }

    // Restaurants API
    async getNearbyRestaurants(lat, lng, radius = 2000) {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const params = new URLSearchParams({
            lat: lat.toString(),
            lng: lng.toString(),
            radius: radius.toString()
        });

        const response = await fetch(`${this.baseURL}/restaurants/nearby?${params}`);
        if (!response.ok) {
            throw new Error(`Failed to fetch nearby restaurants: ${response.status}`);
        }

        return await response.json();
    }

    async getPopularRestaurants(limit = 10) {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const response = await fetch(`${this.baseURL}/restaurants/popular?limit=${limit}`);
        if (!response.ok) {
            throw new Error(`Failed to fetch popular restaurants: ${response.status}`);
        }

        return await response.json();
    }

    // Chat API
    async sendChatMessage(message, userName = null, location = null) {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const response = await fetch(`${this.baseURL}/chat/message`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                message,
                user_name: userName,
                location
            })
        });

        if (!response.ok) {
            throw new Error(`Failed to send chat message: ${response.status}`);
        }

        return await response.json();
    }

    // Google Sheets API
    async importGoogleSheets(url, range = 'A:D') {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const response = await fetch(`${this.baseURL}/google-sheets/import`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url, range })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Failed to import Google Sheets: ${response.status}`);
        }

        return await response.json();
    }

    async testGoogleSheets(url) {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const response = await fetch(`${this.baseURL}/google-sheets/test`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Failed to test Google Sheets: ${response.status}`);
        }

        return await response.json();
    }

    async getGoogleSheetsStatus() {
        if (!this.isBackendAvailable) {
            throw new Error('Backend not available');
        }

        const response = await fetch(`${this.baseURL}/google-sheets/status`);
        if (!response.ok) {
            throw new Error(`Failed to get Google Sheets status: ${response.status}`);
        }

        return await response.json();
    }

    // Utility methods
    isOnline() {
        return this.isBackendAvailable;
    }

    async reconnect() {
        await this.checkBackendHealth();
        return this.isBackendAvailable;
    }

    // Error handling wrapper
    async safeRequest(requestFn, fallbackFn = null) {
        try {
            return await requestFn();
        } catch (error) {
            console.error('API request failed:', error);
            
            if (fallbackFn) {
                console.log('Using fallback function');
                return await fallbackFn();
            }
            
            throw error;
        }
    }
}
