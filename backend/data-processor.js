const sqlite3 = require('sqlite3').verbose();
const path = require('path');

class DataProcessor {
    constructor() {
        this.rawData = '';
        this.cleanedData = [];
    }

    // Process the raw Google Sheets data
    processRawData(rawData) {
        this.rawData = rawData;
        const lines = rawData.split('\n').filter(line => line.trim());
        
        let currentYear = null;
        const entries = [];

        for (let line of lines) {
            line = line.trim();
            
            // Check if line is a year
            if (line.match(/^\d{4}$/)) {
                currentYear = line;
                continue;
            }
            
            // Skip header lines
            if (line.includes('날짜') && line.includes('요일') && line.includes('이름') && line.includes('식당')) {
                continue;
            }
            
            // Process data lines
            const parts = line.split(/\s+/);
            if (parts.length >= 4) {
                const date = parts[0];
                const day = parts[1];
                const name = parts[2];
                const restaurant = parts.slice(3).join(' ');
                
                // Validate date format (MM.dd)
                if (date.match(/^\d{2}\.\d{2}$/)) {
                    entries.push({
                        rawDate: date,
                        day: day,
                        rawName: name,
                        rawRestaurant: restaurant,
                        year: currentYear || '2023'
                    });
                }
            }
        }
        
        this.cleanedData = this.cleanEntries(entries);
        return this.cleanedData;
    }

    cleanEntries(entries) {
        let groupIdCounter = 1;
        const allRecords = [];
        
        entries.forEach(entry => {
            // Clean date: convert MM.dd to YYYY-MM-DD
            const [month, day] = entry.rawDate.split('.');
            const fullDate = `${entry.year}-${month}-${day}`;
            
            // Parse group members
            const members = this.extractNames(entry.rawName);
            
            // Clean restaurant name
            const restaurant = this.cleanRestaurantName(entry.rawRestaurant);
            
            // Generate group_id for this lunch event
            const groupId = `lunch_${fullDate}_${groupIdCounter.toString().padStart(3, '0')}`;
            groupIdCounter++;
            
            // Create individual row for each member
            members.forEach(member => {
                allRecords.push({
                    date: fullDate,
                    day: entry.day,
                    member_name: member,
                    restaurant: restaurant,
                    group_id: groupId,
                    group_size: members.length,
                    original_entry: `${entry.rawName} → ${entry.rawRestaurant}`
                });
            });
        });
        
        return allRecords;
    }

    extractNames(nameString) {
        // Handle multiple people: "중윤님+지훈님", "대호형님+혜신+도일"
        const names = [];
        
        if (nameString.includes('+')) {
            const parts = nameString.split('+');
            for (let part of parts) {
                names.push(this.normalizeName(part.trim()));
            }
        } else {
            names.push(this.normalizeName(nameString));
        }
        
        return names;
    }

    normalizeName(name) {
        // Remove honorifics and normalize
        return name
            .replace(/님$/, '')      // Remove 님
            .replace(/형님$/, '')    // Remove 형님
            .replace(/^무니$/, '무니') // Keep as is for nicknames
            .trim();
    }

    cleanRestaurantName(restaurant) {
        // Handle complex restaurant names like "탄탄면공방+더스팟패뷸러스"
        return restaurant
            .replace(/"/g, '')      // Remove quotes
            .replace(/\+/g, ' & ')  // Replace + with &
            .trim();
    }

    // Create SQLite database
    async createDatabase() {
        const dbPath = path.join(__dirname, 'data', 'lunch_database.db');
        
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath, (err) => {
                if (err) {
                    reject(err);
                    return;
                }
                
                // Create tables - PROPER NORMALIZED DESIGN
                db.serialize(() => {
                    // Main table - individual lunch records with group_id
                    db.run(`CREATE TABLE IF NOT EXISTS lunch_records (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        date TEXT NOT NULL,
                        day TEXT NOT NULL,
                        member_name TEXT NOT NULL,
                        restaurant TEXT NOT NULL,
                        group_id TEXT NOT NULL,
                        group_size INTEGER NOT NULL,
                        original_entry TEXT,
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                    )`, (err) => {
                        if (err) reject(err);
                    });
                    
                    // Create indexes for fast queries
                    setTimeout(() => {
                        db.run(`CREATE INDEX IF NOT EXISTS idx_lunch_date ON lunch_records(date)`);
                        db.run(`CREATE INDEX IF NOT EXISTS idx_lunch_member ON lunch_records(member_name)`);
                        db.run(`CREATE INDEX IF NOT EXISTS idx_lunch_restaurant ON lunch_records(restaurant)`);
                        db.run(`CREATE INDEX IF NOT EXISTS idx_lunch_group_id ON lunch_records(group_id)`);
                        resolve(db);
                    }, 100);
                });
            });
        });
    }

    // Insert individual lunch records - CLEAN AND SIMPLE
    async insertData(db, cleanedData) {
        return new Promise((resolve, reject) => {
            db.serialize(() => {
                const insertRecord = db.prepare(`
                    INSERT INTO lunch_records (date, day, member_name, restaurant, group_id, group_size, original_entry)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                `);
                
                // Insert each individual lunch record
                cleanedData.forEach(record => {
                    insertRecord.run(
                        record.date,
                        record.day,
                        record.member_name,
                        record.restaurant,
                        record.group_id,
                        record.group_size,
                        record.original_entry
                    );
                });
                
                insertRecord.finalize((err) => {
                    if (err) {
                        console.error('Finalize error:', err);
                        reject(err);
                    } else {
                        resolve();
                    }
                });
            });
        });
    }

    // Generate summary statistics - SIMPLE AND CLEAN
    async generateStats(db) {
        return new Promise((resolve, reject) => {
            const stats = {};
            
            // Total individual records
            db.get("SELECT COUNT(*) as total_records FROM lunch_records", (err, row) => {
                if (err) {
                    reject(err);
                    return;
                }
                stats.totalRecords = row.total_records;
                
                // Total unique group events
                db.get("SELECT COUNT(DISTINCT group_id) as unique_groups FROM lunch_records", (err, row) => {
                    if (err) {
                        reject(err);
                        return;
                    }
                    stats.uniqueGroups = row.unique_groups;
                    
                    // Unique restaurants
                    db.get("SELECT COUNT(DISTINCT restaurant) as unique_restaurants FROM lunch_records", (err, row) => {
                        if (err) {
                            reject(err);
                            return;
                        }
                        stats.uniqueRestaurants = row.unique_restaurants;
                        
                        // Unique members
                        db.get("SELECT COUNT(DISTINCT member_name) as unique_members FROM lunch_records", (err, row) => {
                            if (err) {
                                reject(err);
                                return;
                            }
                            stats.uniqueMembers = row.unique_members;
                            
                            // Average group size
                            db.get("SELECT AVG(group_size) as avg_group_size FROM (SELECT DISTINCT group_id, group_size FROM lunch_records)", (err, row) => {
                                if (err) {
                                    reject(err);
                                    return;
                                }
                                stats.avgGroupSize = Math.round(row.avg_group_size * 100) / 100;
                                
                                // Date range
                                db.get("SELECT MIN(date) as start_date, MAX(date) as end_date FROM lunch_records", (err, row) => {
                                    if (err) {
                                        reject(err);
                                        return;
                                    }
                                    stats.dateRange = {
                                        start: row.start_date,
                                        end: row.end_date
                                    };
                                    
                                    resolve(stats);
                                });
                            });
                        });
                    });
                });
            });
        });
    }
}

module.exports = DataProcessor;