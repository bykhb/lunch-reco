const RestaurantEnricher = require('./restaurant-enricher');

async function runEnrichment() {
    const enricher = new RestaurantEnricher();
    
    console.log('🍽️ Restaurant Enrichment Pipeline');
    console.log('==================================');
    console.log('This will:');
    console.log('1. 🔍 Search Google Places API for each restaurant');
    console.log('2. 🤖 Enhance descriptions using ChatGPT');
    console.log('3. 💾 Store rich data in restaurant_info table');
    console.log('');
    
    // Check API keys
    console.log('📋 API Key Status:');
    console.log(`- Google Places API: ${process.env.GOOGLE_PLACES_API_KEY ? '✅ Set' : '❌ Missing'}`);
    console.log(`- ChatGPT API: ${process.env.OPENAI_API_KEY ? '✅ Set' : '❌ Missing'}`);
    console.log('');
    
    if (!process.env.GOOGLE_PLACES_API_KEY) {
        console.log('⚠️ To get Google Places API key:');
        console.log('1. Go to https://console.cloud.google.com/');
        console.log('2. Enable Places API');
        console.log('3. Create API key');
        console.log('4. Add to your .env file: GOOGLE_PLACES_API_KEY=your_key_here');
        console.log('');
        console.log('🔄 Running with ChatGPT-only enhancement...');
    }
    
    try {
        await enricher.enrichAllRestaurants();
        
        console.log('\n🎯 Next steps:');
        console.log('- Check restaurant_info table in DB Browser');
        console.log('- Use this data for AI menu recommendations');
        console.log('- Update frontend to show restaurant details');
        
    } catch (error) {
        console.error('💥 Enrichment failed:', error);
    }
}

// Run it!
runEnrichment().catch(console.error);