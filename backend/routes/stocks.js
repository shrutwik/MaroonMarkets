// backend/routes/stocks.js
const express = require('express');
const router = express.Router();
const marketData = require('../services/marketData');
const authMiddleware = require('../middleware/auth');

// Search stocks
router.get('/search', async (req, res) => {
  try {
    const query = req.query.q;
    if (!query || query.length < 1) {
      return res.status(400).json({ message: 'Search query is required' });
    }

    console.log(`Stock search request for: ${query}`);
    const results = await marketData.searchStocks(query);
    console.log(`Returning ${results.length} results`);
    
    if (results.length === 0) {
      // Try direct symbol lookup as fallback
      try {
        const priceData = await marketData.fetchPrice(query.toUpperCase());
        if (priceData) {
          return res.json([{
            symbol: query.toUpperCase(),
            name: query.toUpperCase(),
            exchange: 'N/A'
          }]);
        }
      } catch (fallbackErr) {
        console.log('Fallback lookup also failed');
      }
    }
    
    res.json(results);
  } catch (err) {
    console.error('Search endpoint error:', err);
    res.status(500).json({ message: 'Server error: ' + err.message });
  }
});

// Get current price for a symbol
router.get('/price/:symbol', async (req, res) => {
  try {
    const symbol = req.params.symbol.toUpperCase();
    const price = await marketData.getPrice(symbol);
    
    if (!price) {
      return res.status(404).json({ message: 'Price not found for this symbol' });
    }
    
    res.json({ symbol, price });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get prices for multiple symbols
router.post('/prices', async (req, res) => {
  try {
    const { symbols } = req.body;
    if (!Array.isArray(symbols) || symbols.length === 0) {
      return res.status(400).json({ message: 'symbols array is required' });
    }

    const prices = await marketData.fetchPrices(symbols);
    res.json(prices);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get detailed quote for a symbol
router.get('/quote/:symbol', async (req, res) => {
  try {
    const symbol = req.params.symbol.toUpperCase();
    const priceData = await marketData.fetchPrice(symbol);
    
    if (!priceData) {
      return res.status(404).json({ message: 'Quote not found for this symbol' });
    }
    
    res.json(priceData);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
