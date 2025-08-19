# Copy this to .env and fill in your actual values
cp .env.example .env

# Install dependencies if not already done
npm install
cd client && npm install && cd ..

# Start MongoDB (make sure MongoDB is installed and running)
# On Windows with MongoDB as a service:
net start MongoDB

# On macOS with Homebrew:
# brew services start mongodb-community

# On Ubuntu/Debian:
# sudo systemctl start mongod

# Start the development server
npm run dev

# Or start backend and frontend separately:
# Terminal 1: npm run server
# Terminal 2: npm run client
