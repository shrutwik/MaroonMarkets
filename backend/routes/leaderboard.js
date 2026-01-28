// backend/routes/leaderboard.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const marketData = require('../services/marketData');

// Get leaderboard
router.get('/', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100;
    const sortBy = req.query.sortBy || 'totalValue'; // totalValue, totalPL, totalPLPercent

    // Get all portfolios with user info
    const portfoliosResult = await pool.query(`
      SELECT 
        p.user_id,
        p.cash,
        p.initial_cash,
        u.username,
        u.email
      FROM portfolios p
      JOIN users u ON p.user_id = u.id
    `);

    // Calculate portfolio values for each user
    const leaderboard = await Promise.all(
      portfoliosResult.rows.map(async (portfolio) => {
        const userId = portfolio.user_id;
        const cash = parseFloat(portfolio.cash) || 0;
        const initialCash = parseFloat(portfolio.initial_cash) || 50000;

        // Get holdings
        const holdingsResult = await pool.query(
          'SELECT symbol, quantity, avg_price FROM holdings WHERE user_id = $1 AND quantity > 0',
          [userId]
        );

        let totalStockValue = 0;
        const holdings = holdingsResult.rows;

        // Calculate stock values
        for (const holding of holdings) {
          const currentPrice = await marketData.getPrice(holding.symbol);
          if (currentPrice) {
            totalStockValue += currentPrice * parseFloat(holding.quantity);
          }
        }

        const totalPortfolioValue = cash + totalStockValue;
        const totalPL = totalPortfolioValue - initialCash;
        const totalPLPercent = (totalPL / initialCash) * 100;

        return {
          userId,
          username: portfolio.username,
          email: portfolio.email,
          cash,
          totalStockValue,
          totalPortfolioValue,
          totalPL,
          totalPLPercent,
          initialCash
        };
      })
    );

    // Sort leaderboard
    leaderboard.sort((a, b) => {
      switch (sortBy) {
        case 'totalPL':
          return b.totalPL - a.totalPL;
        case 'totalPLPercent':
          return b.totalPLPercent - a.totalPLPercent;
        case 'totalValue':
        default:
          return b.totalPortfolioValue - a.totalPortfolioValue;
      }
    });

    // Add rank and limit
    const ranked = leaderboard.slice(0, limit).map((entry, index) => ({
      rank: index + 1,
      ...entry
    }));

    res.json({
      leaderboard: ranked,
      sortBy,
      totalUsers: leaderboard.length
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
