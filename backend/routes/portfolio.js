// backend/routes/portfolio.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/auth');
const marketData = require('../services/marketData');

// --- GET PORTFOLIO ---
router.get('/', authMiddleware, async (req, res) => {
  try {
    const userId = req.userId;

    // Get cash balance and initial cash
    const cashResult = await pool.query(
      'SELECT cash, initial_cash FROM portfolios WHERE user_id = $1',
      [userId]
    );
    if (cashResult.rows.length === 0) {
      return res.status(404).json({ message: 'Portfolio not found' });
    }
    
    const cash = parseFloat(cashResult.rows[0].cash) || 0;
    const initialCash = parseFloat(cashResult.rows[0].initial_cash) || 50000;

    // Get user holdings
    const stocksResult = await pool.query(
      'SELECT symbol, quantity, avg_price FROM holdings WHERE user_id = $1 AND quantity > 0',
      [userId]
    );
    
    const holdings = stocksResult.rows;
    let totalStockValue = 0;
    let totalUnrealizedPL = 0;
    
    // Fetch current prices and calculate values
    const holdingsWithPrices = await Promise.all(
      holdings.map(async (holding) => {
        const currentPrice = await marketData.getPrice(holding.symbol);
        const quantity = parseFloat(holding.quantity);
        const avgPrice = parseFloat(holding.avg_price);
        const currentValue = currentPrice ? currentPrice * quantity : 0;
        const unrealizedPL = currentPrice ? (currentPrice - avgPrice) * quantity : 0;
        
        totalStockValue += currentValue;
        totalUnrealizedPL += unrealizedPL;
        
        return {
          symbol: holding.symbol,
          quantity: quantity,
          avgPrice: avgPrice,
          currentPrice: currentPrice || null,
          currentValue: currentValue,
          unrealizedPL: unrealizedPL,
          unrealizedPLPercent: avgPrice > 0 ? ((currentPrice - avgPrice) / avgPrice) * 100 : 0
        };
      })
    );

    const totalPortfolioValue = cash + totalStockValue;
    const totalPL = totalPortfolioValue - initialCash;
    const totalPLPercent = (totalPL / initialCash) * 100;

    res.json({
      cash: cash,
      initialCash: initialCash,
      holdings: holdingsWithPrices,
      totalStockValue: totalStockValue,
      totalPortfolioValue: totalPortfolioValue,
      totalUnrealizedPL: totalUnrealizedPL,
      totalPL: totalPL,
      totalPLPercent: totalPLPercent
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
