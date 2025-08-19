# LinkedIn Automation Agent - Quick Start Guide

## 🚀 Getting Started

### Prerequisites
1. **Node.js** (v16 or higher) - [Download here](https://nodejs.org/)
2. **MongoDB** (v4.4 or higher) - [Download here](https://www.mongodb.com/try/download/community)
3. **Git** - [Download here](https://git-scm.com/downloads)

### Installation

1. **Clone and Setup**
```bash
cd "C:\Users\chait\OneDrive\文档\Projects\Intern_Assignments"
```

2. **Install Dependencies** (Already done)
```bash
npm install
cd client && npm install && cd ..
```

3. **Setup Environment**
```bash
copy .env.example .env
```

4. **Edit .env file** with your configuration:
   - Set your MongoDB connection string
   - Add your API keys (LinkedIn, OpenAI, Anthropic)
   - Configure JWT secret

### Quick Start (Development)

1. **Start MongoDB**
   - Windows: `net start MongoDB`
   - Or start MongoDB Compass and connect to localhost:27017

2. **Start the Application**
```bash
npm run dev
```

This will start:
- Backend server on http://localhost:5000
- Frontend React app on http://localhost:3000

### Alternative: Start Separately
```bash
# Terminal 1 - Backend
npm run server

# Terminal 2 - Frontend  
npm run client
```

## 📁 Project Structure

```
linkedin-automation-agent/
├── server/                 # Backend (Node.js/Express)
│   ├── index.js           # Main server file
│   ├── models/            # MongoDB schemas
│   ├── routes/            # API endpoints
│   ├── services/          # Business logic
│   ├── middleware/        # Express middleware
│   └── utils/             # Utility functions
├── client/                # Frontend (React)
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── pages/         # Page components
│   │   ├── contexts/      # React contexts
│   │   ├── services/      # API services
│   │   └── theme.js       # Material-UI theme
├── package.json           # Backend dependencies
└── README.md             # Full documentation
```

## 🔑 Environment Variables

Create a `.env` file in the root directory:

```env
# Server
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:3000

# Database
MONGODB_URI=mongodb://localhost:27017/linkedin-automation

# JWT
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRES_IN=7d

# LinkedIn API (Get from LinkedIn Developer Portal)
LINKEDIN_CLIENT_ID=your-linkedin-client-id
LINKEDIN_CLIENT_SECRET=your-linkedin-client-secret
LINKEDIN_REDIRECT_URI=http://localhost:5000/api/linkedin/callback

# AI APIs (Optional but recommended)
OPENAI_API_KEY=your-openai-api-key
ANTHROPIC_API_KEY=your-anthropic-api-key
```

## 🌐 Accessing the Application

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **API Health Check**: http://localhost:5000/api/health

## 📱 Features

### ✅ Implemented
- User authentication (register/login)
- Dashboard with analytics overview
- AI-powered content generation
- Content creation interface
- LinkedIn API integration structure
- Responsive Material-UI design
- Dark/light theme toggle

### 🚧 Next Steps
- Complete LinkedIn OAuth flow
- Implement content scheduling
- Add analytics dashboard
- Build content calendar
- Set up automated posting

## 🛠️ Development Commands

```bash
npm run dev         # Start both frontend and backend
npm run server      # Start backend only
npm run client      # Start frontend only
npm run build       # Build for production
npm run test        # Run tests
npm run lint        # Lint code
```

## 🔍 Troubleshooting

### Common Issues

1. **MongoDB Connection Error**
   - Ensure MongoDB is running
   - Check connection string in .env

2. **Port Already in Use**
   - Change PORT in .env file
   - Kill existing processes: `netstat -ano | findstr :5000`

3. **Module Not Found**
   - Run `npm install` in root directory
   - Run `npm install` in client directory

4. **API Errors**
   - Check backend logs in terminal
   - Verify environment variables

## 📞 Need Help?

- Check the full README.md for detailed documentation
- Review server logs for error messages
- Ensure all environment variables are set correctly
- Verify MongoDB is running and accessible

## 🎯 Next Development Phase

1. Set up LinkedIn Developer App
2. Configure OAuth redirect URLs
3. Implement content scheduling system
4. Add comprehensive analytics
5. Deploy to production environment

---

**Happy Coding! 🚀**
