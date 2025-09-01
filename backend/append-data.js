const DataProcessor = require('./data-processor');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// New Q2 data (April-June 2023)
const newRawData = `날짜    요일    이름    식당
04.03    월    계범팀장님+희정님    진가와
04.05    수    준형+문윤선    홍계찜닭
04.06    목    센터장님+팀    아그라
04.10    월    유수빈+하경    종로수제비
04.13    목    채원+현경+준형    티밥-샐러드
04.14    금    의령님+정원님    차월
04.18    화    수진+희정+유민    띤띤
04.19    수    정인님+두강    함흥면옥
04.24    월    서연+도현    너비집
04.25    화    은혜+윤지님    안즈
04.27    목    오세진    티밥
            
날짜    요일    이름    식당
05.02    화    지수    모스버거
05.04    목    민재+지윤+진석+대환+경훈+시진    왕비집
05.08    월    재우형님+세림+수빈    롱브레드
05.09    화    훈성님+오세진    개미집
05.11    목    영준팀장님    더미
05.15    월    담당님/팀장님    된장예술
05.17    수    윤선    티밥
05.23    화    형석+연진+다은님    짬뽕지존
05.24    수    수희님    띤띤
05.30    화    승표님+승연님    바스버거
05.31    수    상호+유진    보승회관
            
날짜    요일    이름    식당
06.01    목    무니님+윤선    티밥
06.05    월    김미경 팀장님+훈성님    딘타이펑
06.08    목    dt expert    한일관
06.12    월    종화+혜수    은앤정닭갈비
06.13    화    두강+창규    이춘복참치
06.14    수    수민+누리님    닭한마리칼국수
06.15    목    리경+서현    쏘핫마라
06.19    월    준형+채원+현경    보드게임
06.21    수    일민+지수    스키야키동아리
06.22    목    혜신+도일    포브라더스
06.26    월    선유진님    오로지라멘
06.27    화    육민지+해나    티밥
06.29    목    진석+현정    티밥`;

async function appendNewData() {
    const processor = new DataProcessor();
    
    console.log('🔄 Processing new Q2 data...');
    const newCleanedData = processor.processRawData(newRawData);
    
    console.log('📊 New records preview:');
    newCleanedData.slice(0, 8).forEach((record, idx) => {
        console.log(`${idx + 1}. ${record.date} (${record.day}) - ${record.member_name} → ${record.restaurant} [${record.group_id}] (group of ${record.group_size})`);
    });
    
    console.log(`\n✅ Processed ${newCleanedData.length} new individual records`);
    
    // Open existing database
    const dbPath = path.join(__dirname, 'data', 'lunch_database.db');
    const db = new sqlite3.Database(dbPath);
    
    console.log('\n📝 Appending to existing database...');
    
    // Get current max group counter to continue numbering
    const maxGroupQuery = `
        SELECT MAX(CAST(SUBSTR(group_id, -3) AS INTEGER)) as max_counter 
        FROM lunch_records
    `;
    
    db.get(maxGroupQuery, async (err, row) => {
        if (err) {
            console.error('Error getting max group counter:', err);
            return;
        }
        
        const currentMaxCounter = row.max_counter || 0;
        console.log(`📍 Continuing group numbering from ${currentMaxCounter + 1}`);
        
        // Update group_id counters to continue from existing data
        let counter = currentMaxCounter + 1;
        newCleanedData.forEach(record => {
            // Extract just the counter part and replace it
            const datePart = record.group_id.substring(0, record.group_id.lastIndexOf('_') + 1);
            record.group_id = datePart + counter.toString().padStart(3, '0');
            
            // Check if this is the start of a new group
            const currentRecordIndex = newCleanedData.indexOf(record);
            const nextRecord = newCleanedData[currentRecordIndex + 1];
            
            if (!nextRecord || 
                nextRecord.date !== record.date || 
                nextRecord.restaurant !== record.restaurant ||
                nextRecord.group_size !== record.group_size) {
                counter++;
            }
        });
        
        // Insert new records
        await processor.insertData(db, newCleanedData);
        
        console.log('\n📈 Generating updated statistics...');
        const stats = await processor.generateStats(db);
        
        console.log('\n📋 Updated Database Summary:');
        console.log(`- Total individual records: ${stats.totalRecords}`);
        console.log(`- Unique group events: ${stats.uniqueGroups}`);
        console.log(`- Unique restaurants: ${stats.uniqueRestaurants}`);
        console.log(`- Unique members: ${stats.uniqueMembers}`);
        console.log(`- Average group size: ${stats.avgGroupSize} people`);
        console.log(`- Date range: ${stats.dateRange.start} to ${stats.dateRange.end}`);
        
        db.close();
        console.log('\n✅ Successfully appended Q2 data to database!');
    });
}

// Run the append operation
appendNewData().catch(console.error);