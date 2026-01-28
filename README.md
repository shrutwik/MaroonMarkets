# MaroonMarkets - Trading Competition Platform

A real-time stock trading competition platform for university students. Trade with fake money using real market prices, compete on leaderboards, and build your portfolio.

## Features

- ✅ Real-time stock prices (updates every 10 seconds during market hours)
- ✅ Buy/Sell stocks with real-time market prices
- ✅ Portfolio tracking with P&L calculations
- ✅ Leaderboard rankings
- ✅ Market hours validation (9:30 AM - 4:00 PM ET, weekdays)
- ✅ WebSocket-based real-time price updates
- ✅ User authentication (signup/login)
- ✅ Starting cash: $50,000 per user

## Tech Stack

### Backend
- Node.js + Express
- PostgreSQL
- Socket.io (WebSocket)
- Yahoo Finance API (via yahoo-finance2)
- JWT authentication

### Frontend
- React + Vite
- Tailwind CSS
- Socket.io-client
- React Router

## Setup Instructions

### Prerequisites
- Node.js (v16 or higher)
- PostgreSQL database
- npm or yarn

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the `backend` directory:
```env
PORT=4000
DB_USER=postgres
DB_HOST=localhost
DB_NAME=maroonmarkets
DB_PASSWORD=your_password
DB_PORT=5432
JWT_SECRET=your_secret_key_here
FRONTEND_URL=http://localhost:5173
```

4. Create the database:
```bash
createdb maroonmarkets
```

5. Initialize the database tables:
```bash
node init.js
```

6. Start the backend server:
```bash
node index.js
```

The backend will run on `http://localhost:4000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the `frontend` directory (optional):
```env
VITE_API_URL=http://localhost:4000/api
```

4. Start the development server:
```bash
npm run dev
```

The frontend will run on `http://localhost:5173`

## Usage

1. **Sign Up**: Create a new account
2. **Login**: Access your account
3. **Trade**: Search for stocks and buy/sell shares
4. **Portfolio**: View your holdings and P&L
5. **Leaderboard**: See rankings of all users

## API Endpoints

### Authentication
- `POST /api/auth/signup` - Create new account
- `POST /api/auth/login` - Login

### Trading
- `POST /api/trades/buy` - Buy stocks
- `POST /api/trades/sell` - Sell stocks
- `GET /api/trades/history` - Get trade history

### Portfolio
- `GET /api/portfolio` - Get portfolio with real-time values

### Stocks
- `GET /api/stocks/search?q=query` - Search stocks
- `GET /api/stocks/price/:symbol` - Get current price
- `POST /api/stocks/prices` - Get multiple prices
- `GET /api/stocks/quote/:symbol` - Get detailed quote

### Leaderboard
- `GET /api/leaderboard?sortBy=totalValue` - Get leaderboard

### Market
- `GET /api/market/status` - Check market status

## Database Schema

- `users` - User accounts
- `portfolios` - User portfolios (cash balance)
- `holdings` - Stock holdings per user
- `trades` - Trade history
- `stock_prices` - Cached stock prices

## Notes

- Market hours: 9:30 AM - 4:00 PM ET, Monday-Friday
- Prices update every 10 seconds during market hours
- Starting cash: $50,000 per user
- All prices are fetched from Yahoo Finance in real-time
- Portfolio values are calculated in real-time based on current prices

## Development

### Backend
- The price updater runs every 10 seconds during market hours
- WebSocket server broadcasts price updates to connected clients
- Market hours are checked before allowing trades

### Frontend
- Real-time price updates via Socket.io
- Protected routes require authentication
- Responsive design with Tailwind CSS

## License

MIT
