const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'lunch_database.db');
const db = new sqlite3.Database(dbPath);

console.log('🔍 Testing Group Lunch Database Structure\n');

// Test 1: Show some group lunch events
console.log('📅 Sample Group Lunch Events:');
db.all(`
    SELECT date, day, restaurant, member_count, members_list, original_entry 
    FROM lunch_events 
    ORDER BY date 
    LIMIT 5
`, (err, rows) => {
    if (err) {
        console.error('Error:', err);
        return;
    }
    
    rows.forEach((row, idx) => {
        console.log(`${idx + 1}. ${row.date} (${row.day}) - ${row.members_list} (${row.member_count} people) → ${row.restaurant}`);
    });
    
    console.log('\n🏪 Restaurant Analytics:');
    // Test 2: Restaurant stats
    db.all(`
        SELECT restaurant, visit_count, total_people, avg_group_size, frequent_members
        FROM restaurant_stats 
        ORDER BY visit_count DESC 
        LIMIT 5
    `, (err, rows) => {
        if (err) {
            console.error('Error:', err);
            return;
        }
        
        rows.forEach((row, idx) => {
            console.log(`${idx + 1}. ${row.restaurant}: ${row.visit_count} visits, avg ${row.avg_group_size} people`);
            console.log(`   Frequent visitors: ${row.frequent_members}`);
        });
        
        console.log('\n👥 Most Active Members:');
        // Test 3: Member stats
        db.all(`
            SELECT member_name, total_lunches, avg_group_size, last_lunch
            FROM member_stats 
            ORDER BY total_lunches DESC 
            LIMIT 5
        `, (err, rows) => {
            if (err) {
                console.error('Error:', err);
                return;
            }
            
            rows.forEach((row, idx) => {
                console.log(`${idx + 1}. ${row.member_name}: ${row.total_lunches} lunches, avg group ${row.avg_group_size} people`);
            });
            
            console.log('\n🤝 Recurring Group Patterns:');
            // Test 4: Group patterns
            db.all(`
                SELECT member_names, occurrence_count, restaurants, last_occurrence
                FROM group_patterns 
                ORDER BY occurrence_count DESC
            `, (err, rows) => {
                if (err) {
                    console.error('Error:', err);
                    return;
                }
                
                if (rows.length > 0) {
                    rows.forEach((row, idx) => {
                        console.log(`${idx + 1}. "${row.member_names}" → ${row.occurrence_count} times`);
                        console.log(`   Restaurants: ${row.restaurants}`);
                    });
                } else {
                    console.log('No recurring group patterns found (each group combination was unique)');
                }
                
                console.log('\n✅ Database structure test completed!');
                db.close();
            });
        });
    });
});