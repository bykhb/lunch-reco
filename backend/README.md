# 🍽️ Lunch Recommendation Backend

A robust Node.js backend server for the lunch recommendation system with database persistence, API management, and Google Sheets integration.

## 🚀 Quick Start

### 1. Install Dependencies
```bash
cd backend
npm install
```

### 2. Environment Setup
```bash
# Copy environment template
cp env.example .env

# Edit .env file with your API keys
nano .env
```

### 3. Initialize Database
```bash
npm run init-db
```

### 4. Start Server
```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm start
```

Server will run on `http://localhost:3001`

## 📊 Database Schema

### Tables

#### `meals`
- Primary table storing lunch records
- Fields: date, day_of_week, user_name, restaurant_name, category, rating, notes
- Indexed by date, user, and restaurant for fast queries

#### `restaurants`
- Restaurant master data with location info
- Integration with map APIs (Kakao/Naver)
- Cached restaurant details

#### `users`
- User profiles and preferences
- Meal statistics and patterns

#### `analytics_cache`
- Cached analytics results
- Performance optimization for complex queries

## 🔌 API Endpoints

### Meals
- `GET /api/meals` - Get meals with filtering
- `POST /api/meals` - Add new meal
- `POST /api/meals/upload-csv` - Bulk upload via CSV
- `DELETE /api/meals/:id` - Delete meal

### Users
- `GET /api/users` - List all users
- `GET /api/users/:username` - Get user details
- `GET /api/users/search/:query` - Search users

### Analytics
- `GET /api/analytics/user/:username` - User-specific analytics
- `GET /api/analytics/overview` - System overview
- `GET /api/analytics/recommendations/:username` - Recommendation data

### Restaurants
- `GET /api/restaurants/nearby` - Location-based search
- `GET /api/restaurants/popular` - Popular restaurants
- `POST /api/restaurants` - Add restaurant

### Chat
- `POST /api/chat/message` - ChatGPT integration with context

## 🔧 Configuration

### Required Environment Variables

```env
NODE_ENV=development
PORT=3001
DATABASE_PATH=./data/lunch_database.db

# API Keys
OPENAI_API_KEY=your_openai_key
KAKAO_REST_API_KEY=your_kakao_key
GOOGLE_SHEETS_API_KEY=your_google_sheets_key

# Security
JWT_SECRET=your_jwt_secret
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# CORS
ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

## 📁 Project Structure

```
backend/
├── config/
│   └── database.js          # Database configuration
├── routes/
│   ├── meals.js             # Meals API
│   ├── users.js             # Users API
│   ├── analytics.js         # Analytics API
│   ├── restaurants.js       # Restaurants API
│   └── chat.js              # Chat/AI API
├── scripts/
│   └── init-database.js     # Database initialization
├── data/                    # SQLite database files
├── uploads/                 # Temporary file uploads
├── server.js                # Main server file
├── package.json
└── .env                     # Environment variables
```

## 🔄 Data Flow

### 1. Frontend → Backend
- Frontend uses `api-service.js` to communicate with backend
- All data persistence handled on backend
- Real-time analytics and caching

### 2. Google Sheets Integration
```
Google Sheets → Backend API → Database → Frontend
```

### 3. Location Services
```
User Location → Backend → Map APIs → Restaurant Data → Frontend
```

### 4. AI Chat
```
User Message → Backend → OpenAI API → Contextualized Response → Frontend
```

## 🛠️ Development

### Running in Development
```bash
npm run dev
```
Uses `nodemon` for auto-restart on file changes.

### Database Management
```bash
# Initialize/reset database
npm run init-db

# Check database health
curl http://localhost:3001/api/health
```

### Testing APIs
```bash
# Health check
curl http://localhost:3001/api/health

# Get meals
curl "http://localhost:3001/api/meals?user_name=김지수"

# Add meal
curl -X POST http://localhost:3001/api/meals \
  -H "Content-Type: application/json" \
  -d '{"date":"2023-12-01","day_of_week":"금","user_name":"테스트","restaurant_name":"테스트식당"}'
```

## 📤 Deployment

### Production Setup
1. Set `NODE_ENV=production`
2. Use proper database (PostgreSQL recommended)
3. Set up process manager (PM2)
4. Configure reverse proxy (nginx)
5. Enable HTTPS

### Docker Support (Optional)
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3001
CMD ["npm", "start"]
```

## 🔐 Security Features

- **Rate Limiting**: 100 requests per 15 minutes per IP
- **CORS Protection**: Configurable allowed origins
- **Helmet.js**: Security headers
- **Input Validation**: SQL injection prevention
- **File Upload Limits**: 5MB max file size

## 🚨 Error Handling

- Structured error responses
- Detailed logging in development
- Graceful degradation when services unavailable
- Health check endpoint for monitoring

## 📝 API Response Format

### Success Response
```json
{
  "meals": [...],
  "pagination": {
    "total": 100,
    "limit": 20,
    "offset": 0,
    "hasMore": true
  }
}
```

### Error Response
```json
{
  "error": "Error message",
  "details": "Additional context (development only)"
}
```

## 🔄 Google Sheets Integration

The backend handles Google Sheets synchronization:

1. **Automatic Sync**: Scheduled sync with Google Sheets
2. **Manual Trigger**: API endpoint for on-demand sync
3. **Data Validation**: Ensures data integrity
4. **Conflict Resolution**: Handles duplicate data

## 🎯 Performance Optimizations

- **Database Indexing**: Optimized queries
- **Analytics Caching**: Pre-computed results
- **Connection Pooling**: Efficient DB connections
- **Response Compression**: Reduced payload sizes

## 📋 TODO

- [ ] PostgreSQL migration
- [ ] Redis caching layer
- [ ] User authentication (JWT)
- [ ] Real-time notifications
- [ ] Advanced analytics
- [ ] Mobile app API support

---

🍽️ **Ready for production-grade lunch recommendations!**
