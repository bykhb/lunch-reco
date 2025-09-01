# 🗺️ 실제 맛집 데이터 연동 가이드

진짜 맛집 데이터를 사용하기 위한 한국 지도 API 설정 방법을 안내합니다.

## 🎯 지원하는 API

### 1. **Kakao Map API** (권장 ⭐)
- ✅ 한국 맛집 데이터 풍부
- ✅ 무료 할당량 관대함 (월 300,000회)
- ✅ 상세한 카테고리 분류
- ✅ 정확한 위치 정보

### 2. **Naver Map API** (대안)
- ✅ 네이버 플레이스 데이터
- ⚠️ CORS 제한으로 백엔드 필요
- ✅ 리뷰 및 평점 정보

## 🚀 Kakao Map API 설정 (추천)

### Step 1: Kakao Developers 계정 생성
1. [Kakao Developers](https://developers.kakao.com/) 접속
2. 카카오 계정으로 로그인
3. "내 애플리케이션" > "애플리케이션 추가하기"

### Step 2: 앱 생성 및 설정
```
앱 이름: 점심 메뉴 추천 시스템
회사명: (개인 프로젝트면 개인명)
```

### Step 3: 플랫폼 등록
1. 생성된 앱 클릭
2. "플랫폼" > "Web 플랫폼 등록"
3. 사이트 도메인 등록:
   ```
   http://localhost:3000    (로컬 개발용)
   http://127.0.0.1:3000   (로컬 개발용)
   https://yourdomain.com   (배포용)
   ```

### Step 4: API 활성화
1. "제품 설정" > "카카오맵"
2. "사용하기" 또는 "활성화 설정" 클릭
3. 다음 API 활성화:
   - ✅ 장소 검색
   - ✅ 카테고리별 장소 검색
   - ✅ 좌표계 변환

### Step 5: API 키 확인
1. "앱 설정" > "앱 키"
2. **REST API 키** 복사 (JavaScript 키 아님!)

### Step 6: 설정 파일 수정
```javascript
// config.js 파일에서
KAKAO_REST_API_KEY: 'your-rest-api-key-here',
```

## 🔧 Naver Map API 설정 (선택사항)

### Step 1: 네이버 클라우드 플랫폼
1. [Naver Cloud Platform](https://www.ncloud.com/) 접속
2. 계정 생성 및 로그인

### Step 2: 애플리케이션 등록
1. "AI·Application Service" > "Maps"
2. "Application 등록"
3. 서비스 URL 등록

### Step 3: API 키 발급
1. Client ID와 Client Secret 복사
2. config.js에 입력:
```javascript
NAVER_CLIENT_ID: 'your-client-id',
NAVER_CLIENT_SECRET: 'your-client-secret',
```

⚠️ **주의**: Naver API는 CORS 제한으로 프론트엔드에서 직접 사용이 어려움

## 💰 비용 정보

### Kakao Map API
- **무료 할당량**: 월 300,000회 호출
- **초과 시**: 건당 0.002원
- **일반적 사용량**: 하루 50-100회 정도 (개인 사용)
- **결론**: 개인 프로젝트는 거의 무료

### Naver Map API
- **무료 할당량**: 월 1,000,000회
- **개인 프로젝트**: 무료로 충분

## 🔍 API 응답 데이터 예시

### Kakao Places API 응답
```json
{
  "documents": [
    {
      "id": "8736523",
      "place_name": "맛나 한식당",
      "category_name": "음식점 > 한식",
      "phone": "02-1234-5678",
      "address_name": "서울 강남구 테헤란로 123",
      "road_address_name": "서울 강남구 테헤란로 123",
      "x": "127.027610",
      "y": "37.497946",
      "place_url": "http://place.map.kakao.com/8736523",
      "distance": "147"
    }
  ]
}
```

## 🎯 구현된 기능들

### ✅ 현재 구현됨
- 실시간 위치 기반 맛집 검색
- 카테고리별 필터링 (한식, 중식, 일식 등)
- 거리순 정렬
- 영업시간 추정
- 가격대 추정
- 상세 주소 표시

### 🔜 향후 추가 가능
- 실제 영업시간 정보
- 리뷰 및 평점 연동
- 메뉴 사진
- 전화번호 연결
- 길찾기 연동

## 🚧 문제 해결

### 자주 발생하는 오류

**1. "API 키가 잘못되었습니다"**
- config.js의 API 키 확인
- REST API 키인지 확인 (JavaScript 키 아님)
- 키에 공백이나 특수문자 없는지 확인

**2. "CORS 오류"**
- Kakao Developers에서 도메인 등록 확인
- http:// 또는 https:// 프로토콜 확인

**3. "할당량 초과"**
- Kakao Developers > 사용량 탭에서 확인
- 월 300,000회 이내인지 점검

**4. "장소가 검색되지 않음"**
- 위치 권한 허용 확인
- 한국 내 위치인지 확인
- 검색 반경 설정 확인

### 디버깅 방법
```javascript
// 브라우저 콘솔에서 확인
console.log('API 상태:', window.lunchSystem.locationService.mapAPIService.primaryAPI);
console.log('검색된 맛집:', window.lunchSystem.nearbyRestaurants);
```

## 🎉 성공적으로 설정되면...

✅ 실제 주변 맛집이 표시됩니다
✅ 정확한 거리와 주소 정보
✅ 실시간 카테고리별 검색
✅ "📍 Kakao Map 실시간 데이터" 표시

---

## 📞 추가 도움

- [Kakao Developers 문서](https://developers.kakao.com/docs/latest/ko/local/dev-guide)
- [Naver Map API 문서](https://www.ncloud.com/product/applicationService/maps)

🍽️ **실제 맛집 데이터로 더 정확한 추천을 받아보세요!**
