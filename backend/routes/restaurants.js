const express = require('express');
const db = require('../config/database');
const router = express.Router();

// GET /api/restaurants/nearby - Get nearby restaurants (placeholder for map API integration)
router.get('/nearby', async (req, res) => {
  try {
    const { lat, lng, radius = 2000 } = req.query;
    
    if (!lat || !lng) {
      return res.status(400).json({ error: 'Latitude and longitude are required' });
    }

    // For now, return popular restaurants from database
    // In production, this would integrate with Kakao/Naver Map APIs
    const popularRestaurants = await db.all(`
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

    // Mock location data for demonstration
    const restaurantsWithLocation = popularRestaurants.map((restaurant, index) => ({
      id: `restaurant_${index}`,
      name: restaurant.restaurant_name,
      category: '한식', // Would be determined by actual data
      rating: restaurant.avg_rating || 4.0 + (Math.random() * 1),
      distance: Math.floor(Math.random() * 500) + 50,
      coordinates: {
        lat: parseFloat(lat) + (Math.random() - 0.5) * 0.01,
        lng: parseFloat(lng) + (Math.random() - 0.5) * 0.01
      },
      visitCount: restaurant.visit_count,
      isOpen: Math.random() > 0.1,
      estimatedWaitTime: Math.floor(Math.random() * 20) + 5,
      priceRange: ['₩', '₩₩', '₩₩₩'][Math.floor(Math.random() * 3)]
    }));

    res.json({
      location: { lat: parseFloat(lat), lng: parseFloat(lng) },
      restaurants: restaurantsWithLocation,
      count: restaurantsWithLocation.length,
      source: 'database'
    });

  } catch (error) {
    console.error('Error fetching nearby restaurants:', error);
    res.status(500).json({ error: 'Failed to fetch nearby restaurants' });
  }
});

// GET /api/restaurants/popular - Get most visited restaurants
router.get('/popular', async (req, res) => {
  try {
    const { limit = 10 } = req.query;
    
    const popularRestaurants = await db.all(`
      SELECT 
        restaurant_name,
        COUNT(*) as visit_count,
        COUNT(DISTINCT user_name) as unique_visitors,
        AVG(rating) as avg_rating,
        MAX(date) as last_visit
      FROM meals
      WHERE restaurant_name IS NOT NULL
      GROUP BY restaurant_name
      ORDER BY visit_count DESC
      LIMIT ?
    `, [parseInt(limit)]);

    res.json({ restaurants: popularRestaurants });
  } catch (error) {
    console.error('Error fetching popular restaurants:', error);
    res.status(500).json({ error: 'Failed to fetch popular restaurants' });
  }
});

// GET /api/restaurants/categories - Get restaurant categories
router.get('/categories', async (req, res) => {
  try {
    const categories = await db.all(`
      SELECT 
        restaurant_category,
        COUNT(*) as count
      FROM meals
      WHERE restaurant_category IS NOT NULL
      GROUP BY restaurant_category
      ORDER BY count DESC
    `);

    res.json({ categories });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// POST /api/restaurants - Add a new restaurant
router.post('/', async (req, res) => {
  try {
    const { 
      name, 
      category, 
      address, 
      phone, 
      lat, 
      lng, 
      rating, 
      price_range, 
      specialty 
    } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Restaurant name is required' });
    }

    const result = await db.run(`
      INSERT INTO restaurants 
      (name, category, address, phone, lat, lng, rating, price_range, specialty)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [name, category, address, phone, lat, lng, rating, price_range, specialty]);

    const restaurant = await db.get('SELECT * FROM restaurants WHERE id = ?', [result.id]);
    
    res.status(201).json({
      message: 'Restaurant added successfully',
      restaurant
    });
  } catch (error) {
    console.error('Error adding restaurant:', error);
    res.status(500).json({ error: 'Failed to add restaurant' });
  }
});

module.exports = router;
