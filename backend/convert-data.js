const DataProcessor = require('./data-processor');

// Your raw Google Sheets data
const rawData = `2023            
날짜    요일    이름    식당
01.16    월    이세림    우육면관
01.17    화    김지수    타코끼리
01.18    수    중윤님+지훈님    야마야
01.19    목    선유진님    부타이 2막
01.27    금    훈성님+최원석    티밥
01.31    화    오세진    달래해장
            
날짜    요일    이름    식당
02.01    수    우희님    우스시게
02.03    금    두강+창규    이천가든
02.06    월    하연님    야마야
02.09    목    육민지    락희옥
02.16    목    샤론    탄탄면공방
+더스팟패뷸러스
02.17    금    미연님    바비공방
02.20    월    주영님    짬뽕지존
02.22    수    허윤님    진가와
02.23    목    희정님    몽중헌
            
날짜    요일    이름    식당
03.03    금    종화    왕비집
03.06    월    샤론+효정님+승표님    락희옥
03.08    수    박수연    등촌샤브칼국수
03.09    목    무니님+수민    라크슌
03.10    금    유민님    왕비집
03.13    월    김수빈님+혜인님    chai797
03.14    화    대호형님+혜신+도일    청화우육도삭면
03.15    수    지윤님+현진님+지인님+나은님    진대감
03.16    목    선유진님    chai797
03.20    월    시진+은혜    반쿤콴
03.21    화    시진+아현님    참치공방
03.22    수    리경+서현님    왕비집
03.23    목    홍세진+원석    이태리부대찌개
03.28    화    고은님    경양회관
03.31    금    승찬님+수민님    띤띤`;

async function processData() {
    const processor = new DataProcessor();
    
    console.log('🔄 Processing raw data...');
    const cleanedData = processor.processRawData(rawData);
    
    console.log('📊 Individual lunch records preview:');
    cleanedData.slice(0, 8).forEach((record, idx) => {
        console.log(`${idx + 1}. ${record.date} (${record.day}) - ${record.member_name} → ${record.restaurant} [${record.group_id}] (group of ${record.group_size})`);
    });
    
    console.log(`\n✅ Processed ${cleanedData.length} individual records`);
    
    console.log('\n🗄️ Creating database...');
    const db = await processor.createDatabase();
    
    console.log('📝 Inserting data...');
    await processor.insertData(db, cleanedData);
    
    console.log('📈 Generating statistics...');
    const stats = await processor.generateStats(db);
    
    console.log('\n📋 Normalized Database Summary:');
    console.log(`- Total individual records: ${stats.totalRecords}`);
    console.log(`- Unique group events: ${stats.uniqueGroups}`);
    console.log(`- Unique restaurants: ${stats.uniqueRestaurants}`);
    console.log(`- Unique members: ${stats.uniqueMembers}`);
    console.log(`- Average group size: ${stats.avgGroupSize} people`);
    console.log(`- Date range: ${stats.dateRange.start} to ${stats.dateRange.end}`);
    
    db.close();
    console.log('\n✅ Database created successfully: backend/data/lunch_database.db');
}

// Run the conversion
processData().catch(console.error);