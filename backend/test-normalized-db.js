const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'lunch_database.db');
const db = new sqlite3.Database(dbPath);

console.log('🔍 Testing Normalized Database (Individual Rows + Group ID)\n');

// Test 1: Show individual records with group_id
console.log('📝 Sample Individual Records:');
db.all(`
    SELECT date, day, member_name, restaurant, group_id, group_size 
    FROM lunch_records 
    ORDER BY date, group_id 
    LIMIT 10
`, (err, rows) => {
    if (err) {
        console.error('Error:', err);
        return;
    }
    
    rows.forEach((row, idx) => {
        console.log(`${idx + 1}. ${row.date} (${row.day}) - ${row.member_name} → ${row.restaurant} [${row.group_id}] (${row.group_size} people)`);
    });
    
    console.log('\n🎯 Easy Individual Queries:');
    // Test 2: Find all lunches for a specific person
    db.all(`
        SELECT date, restaurant, group_id, group_size
        FROM lunch_records 
        WHERE member_name = '샤론'
        ORDER BY date
    `, (err, rows) => {
        if (err) {
            console.error('Error:', err);
            return;
        }
        
        console.log('샤론\'s lunch history:');
        rows.forEach((row, idx) => {
            console.log(`  ${idx + 1}. ${row.date} → ${row.restaurant} (group of ${row.group_size})`);
        });
        
        console.log('\n🏪 Restaurant Group Size Analysis:');
        // Test 3: Restaurant preferences by group size
        db.all(`
            SELECT restaurant, 
                   COUNT(DISTINCT group_id) as visits,
                   AVG(group_size) as avg_group_size,
                   MIN(group_size) as min_size,
                   MAX(group_size) as max_size
            FROM lunch_records 
            GROUP BY restaurant 
            HAVING visits > 1
            ORDER BY visits DESC
        `, (err, rows) => {
            if (err) {
                console.error('Error:', err);
                return;
            }
            
            rows.forEach((row, idx) => {
                console.log(`${idx + 1}. ${row.restaurant}: ${row.visits} visits, avg ${row.avg_group_size.toFixed(1)} people (${row.min_size}-${row.max_size})`);
            });
            
            console.log('\n👥 Group Reconstruction Test:');
            // Test 4: Reconstruct groups from individual records
            db.all(`
                SELECT group_id, date, restaurant, 
                       GROUP_CONCAT(member_name) as members,
                       COUNT(*) as actual_size,
                       MAX(group_size) as recorded_size
                FROM lunch_records 
                WHERE group_size > 1
                GROUP BY group_id
                ORDER BY date
                LIMIT 5
            `, (err, rows) => {
                if (err) {
                    console.error('Error:', err);
                    return;
                }
                
                rows.forEach((row, idx) => {
                    console.log(`${idx + 1}. ${row.group_id}: ${row.members} → ${row.restaurant} (${row.actual_size}/${row.recorded_size})`);
                });
                
                console.log('\n🔎 Query Performance Examples:');
                console.log('✅ Find member history: SELECT * FROM lunch_records WHERE member_name = ?');
                console.log('✅ Find group events: SELECT * FROM lunch_records WHERE group_id = ?');
                console.log('✅ Restaurant analytics: SELECT restaurant, COUNT(*) FROM lunch_records GROUP BY restaurant');
                console.log('✅ Group size patterns: SELECT group_size, COUNT(*) FROM (SELECT DISTINCT group_id, group_size FROM lunch_records) GROUP BY group_size');
                
                console.log('\n✅ Normalized database structure test completed!');
                db.close();
            });
        });
    });
});