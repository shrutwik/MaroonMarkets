// backend/routes/trades.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/auth');
const marketData = require('../services/marketData');

// BUY endpoint
router.post('/buy', authMiddleware, async (req, res) => {
  const userId = req.userId;
  const { symbol, quantity } = req.body;

  // Basic validation
  if (!symbol || !quantity) {
    return res.status(400).json({ message: 'symbol and quantity are required' });
  }
  if (quantity <= 0 || !Number.isInteger(Number(quantity))) {
    return res.status(400).json({ message: 'quantity must be a positive integer' });
  }

  const sym = symbol.toUpperCase();
  
  // Fetch real-time price (try fresh, fallback to cache if rate limited)
  let price = await marketData.getPrice(sym, false); // Try fresh price first
  if (!price || price <= 0) {
    // If fresh price fails (rate limited), try cache
    console.log(`Fresh price fetch failed for ${sym}, trying cache...`);
    price = await marketData.getPrice(sym, true); // Use cache
    if (!price || price <= 0) {
      return res.status(400).json({ 
        message: 'Unable to fetch current price. Yahoo Finance may be rate limiting. Please wait a moment and try again.' 
      });
    }
  }

  const cost = quantity * price;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1) Check cash
    const cashRes = await client.query(
      'SELECT cash FROM portfolios WHERE user_id = $1 FOR UPDATE',
      [userId]
    );
    if (cashRes.rows.length === 0) {
      return res.status(404).json({ message: 'Portfolio not found' });
    }

    const cash = Number(cashRes.rows[0].cash);
    if (cash < cost) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Not enough cash' });
    }

    // 2) Deduct cash
    await client.query(
      'UPDATE portfolios SET cash = cash - $1 WHERE user_id = $2',
      [cost, userId]
    );

    // 3) Upsert holding (update avg price properly)
    // Get existing holding
    const holdRes = await client.query(
      'SELECT quantity, avg_price FROM holdings WHERE user_id = $1 AND symbol = $2 FOR UPDATE',
      [userId, sym]
    );

    if (holdRes.rows.length === 0) {
      await client.query(
        'INSERT INTO holdings (user_id, symbol, quantity, avg_price) VALUES ($1, $2, $3, $4)',
        [userId, sym, quantity, price]
      );
    } else {
      const oldQty = Number(holdRes.rows[0].quantity);
      const oldAvg = Number(holdRes.rows[0].avg_price);

      const newQty = oldQty + quantity;
      const newAvg = ((oldQty * oldAvg) + (quantity * price)) / newQty;

      await client.query(
        'UPDATE holdings SET quantity = $1, avg_price = $2 WHERE user_id = $3 AND symbol = $4',
        [newQty, newAvg, userId, sym]
      );
    }

    // 4) Log trade
    await client.query(
      'INSERT INTO trades (user_id, stock_symbol, type, quantity, price) VALUES ($1, $2, $3, $4, $5)',
      [userId, sym, 'BUY', quantity, price]
    );

    await client.query('COMMIT');
    
    // Add symbol to active list for price updates
    marketData.addActiveSymbol(sym);
    
    res.json({ message: 'Buy successful', symbol: sym, quantity, price, totalCost: cost });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    client.release();
  }
});

// SELL endpoint
router.post('/sell', authMiddleware, async (req, res) => {
  const userId = req.userId;
  const { symbol, quantity } = req.body;

  // Basic validation
  if (!symbol || !quantity) {
    return res.status(400).json({ message: 'symbol and quantity are required' });
  }
  if (quantity <= 0 || !Number.isInteger(Number(quantity))) {
    return res.status(400).json({ message: 'quantity must be a positive integer' });
  }

  const sym = symbol.toUpperCase();
  
  // Fetch real-time price (try fresh, fallback to cache if rate limited)
  let price = await marketData.getPrice(sym, false); // Try fresh price first
  if (!price || price <= 0) {
    // If fresh price fails (rate limited), try cache
    console.log(`Fresh price fetch failed for ${sym}, trying cache...`);
    price = await marketData.getPrice(sym, true); // Use cache
    if (!price || price <= 0) {
      return res.status(400).json({ 
        message: 'Unable to fetch current price. Yahoo Finance may be rate limiting. Please wait a moment and try again.' 
      });
    }
  }

  const revenue = quantity * price;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1) Check if user has enough shares
    const holdRes = await client.query(
      'SELECT quantity FROM holdings WHERE user_id = $1 AND symbol = $2 FOR UPDATE',
      [userId, sym]
    );
    
    if (holdRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'You do not own any shares of this stock' });
    }

    const ownedQty = Number(holdRes.rows[0].quantity);
    if (ownedQty < quantity) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: `Insufficient shares. You own ${ownedQty} shares` });
    }

    // 2) Update holdings
    const newQty = ownedQty - quantity;
    if (newQty === 0) {
      // Remove holding if quantity becomes 0
      await client.query(
        'DELETE FROM holdings WHERE user_id = $1 AND symbol = $2',
        [userId, sym]
      );
      // Remove from active symbols if no one else holds it
      const otherHoldings = await client.query(
        'SELECT COUNT(*) FROM holdings WHERE symbol = $1 AND quantity > 0',
        [sym]
      );
      if (otherHoldings.rows[0].count === '0') {
        marketData.removeActiveSymbol(sym);
      }
    } else {
      await client.query(
        'UPDATE holdings SET quantity = $1 WHERE user_id = $2 AND symbol = $3',
        [newQty, userId, sym]
      );
    }

    // 3) Add cash
    await client.query(
      'UPDATE portfolios SET cash = cash + $1 WHERE user_id = $2',
      [revenue, userId]
    );

    // 4) Log trade
    await client.query(
      'INSERT INTO trades (user_id, stock_symbol, type, quantity, price) VALUES ($1, $2, $3, $4, $5)',
      [userId, sym, 'SELL', quantity, price]
    );

    await client.query('COMMIT');
    res.json({ message: 'Sell successful', symbol: sym, quantity, price, totalRevenue: revenue });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    client.release();
  }
});

// Get trade history
router.get('/history', authMiddleware, async (req, res) => {
  const userId = req.userId;
  const limit = parseInt(req.query.limit) || 50;

  try {
    const result = await pool.query(
      `SELECT id, stock_symbol, type, quantity, price, created_at 
       FROM trades 
       WHERE user_id = $1 
       ORDER BY created_at DESC 
       LIMIT $2`,
      [userId, limit]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;