# LinkedIn Content Automation Agent

A comprehensive AI-powered LinkedIn content automation platform that helps professionals create, schedule, and analyze LinkedIn content with advanced analytics and user insights.

## 🚀 Features

### Core Functionality
- **AI-Powered Content Generation**: Generate engaging LinkedIn posts using GPT-4, GPT-3.5, and Claude AI models
- **User Profile Analysis**: Deep analysis of user profiles and industry insights
- **LinkedIn API Integration**: Full integration for posting and analytics
- **Content Scheduling**: Advanced scheduling system with recurring posts
- **Performance Analytics**: Comprehensive dashboard with engagement metrics
- **Content Calendar**: Visual calendar interface for content planning

### Key Capabilities
- **Multi-AI Model Support**: Choose between OpenAI GPT and Anthropic Claude models
- **Industry-Specific Content**: Tailored content based on user's industry and audience
- **Optimal Posting Times**: AI-driven recommendations for best posting times
- **Competitor Analysis**: Track and analyze competitor performance
- **Content Scoring**: AI-powered quality and engagement predictions
- **Bulk Operations**: Schedule multiple posts at once
- **Rich Analytics**: Demographics, engagement trends, and audience insights

## 🏗️ Architecture

### Backend (Node.js/Express)
```
server/
├── index.js                 # Main application entry point
├── models/                  # MongoDB schemas
│   ├── User.js             # User profile and preferences
│   ├── Content.js          # Content management
│   └── Analytics.js        # Analytics data
├── routes/                  # API endpoints
│   ├── auth.js             # Authentication
│   ├── content.js          # Content CRUD operations
│   ├── linkedin.js         # LinkedIn integration
│   ├── analytics.js        # Analytics and reporting
│   ├── scheduler.js        # Content scheduling
│   └── users.js            # User management
├── services/                # Business logic
│   ├── aiService.js        # AI content generation
│   ├── linkedinService.js  # LinkedIn API integration
│   └── schedulerService.js # Background job processing
├── middleware/              # Express middleware
│   ├── auth.js             # Authentication middleware
│   ├── validation.js       # Input validation
│   └── errorHandler.js     # Error handling
└── utils/                   # Utility functions
    └── logger.js           # Logging configuration
```

### Frontend (React.js)
```
client/
├── src/
│   ├── components/         # Reusable UI components
│   ├── pages/             # Application pages
│   ├── contexts/          # React contexts (Auth, etc.)
│   ├── services/          # API service layer
│   ├── hooks/             # Custom React hooks
│   └── utils/             # Utility functions
└── public/                # Static assets
```

## 🛠️ Technology Stack

### Backend
- **Runtime**: Node.js 16+
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT with bcrypt
- **AI Integration**: OpenAI API, Anthropic Claude API
- **Social Media**: LinkedIn API v2
- **Job Scheduling**: node-cron
- **Logging**: Winston
- **Security**: Helmet, CORS, Rate limiting

### Frontend
- **Framework**: React 18
- **Routing**: React Router v6
- **State Management**: React Query, Context API
- **UI Framework**: Material-UI (MUI)
- **Styling**: CSS-in-JS with Emotion
- **Charts**: Recharts
- **Forms**: React Hook Form
- **Notifications**: React Hot Toast

## 📋 Prerequisites

- Node.js 16 or higher
- MongoDB 4.4 or higher
- LinkedIn Developer Account
- OpenAI API Key (optional)
- Anthropic API Key (optional)

## ⚙️ Installation

### 1. Clone the Repository
```bash
git clone <repository-url>
cd linkedin-automation-agent
```

### 2. Install Dependencies
```bash
# Install server dependencies
npm install

# Install client dependencies
cd client
npm install
cd ..
```

### 3. Environment Configuration
Create a `.env` file in the root directory:

```env
# Server Configuration
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:3000

# Database
MONGODB_URI=mongodb://localhost:27017/linkedin-automation

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=7d

# LinkedIn API
LINKEDIN_CLIENT_ID=your-linkedin-client-id
LINKEDIN_CLIENT_SECRET=your-linkedin-client-secret
LINKEDIN_REDIRECT_URI=http://localhost:5000/api/linkedin/callback

# AI Services
OPENAI_API_KEY=your-openai-api-key
ANTHROPIC_API_KEY=your-anthropic-api-key

# Email Configuration (optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# Logging
LOG_LEVEL=info
```

### 4. Database Setup
Ensure MongoDB is running on your system:

```bash
# Ubuntu/Debian
sudo systemctl start mongod

# macOS with Homebrew
brew services start mongodb-community

# Windows
net start MongoDB
```

### 5. LinkedIn API Setup

1. Go to [LinkedIn Developer Portal](https://www.linkedin.com/developers/)
2. Create a new app
3. Add these permissions:
   - `r_liteprofile` (Basic profile)
   - `r_emailaddress` (Email address)
   - `w_member_social` (Share on behalf of member)
   - `r_organization_social` (Read organization posts)
4. Set redirect URL to: `http://localhost:5000/api/linkedin/callback`
5. Copy Client ID and Client Secret to your `.env` file

### 6. AI API Setup

#### OpenAI Setup
1. Visit [OpenAI Platform](https://platform.openai.com/)
2. Create an account and generate an API key
3. Add the key to your `.env` file

#### Anthropic Setup (Optional)
1. Visit [Anthropic Console](https://console.anthropic.com/)
2. Create an account and generate an API key
3. Add the key to your `.env` file

## 🚀 Running the Application

### Development Mode
```bash
# Start both server and client in development mode
npm run dev

# Or start them separately:
# Terminal 1 - Backend
npm run server

# Terminal 2 - Frontend
npm run client
```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
- API Documentation: http://localhost:5000/api-docs (if implemented)

### Production Mode
```bash
# Build the client
npm run build

# Start the production server
npm start
```

## 📖 API Documentation

### Authentication Endpoints
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/verify` - Verify JWT token
- `POST /api/auth/refresh` - Refresh JWT token

### Content Management
- `GET /api/content` - Get user's content
- `POST /api/content` - Create new content
- `PUT /api/content/:id` - Update content
- `DELETE /api/content/:id` - Delete content
- `POST /api/content/generate` - Generate AI content
- `POST /api/content/:id/publish` - Publish to LinkedIn
- `POST /api/content/:id/schedule` - Schedule content

### LinkedIn Integration
- `GET /api/linkedin/auth` - Get LinkedIn auth URL
- `GET /api/linkedin/callback` - OAuth callback
- `GET /api/linkedin/profile` - Get LinkedIn profile
- `DELETE /api/linkedin/disconnect` - Disconnect LinkedIn

### Analytics
- `GET /api/analytics/overview` - Analytics overview
- `GET /api/analytics/content/:id` - Content-specific analytics
- `GET /api/analytics/audience` - Audience insights
- `GET /api/analytics/export` - Export analytics data

### Scheduling
- `GET /api/scheduler/scheduled` - Get scheduled content
- `GET /api/scheduler/calendar` - Calendar view
- `GET /api/scheduler/optimal-times` - Get optimal posting times

## 🔧 Configuration

### AI Model Configuration
Users can choose between different AI models:
- **GPT-4**: Highest quality, slower, more expensive
- **GPT-3.5 Turbo**: Good balance of quality and speed
- **Claude-3**: Alternative AI model with different strengths

### Content Types Supported
- **Posts**: Standard LinkedIn posts
- **Articles**: Long-form LinkedIn articles
- **Images**: Posts with image attachments
- **Videos**: Posts with video content
- **Polls**: Interactive poll posts

### Scheduling Options
- **One-time**: Schedule for specific date/time
- **Recurring**: Daily, weekly, or monthly schedules
- **Bulk scheduling**: Schedule multiple posts with intervals
- **Optimal timing**: AI-suggested best posting times

## 📊 Analytics Features

### Performance Metrics
- Impressions and reach
- Likes, comments, and shares
- Click-through rates
- Engagement rates
- Follower growth

### Audience Insights
- Demographics breakdown
- Industry analysis
- Job function distribution
- Geographic distribution
- Company size analysis

### Content Analysis
- Top-performing content
- Content type performance
- Posting time analysis
- Hashtag performance
- Trend identification

## 🛡️ Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt with salt rounds
- **Rate Limiting**: Prevent API abuse
- **Input Validation**: Joi schema validation
- **CORS Protection**: Cross-origin request handling
- **Helmet.js**: Security headers
- **Error Handling**: Comprehensive error management

## 🔄 Deployment

### Environment Setup
1. Set `NODE_ENV=production`
2. Use production MongoDB instance
3. Configure production LinkedIn app
4. Set secure JWT secret
5. Configure email service
6. Set up SSL/TLS certificates

### Deployment Options

#### Heroku
```bash
# Add Heroku remote
heroku git:remote -a your-app-name

# Set environment variables
heroku config:set NODE_ENV=production
heroku config:set MONGODB_URI=your-production-mongodb-uri
# ... set other env vars

# Deploy
git push heroku main
```

#### Docker
```dockerfile
# Use provided Dockerfile
docker build -t linkedin-automation .
docker run -p 5000:5000 linkedin-automation
```

#### Traditional VPS
1. Clone repository on server
2. Install dependencies
3. Configure environment variables
4. Set up process manager (PM2)
5. Configure reverse proxy (Nginx)
6. Set up SSL certificates

## 🧪 Testing

```bash
# Run backend tests
npm test

# Run frontend tests
cd client
npm test

# Run with coverage
npm run test:coverage
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

For support and questions:
- Create an issue on GitHub
- Check the documentation
- Review API endpoints
- Verify environment configuration

## 🚧 Roadmap

### Upcoming Features
- [ ] Multi-platform support (Twitter, Facebook)
- [ ] Advanced A/B testing
- [ ] Team collaboration features
- [ ] Custom AI training
- [ ] Advanced analytics dashboard
- [ ] Mobile application
- [ ] Integration with CRM systems
- [ ] White-label solutions

### Performance Improvements
- [ ] Redis caching
- [ ] CDN integration
- [ ] Database optimization
- [ ] API response caching
- [ ] Image optimization

## ⚠️ Important Notes

1. **API Rate Limits**: Respect LinkedIn API rate limits
2. **Data Privacy**: Ensure compliance with data protection regulations
3. **Content Guidelines**: Follow LinkedIn's content policies
4. **Token Security**: Keep API keys and tokens secure
5. **Database Backups**: Regular backups recommended
6. **Monitoring**: Set up application monitoring
7. **Updates**: Keep dependencies updated for security

## 📞 Contact

For questions about this project, please reach out through GitHub issues or the provided contact methods in the repository.
#   A s s i g n m e n t - I n f l u e n c e  
 