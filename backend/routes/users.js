const express = require('express');
const db = require('../config/database');
const router = express.Router();

// GET /api/users - Get all users
router.get('/', async (req, res) => {
  try {
    const users = await db.all(`
      SELECT 
        user_name,
        COUNT(*) as meal_count,
        MIN(date) as first_meal,
        MAX(date) as last_meal,
        COUNT(DISTINCT restaurant_name) as unique_restaurants
      FROM meals
      GROUP BY user_name
      ORDER BY meal_count DESC
    `);

    res.json({ users });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// GET /api/users/:username - Get specific user details
router.get('/:username', async (req, res) => {
  try {
    const { username } = req.params;
    
    const userStats = await db.get(`
      SELECT 
        user_name,
        COUNT(*) as meal_count,
        MIN(date) as first_meal,
        MAX(date) as last_meal,
        COUNT(DISTINCT restaurant_name) as unique_restaurants
      FROM meals
      WHERE user_name LIKE ?
      GROUP BY user_name
    `, [`%${username}%`]);

    if (!userStats) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get user's recent meals
    const recentMeals = await db.all(`
      SELECT *
      FROM meals
      WHERE user_name LIKE ?
      ORDER BY date DESC, created_at DESC
      LIMIT 20
    `, [`%${username}%`]);

    res.json({
      user: userStats,
      recentMeals
    });
  } catch (error) {
    console.error('Error fetching user details:', error);
    res.status(500).json({ error: 'Failed to fetch user details' });
  }
});

// GET /api/users/search/:query - Search users by name
router.get('/search/:query', async (req, res) => {
  try {
    const { query } = req.params;
    
    const users = await db.all(`
      SELECT 
        user_name,
        COUNT(*) as meal_count,
        MAX(date) as last_meal
      FROM meals
      WHERE user_name LIKE ?
      GROUP BY user_name
      ORDER BY meal_count DESC
      LIMIT 10
    `, [`%${query}%`]);

    res.json({ users });
  } catch (error) {
    console.error('Error searching users:', error);
    res.status(500).json({ error: 'Failed to search users' });
  }
});

module.exports = router;
