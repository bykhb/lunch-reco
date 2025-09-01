const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

class Database {
  constructor() {
    this.db = null;
    this.dbPath = process.env.DATABASE_PATH || './data/lunch_database.db';
  }

  async initialize() {
    // Ensure data directory exists
    const dataDir = path.dirname(this.dbPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    // Connect to database
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, async (err) => {
        if (err) {
          console.error('❌ Database connection error:', err.message);
          reject(err);
          return;
        }
        console.log('✅ Connected to SQLite database');
        
        try {
          // Create tables and wait for completion
          await this.createTables();
          resolve();
        } catch (tableErr) {
          console.error('❌ Table creation error:', tableErr);
          reject(tableErr);
        }
      });
    });
  }

  createTables() {
    return new Promise((resolve, reject) => {
      const tables = [
        // Users table
        `CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          email TEXT,
          preferences TEXT DEFAULT '{}',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,

        // Meals table
        `CREATE TABLE IF NOT EXISTS meals (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          date DATE NOT NULL,
          day_of_week TEXT NOT NULL,
          user_name TEXT NOT NULL,
          restaurant_name TEXT NOT NULL,
          restaurant_category TEXT,
          location_lat REAL,
          location_lng REAL,
          rating INTEGER CHECK(rating >= 1 AND rating <= 5),
          notes TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,

        // Restaurants table
        `CREATE TABLE IF NOT EXISTS restaurants (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          category TEXT,
          address TEXT,
          phone TEXT,
          lat REAL,
          lng REAL,
          rating REAL,
          price_range TEXT,
          specialty TEXT,
          is_active BOOLEAN DEFAULT 1,
          external_id TEXT,
          external_source TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,

        // Analytics cache table
        `CREATE TABLE IF NOT EXISTS analytics_cache (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          cache_key TEXT UNIQUE NOT NULL,
          data TEXT NOT NULL,
          expires_at DATETIME NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`
      ];

      const indexes = [
        `CREATE INDEX IF NOT EXISTS idx_meals_date ON meals(date)`,
        `CREATE INDEX IF NOT EXISTS idx_meals_user ON meals(user_name)`,
        `CREATE INDEX IF NOT EXISTS idx_meals_restaurant ON meals(restaurant_name)`,
        `CREATE INDEX IF NOT EXISTS idx_restaurants_location ON restaurants(lat, lng)`
      ];

      let completed = 0;
      const total = tables.length + indexes.length;

      const executeNext = () => {
        if (completed === tables.length) {
          // Start creating indexes
          indexes.forEach((indexSql, i) => {
            this.db.run(indexSql, (err) => {
              if (err) {
                console.error(`Index creation error:`, err);
              }
              completed++;
              if (completed === total) {
                console.log('✅ Database tables and indexes created/verified');
                resolve();
              }
            });
          });
        }
      };

      // Create tables first
      tables.forEach((tableSql, i) => {
        this.db.run(tableSql, (err) => {
          if (err) {
            console.error(`Table creation error:`, err);
            reject(err);
            return;
          }
          completed++;
          if (completed === tables.length) {
            executeNext();
          }
        });
      });
    });
  }

  // Promisify database operations
  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
      });
    });
  }

  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  close() {
    if (this.db) {
      this.db.close((err) => {
        if (err) {
          console.error('❌ Database close error:', err.message);
        } else {
          console.log('✅ Database connection closed');
        }
      });
    }
  }

  // Transaction support
  async transaction(callback) {
    return new Promise((resolve, reject) => {
      this.db.serialize(() => {
        this.db.run("BEGIN TRANSACTION");
        
        Promise.resolve(callback(this))
          .then(result => {
            this.db.run("COMMIT", (err) => {
              if (err) reject(err);
              else resolve(result);
            });
          })
          .catch(error => {
            this.db.run("ROLLBACK", (rollbackErr) => {
              reject(error);
            });
          });
      });
    });
  }
}

// Singleton instance
const database = new Database();

module.exports = database;
