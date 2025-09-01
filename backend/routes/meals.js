const express = require('express');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const db = require('../config/database');
const router = express.Router();

// Configure multer for file uploads
const upload = multer({
  dest: 'uploads/',
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'), false);
    }
  }
});

// GET /api/meals - Get all meals with optional filtering
router.get('/', async (req, res) => {
  try {
    const { user_name, start_date, end_date, restaurant, limit = 100, offset = 0 } = req.query;
    
    let sql = `
      SELECT m.*, r.category as restaurant_category, r.address, r.rating as restaurant_rating
      FROM meals m
      LEFT JOIN restaurants r ON m.restaurant_name = r.name
      WHERE 1=1
    `;
    const params = [];

    if (user_name) {
      sql += ` AND m.user_name LIKE ?`;
      params.push(`%${user_name}%`);
    }

    if (start_date) {
      sql += ` AND m.date >= ?`;
      params.push(start_date);
    }

    if (end_date) {
      sql += ` AND m.date <= ?`;
      params.push(end_date);
    }

    if (restaurant) {
      sql += ` AND m.restaurant_name LIKE ?`;
      params.push(`%${restaurant}%`);
    }

    sql += ` ORDER BY m.date DESC, m.created_at DESC`;
    sql += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const meals = await db.all(sql, params);
    
    // Get total count for pagination
    let countSql = `SELECT COUNT(*) as total FROM meals m WHERE 1=1`;
    const countParams = [];
    
    if (user_name) {
      countSql += ` AND m.user_name LIKE ?`;
      countParams.push(`%${user_name}%`);
    }
    if (start_date) {
      countSql += ` AND m.date >= ?`;
      countParams.push(start_date);
    }
    if (end_date) {
      countSql += ` AND m.date <= ?`;
      countParams.push(end_date);
    }
    if (restaurant) {
      countSql += ` AND m.restaurant_name LIKE ?`;
      countParams.push(`%${restaurant}%`);
    }

    const { total } = await db.get(countSql, countParams);

    res.json({
      meals,
      pagination: {
        total,
        limit: parseInt(limit),
        offset: parseInt(offset),
        hasMore: parseInt(offset) + parseInt(limit) < total
      }
    });
  } catch (error) {
    console.error('Error fetching meals:', error);
    res.status(500).json({ error: 'Failed to fetch meals' });
  }
});

// POST /api/meals - Add a new meal
router.post('/', async (req, res) => {
  try {
    const { date, day_of_week, user_name, restaurant_name, restaurant_category, rating, notes } = req.body;

    if (!date || !user_name || !restaurant_name) {
      return res.status(400).json({ 
        error: 'Missing required fields: date, user_name, restaurant_name' 
      });
    }

    const result = await db.run(`
      INSERT INTO meals (date, day_of_week, user_name, restaurant_name, restaurant_category, rating, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [date, day_of_week, user_name, restaurant_name, restaurant_category, rating, notes]);

    const meal = await db.get('SELECT * FROM meals WHERE id = ?', [result.id]);
    
    res.status(201).json({
      message: 'Meal added successfully',
      meal
    });
  } catch (error) {
    console.error('Error adding meal:', error);
    res.status(500).json({ error: 'Failed to add meal' });
  }
});

// POST /api/meals/upload-csv - Upload CSV file
router.post('/upload-csv', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const results = [];
    const errors = [];

    // Parse CSV file
    await new Promise((resolve, reject) => {
      fs.createReadStream(req.file.path)
        .pipe(csv())
        .on('data', (data) => {
          try {
            // Expected format: 날짜, 요일, 이름, 식당
            const meal = {
              date: normalizeDate(data['날짜'] || data.date || data['Date']),
              day_of_week: data['요일'] || data.day || data['Day'],
              user_name: data['이름'] || data.name || data['Name'],
              restaurant_name: data['식당'] || data.restaurant || data['Restaurant']
            };

            if (meal.date && meal.user_name && meal.restaurant_name) {
              results.push(meal);
            } else {
              errors.push(`Invalid row: ${JSON.stringify(data)}`);
            }
          } catch (error) {
            errors.push(`Parse error: ${error.message}`);
          }
        })
        .on('end', resolve)
        .on('error', reject);
    });

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    if (results.length === 0) {
      return res.status(400).json({ 
        error: 'No valid meals found in CSV',
        errors: errors.slice(0, 10) // Limit error messages
      });
    }

    // Insert meals into database
    const insertedMeals = [];
    
    await db.transaction(async (db) => {
      for (const meal of results) {
        try {
          const result = await db.run(`
            INSERT INTO meals (date, day_of_week, user_name, restaurant_name)
            VALUES (?, ?, ?, ?)
          `, [meal.date, meal.day_of_week, meal.user_name, meal.restaurant_name]);
          
          insertedMeals.push({ ...meal, id: result.id });
        } catch (error) {
          errors.push(`Insert error for ${meal.user_name}: ${error.message}`);
        }
      }
    });

    res.json({
      message: `Successfully imported ${insertedMeals.length} meals`,
      imported: insertedMeals.length,
      errors: errors.length,
      errorDetails: errors.slice(0, 5) // Show first 5 errors
    });

  } catch (error) {
    // Clean up file if it exists
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    console.error('CSV upload error:', error);
    res.status(500).json({ error: 'Failed to process CSV file' });
  }
});

// GET /api/meals/users - Get list of users
router.get('/users', async (req, res) => {
  try {
    const users = await db.all(`
      SELECT user_name, COUNT(*) as meal_count, MAX(date) as last_meal_date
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

// DELETE /api/meals/:id - Delete a meal
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await db.run('DELETE FROM meals WHERE id = ?', [id]);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Meal not found' });
    }
    
    res.json({ message: 'Meal deleted successfully' });
  } catch (error) {
    console.error('Error deleting meal:', error);
    res.status(500).json({ error: 'Failed to delete meal' });
  }
});

// Helper function to normalize date format
function normalizeDate(dateStr) {
  if (!dateStr) return null;

  // Handle MM.DD format
  if (dateStr.match(/^\d{2}\.\d{2}$/)) {
    return `2023-${dateStr.replace('.', '-')}`;
  }

  // Handle MM/DD format
  if (dateStr.match(/^\d{1,2}\/\d{1,2}$/)) {
    const [month, day] = dateStr.split('/');
    return `2023-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  // Handle YYYY-MM-DD format (already correct)
  if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
    return dateStr;
  }

  // Try parsing as date
  try {
    const parsed = new Date(dateStr);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0];
    }
  } catch (e) {
    console.warn('Could not parse date:', dateStr);
  }

  return null;
}

module.exports = router;
