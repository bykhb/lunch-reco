const db = require('../config/database');

async function initializeDatabase() {
  console.log('🚀 Initializing database...');
  
  try {
    // Initialize database and create tables
    db.initialize();
    
    console.log('✅ Database initialized successfully');
    
    // Optional: Insert some sample data
    await insertSampleData();
    
    console.log('✅ Sample data inserted');
    
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    process.exit(1);
  } finally {
    db.close();
  }
}

async function insertSampleData() {
  // Sample meals data
  const sampleMeals = [
    { date: '2023-01-16', day: '월', name: '이세현', dish: '우육면간' },
    { date: '2023-01-17', day: '화', name: '김지수', dish: '타코까리' },
    { date: '2023-01-18', day: '수', name: '종운남+지운남', dish: '아마야' },
    { date: '2023-01-19', day: '목', name: '신유진남', dish: '부타이 2각' },
    { date: '2023-01-27', day: '금', name: '홍성남+최원석', dish: '티밥' },
    { date: '2023-01-31', day: '화', name: '오세진', dish: '달래해장' },
    { date: '2023-02-01', day: '수', name: '우익남', dish: '우스시계' },
    { date: '2023-02-03', day: '금', name: '두강+장규', dish: '어전기는' },
    { date: '2023-02-06', day: '월', name: '하연남', dish: '아마야' },
    { date: '2023-02-09', day: '목', name: '육인지', dish: '탁원우' }
  ];

  for (const meal of sampleMeals) {
    try {
      await db.run(`
        INSERT INTO meals (date, day_of_week, user_name, restaurant_name)
        VALUES (?, ?, ?, ?)
      `, [meal.date, meal.day, meal.name, meal.dish]);
    } catch (error) {
      console.warn('Sample data insert warning:', error.message);
    }
  }
}

// Run if called directly
if (require.main === module) {
  initializeDatabase();
}

module.exports = { initializeDatabase };
