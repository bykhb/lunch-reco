# 점심 메뉴 추천 시스템 🍽️

A smart lunch menu recommendation system that analyzes your historical dining data to provide personalized suggestions through a chat interface.

## Features

- **Chat-based Interface**: Interactive conversation for menu recommendations
- **Data Analysis**: Analyzes your lunch patterns and preferences
- **Smart Recommendations**: Suggests menus based on:
  - Recent meal history
  - Frequency of dishes
  - Weekly patterns
  - Seasonal preferences
- **File Upload**: Import your lunch data via CSV files
- **Beautiful UI**: Modern, responsive design with animations
- **Real-time Statistics**: View your dining analytics in the sidebar

## How to Use

1. **Open the Application**: Simply open `index.html` in your web browser
2. **Try Sample Data**: The app comes pre-loaded with sample data based on your provided lunch records
3. **Upload Your Data**: Use the sidebar to upload your own CSV file with lunch data
4. **Chat for Recommendations**: Ask questions like:
   - "오늘 점심 뭐 먹을까?"
   - "새로운 메뉴 추천해줘"
   - "이번 주에 먹지 않은 메뉴 추천해줘"
   - "내가 자주 먹는 메뉴는 뭐야?"

## Data Format

Your CSV file should have the following columns:
```
날짜,요일,이름,식당
2023-01-16,월,이세현,우육면간
2023-01-17,화,김지수,타코까리
```

Or you can use the provided `sample_data.csv` as a template.

## Features Included

### Recommendation Engine
- **Today's Recommendations**: Suggests dishes you haven't eaten recently
- **Frequent Meals**: Shows your most commonly eaten dishes
- **New Discoveries**: Recommends rarely eaten or new dishes
- **Weekly Analysis**: Analyzes current week's meal patterns
- **Pattern Analysis**: Provides insights into your dining habits

### Chat Commands
The system responds to natural language queries in Korean:
- 점심 관련 질문
- 메뉴 추천 요청
- 통계 및 분석 요청
- 새로운 메뉴 발견

### Analytics Dashboard
- Total meal count
- Unique dishes tried
- Most frequent dishes
- Weekly meal statistics
- Recent meals history

## Technology Stack

- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Styling**: Modern CSS with Flexbox/Grid, animations
- **Icons**: Font Awesome
- **Fonts**: Inter (Google Fonts)
- **Data Processing**: Client-side JavaScript for CSV parsing

## Browser Compatibility

Works on all modern browsers including:
- Chrome/Chromium
- Firefox
- Safari
- Edge

## Mobile Responsive

The application is fully responsive and works great on:
- Desktop computers
- Tablets
- Mobile phones

## Getting Started

1. Clone or download the project files
2. Open `index.html` in your web browser
3. Start chatting with the recommendation system!

No server setup required - this is a client-side application.

---

Built with ❤️ for better lunch decisions!
