const sqlite3 = require('sqlite3').verbose();
const path = require('path');

class RestaurantEnricher {
    constructor() {
        // Load environment variables
        require('dotenv').config();
        
        this.dbPath = path.join(__dirname, 'data', 'lunch_database.db');
        this.googlePlacesApiKey = process.env.GOOGLE_PLACES_API_KEY || '';
        
        // Check if ChatGPT service exists
        try {
            const ChatGPTService = require('../chatgpt-service.js');
            this.chatGptService = new ChatGPTService();
        } catch (error) {
            console.log('⚠️ ChatGPT service not found, will use fallback descriptions');
            this.chatGptService = null;
        }
    }

    // Step 1: Create restaurant info table
    async createRestaurantInfoTable() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(this.dbPath);
            
            db.serialize(() => {
                db.run(`CREATE TABLE IF NOT EXISTS restaurant_info (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT UNIQUE NOT NULL,
                    
                    -- Google Places API data
                    place_id TEXT,
                    address TEXT,
                    phone TEXT,
                    rating REAL,
                    price_level INTEGER,
                    opening_hours TEXT,
                    website TEXT,
                    google_types TEXT,
                    
                    -- AI Enhanced data
                    cuisine_type TEXT,
                    atmosphere TEXT,
                    popular_dishes TEXT,
                    price_range TEXT,
                    best_for TEXT,
                    ai_description TEXT,
                    
                    -- Meta
                    visit_count INTEGER DEFAULT 0,
                    last_visited TEXT,
                    enriched_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    needs_update BOOLEAN DEFAULT 0
                )`, (err) => {
                    if (err) reject(err);
                    else {
                        console.log('✅ Restaurant info table created');
                        resolve();
                    }
                });
            });
            
            db.close();
        });
    }

    // Step 2: Get all unique restaurants from lunch records
    async getUniqueRestaurants() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(this.dbPath);
            
            db.all(`
                SELECT 
                    restaurant as name,
                    COUNT(*) as visit_count,
                    MAX(date) as last_visited
                FROM lunch_records 
                GROUP BY restaurant 
                ORDER BY visit_count DESC
            `, (err, restaurants) => {
                if (err) reject(err);
                else {
                    console.log(`📍 Found ${restaurants.length} unique restaurants to enrich`);
                    resolve(restaurants);
                }
                db.close();
            });
        });
    }

    // Step 3: Google Places API search
    async searchGooglePlaces(restaurantName, location = "Seoul, South Korea") {
        if (!this.googlePlacesApiKey) {
            console.warn(`⚠️ No Google Places API key - skipping ${restaurantName}`);
            return null;
        }

        try {
            const query = `${restaurantName} ${location}`;
            const searchUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&key=${this.googlePlacesApiKey}`;
            
            const response = await fetch(searchUrl);
            const data = await response.json();
            
            if (data.results && data.results.length > 0) {
                const place = data.results[0];
                
                // Get detailed info
                const detailsUrl = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${place.place_id}&fields=formatted_address,formatted_phone_number,rating,price_level,opening_hours,website,types&key=${this.googlePlacesApiKey}`;
                const detailsResponse = await fetch(detailsUrl);
                const details = await detailsResponse.json();
                
                return {
                    place_id: place.place_id,
                    address: details.result.formatted_address,
                    phone: details.result.formatted_phone_number,
                    rating: details.result.rating,
                    price_level: details.result.price_level,
                    opening_hours: details.result.opening_hours ? JSON.stringify(details.result.opening_hours) : null,
                    website: details.result.website,
                    google_types: details.result.types ? details.result.types.join(', ') : null
                };
            }
            
            return null;
        } catch (error) {
            console.error(`❌ Google Places API error for ${restaurantName}:`, error.message);
            return null;
        }
    }

    // Step 4: ChatGPT Enhancement
    async enhanceWithAI(restaurantName, googleData = null) {
        // If ChatGPT service not available, use fallback
        if (!this.chatGptService) {
            return this.getFallbackDescription(restaurantName);
        }

        try {
            let prompt = `You are a Seoul restaurant expert. Provide detailed information about "${restaurantName}" in Seoul in this exact JSON format:

{
  "cuisine_type": "Korean/Japanese/Italian etc",
  "atmosphere": "casual/upscale/trendy/traditional etc", 
  "popular_dishes": "dish1, dish2, dish3",
  "price_range": "budget/moderate/expensive",
  "best_for": "groups/dates/business/casual dining etc",
  "ai_description": "2-3 sentence description highlighting what makes this restaurant special"
}`;

            if (googleData) {
                prompt += `\n\nAdditional context from Google Places: Rating: ${googleData.rating}, Address: ${googleData.address}`;
            }

            // Use ChatGPT service
            const aiResponse = await this.chatGptService.generateResponse(prompt);
            
            // Try to parse JSON response
            try {
                const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    return JSON.parse(jsonMatch[0]);
                }
            } catch (parseError) {
                console.warn(`⚠️ Could not parse AI response for ${restaurantName}, using raw text`);
            }

            // Fallback to extracting key info manually
            return {
                cuisine_type: this.extractInfo(aiResponse, 'cuisine', 'Korean'),
                atmosphere: this.extractInfo(aiResponse, 'atmosphere', 'casual'),
                popular_dishes: this.extractInfo(aiResponse, 'dishes', 'Various Korean dishes'),
                price_range: this.extractInfo(aiResponse, 'price', 'moderate'),
                best_for: this.extractInfo(aiResponse, 'best for', 'casual dining'),
                ai_description: aiResponse.substring(0, 200) + '...'
            };

        } catch (error) {
            console.error(`❌ ChatGPT API error for ${restaurantName}:`, error.message);
            return this.getFallbackDescription(restaurantName);
        }
    }

    // Fallback descriptions when AI is not available
    getFallbackDescription(restaurantName) {
        // Basic categorization based on name patterns
        let cuisine = 'Korean';
        let atmosphere = 'casual';
        let dishes = 'Traditional Korean dishes';
        let priceRange = 'moderate';
        let bestFor = 'casual dining';

        // Simple pattern matching
        if (restaurantName.includes('일본') || restaurantName.includes('스시') || restaurantName.includes('라멘')) {
            cuisine = 'Japanese';
            dishes = 'Japanese specialties';
        } else if (restaurantName.includes('이태리') || restaurantName.includes('파스타')) {
            cuisine = 'Italian';
            dishes = 'Italian cuisine';
        } else if (restaurantName.includes('중국') || restaurantName.includes('짜장')) {
            cuisine = 'Chinese';
            dishes = 'Chinese dishes';
        }

        if (restaurantName.includes('버거')) {
            cuisine = 'Western';
            dishes = 'Burgers and fries';
            atmosphere = 'casual';
        }

        return {
            cuisine_type: cuisine,
            atmosphere: atmosphere,
            popular_dishes: dishes,
            price_range: priceRange,
            best_for: bestFor,
            ai_description: `Popular ${cuisine.toLowerCase()} restaurant in Seoul known for quality food and good atmosphere.`
        };
    }

    // Helper to extract info from AI response
    extractInfo(text, keyword, defaultValue) {
        const regex = new RegExp(`${keyword}[\\s\\S]*?([^\\n]+)`, 'i');
        const match = text.match(regex);
        return match ? match[1].trim() : defaultValue;
    }

    // Step 5: Save enriched data
    async saveRestaurantInfo(restaurant, googleData, aiData) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(this.dbPath);
            
            const stmt = db.prepare(`
                INSERT OR REPLACE INTO restaurant_info (
                    name, place_id, address, phone, rating, price_level, opening_hours, website, google_types,
                    cuisine_type, atmosphere, popular_dishes, price_range, best_for, ai_description,
                    visit_count, last_visited
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);
            
            stmt.run(
                restaurant.name,
                googleData?.place_id,
                googleData?.address,
                googleData?.phone,
                googleData?.rating,
                googleData?.price_level,
                googleData?.opening_hours,
                googleData?.website,
                googleData?.google_types,
                aiData?.cuisine_type,
                aiData?.atmosphere,
                aiData?.popular_dishes,
                aiData?.price_range,
                aiData?.best_for,
                aiData?.ai_description,
                restaurant.visit_count,
                restaurant.last_visited,
                (err) => {
                    if (err) reject(err);
                    else resolve();
                }
            );
            
            stmt.finalize();
            db.close();
        });
    }

    // Main enrichment process
    async enrichAllRestaurants() {
        console.log('🚀 Starting restaurant enrichment pipeline...\n');
        
        // Setup
        await this.createRestaurantInfoTable();
        const restaurants = await this.getUniqueRestaurants();
        
        let enriched = 0;
        let total = restaurants.length;
        
        for (const restaurant of restaurants) {
            console.log(`\n📍 Processing: ${restaurant.name} (${++enriched}/${total})`);
            
            try {
                // Step 1: Google Places API
                console.log('  🔍 Searching Google Places...');
                const googleData = await this.searchGooglePlaces(restaurant.name);
                
                // Step 2: AI Enhancement
                console.log('  🤖 Enhancing with ChatGPT...');
                const aiData = await this.enhanceWithAI(restaurant.name, googleData);
                
                // Step 3: Save
                console.log('  💾 Saving enriched data...');
                await this.saveRestaurantInfo(restaurant, googleData, aiData);
                
                console.log(`  ✅ Completed: ${restaurant.name}`);
                
                // Rate limiting
                await new Promise(resolve => setTimeout(resolve, 1000));
                
            } catch (error) {
                console.error(`  ❌ Error processing ${restaurant.name}:`, error.message);
            }
        }
        
        console.log(`\n🎉 Enrichment complete! Processed ${enriched}/${total} restaurants`);
    }
}

module.exports = RestaurantEnricher;