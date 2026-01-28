const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const app = express();
require('dotenv').config();

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));

// Parse incoming JSON
app.use(express.json());

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.io
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Set up Socket.io connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
  
  // Client can subscribe to specific stock symbols
  socket.on('subscribe', (symbol) => {
    socket.join(`stock:${symbol.toUpperCase()}`);
  });
  
  socket.on('unsubscribe', (symbol) => {
    socket.leave(`stock:${symbol.toUpperCase()}`);
  });
});

// Initialize price updater with Socket.io
const priceUpdater = require('./services/priceUpdater');
priceUpdater.setSocketIO(io);
priceUpdater.startPriceUpdater();

// Routes
const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

// Portfolio routes
const portfolioRoutes = require('./routes/portfolio');
app.use('/api/portfolio', portfolioRoutes);

// Trade routes
const tradeRoutes = require('./routes/trades');
app.use('/api/trades', tradeRoutes);

// Stock routes
const stockRoutes = require('./routes/stocks');
app.use('/api/stocks', stockRoutes);

// Leaderboard routes
const leaderboardRoutes = require('./routes/leaderboard');
app.use('/api/leaderboard', leaderboardRoutes);

// Market status route
const { getMarketStatus } = require('./utils/marketHours');
app.get('/api/market/status', (req, res) => {
  res.json(getMarketStatus());
});

// Root test route
app.get('/', (req, res) => {
  res.send('Backend API running');
});

// Start server
const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Socket.io server initialized`);
});