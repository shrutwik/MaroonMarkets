// backend/services/marketData.js
// Using Alpha Vantage API (free tier: 5 calls/min, 500 calls/day)
const axios = require('axios');
const pool = require('../db');

// Alpha Vantage API configuration
const ALPHA_VANTAGE_API_KEY = process.env.ALPHA_VANTAGE_API_KEY || 'demo'; // Get free key from alphavantage.co
const ALPHA_VANTAGE_BASE_URL = 'https://www.alphavantage.co/query';

// Cache to store active symbols (stocks users are holding or watching)
let activeSymbols = new Set();

// Rate limiting: track last request time
let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL = 12000; // 12 seconds between requests (5 calls/min = 1 call per 12 seconds)

// Add symbol to active list
function addActiveSymbol(symbol) {
  activeSymbols.add(symbol.toUpperCase());
}

// Remove symbol from active list
function removeActiveSymbol(symbol) {
  activeSymbols.delete(symbol.toUpperCase());
}

// Get all active symbols
function getActiveSymbols() {
  return Array.from(activeSymbols);
}

// Fetch price for a single symbol using Alpha Vantage
async function fetchPrice(symbol) {
  try {
    // Rate limiting: wait if needed
    const now = Date.now();
    const timeSinceLastRequest = now - lastRequestTime;
    if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
      await new Promise(resolve => setTimeout(resolve, MIN_REQUEST_INTERVAL - timeSinceLastRequest));
    }
    lastRequestTime = Date.now();
    
    const sym = symbol.toUpperCase();
    const url = `${ALPHA_VANTAGE_BASE_URL}?function=GLOBAL_QUOTE&symbol=${sym}&apikey=${ALPHA_VANTAGE_API_KEY}`;
    
    const response = await axios.get(url);
    
    if (response.data && response.data['Global Quote'] && response.data['Global Quote']['05. price']) {
      const quote = response.data['Global Quote'];
      return {
        symbol: sym,
        price: parseFloat(quote['05. price']),
        change: parseFloat(quote['09. change'] || 0),
        changePercent: parseFloat(quote['10. change percent']?.replace('%', '') || 0)
      };
    }
    
    // Check for API limit message
    if (response.data.Note || response.data['Error Message']) {
      console.error(`Alpha Vantage API limit or error for ${sym}:`, response.data.Note || response.data['Error Message']);
      return null;
    }
    
    return null;
  } catch (err) {
    console.error(`Error fetching price for ${symbol}:`, err.message);
    return null;
  }
}

// Fetch prices for multiple symbols (batch) - Alpha Vantage doesn't support batch, so we do sequential
async function fetchPrices(symbols) {
  const results = {};
  const symbolsArray = Array.isArray(symbols) ? symbols : [symbols];
  
  // Fetch quotes sequentially to respect rate limits
  for (const symbol of symbolsArray) {
    // Rate limiting: wait between requests
    const now = Date.now();
    const timeSinceLastRequest = now - lastRequestTime;
    if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
      await new Promise(resolve => setTimeout(resolve, MIN_REQUEST_INTERVAL - timeSinceLastRequest));
    }
    lastRequestTime = Date.now();
    
    try {
      const priceData = await fetchPrice(symbol);
      if (priceData) {
        results[priceData.symbol] = priceData;
      }
    } catch (err) {
      console.error(`Error fetching ${symbol}:`, err.message);
    }
    
    // Small delay between symbols
    if (symbolsArray.indexOf(symbol) < symbolsArray.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  
  return results;
}

// Update prices in database cache
async function updatePriceCache(symbol, priceData) {
  try {
    await pool.query(
      `INSERT INTO stock_prices (symbol, price, last_updated)
       VALUES ($1, $2, CURRENT_TIMESTAMP)
       ON CONFLICT (symbol) 
       DO UPDATE SET price = $2, last_updated = CURRENT_TIMESTAMP`,
      [symbol, priceData.price]
    );
  } catch (err) {
    console.error(`Error updating price cache for ${symbol}:`, err.message);
  }
}

// Get price from cache
async function getCachedPrice(symbol) {
  try {
    const result = await pool.query(
      'SELECT price, last_updated FROM stock_prices WHERE symbol = $1',
      [symbol.toUpperCase()]
    );
    if (result.rows.length > 0) {
      return {
        price: parseFloat(result.rows[0].price),
        lastUpdated: result.rows[0].last_updated
      };
    }
    return null;
  } catch (err) {
    console.error(`Error getting cached price for ${symbol}:`, err.message);
    return null;
  }
}

// Get or fetch price (checks cache first, then fetches if needed)
async function getPrice(symbol, useCache = true) {
  const sym = symbol.toUpperCase();
  
  if (useCache) {
    const cached = await getCachedPrice(sym);
    if (cached) {
      const cacheAge = Date.now() - new Date(cached.lastUpdated).getTime();
      // Use cache if less than 60 seconds old (since Alpha Vantage has rate limits)
      if (cacheAge < 60000) {
        return cached.price;
      }
    }
  }
  
  // Fetch fresh price
  const priceData = await fetchPrice(sym);
  if (priceData) {
    await updatePriceCache(sym, priceData);
    return priceData.price;
  }
  
  // Fallback to cache if fetch fails
  const cached = await getCachedPrice(sym);
  return cached ? cached.price : null;
}

// Search for stocks - Alpha Vantage doesn't have search, so we do symbol validation
async function searchStocks(query) {
  try {
    console.log(`Searching for: ${query}`);
    
    const upperQuery = query.toUpperCase().trim();
    
    // If it looks like a symbol (all caps, short), try direct quote
    if (upperQuery.length <= 5 && /^[A-Z]+$/.test(upperQuery)) {
      try {
        // Rate limiting
        const now = Date.now();
        const timeSinceLastRequest = now - lastRequestTime;
        if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
          await new Promise(resolve => setTimeout(resolve, MIN_REQUEST_INTERVAL - timeSinceLastRequest));
        }
        lastRequestTime = Date.now();
        
        const url = `${ALPHA_VANTAGE_BASE_URL}?function=GLOBAL_QUOTE&symbol=${upperQuery}&apikey=${ALPHA_VANTAGE_API_KEY}`;
        const response = await axios.get(url);
        
        if (response.data && response.data['Global Quote'] && response.data['Global Quote']['05. price']) {
          const quote = response.data['Global Quote'];
          console.log(`Found direct match: ${upperQuery}`);
          return [{
            symbol: upperQuery,
            name: quote['01. symbol'] || upperQuery,
            exchange: quote['04. exchange'] || 'N/A'
          }];
        }
      } catch (directErr) {
        console.log(`Direct lookup failed for ${upperQuery}`);
      }
    }
    
    // For non-symbol searches, return the query as a potential symbol
    // (Alpha Vantage doesn't have name search, so users need to search by symbol)
    if (upperQuery.length <= 5) {
      return [{
        symbol: upperQuery,
        name: upperQuery,
        exchange: 'N/A'
      }];
    }
    
    console.log('No results found - Alpha Vantage requires symbol search');
    return [];
  } catch (err) {
    console.error('Error searching stocks:', err);
    return [];
  }
}

// Update active symbols from database (stocks users are holding)
async function refreshActiveSymbols() {
  try {
    const result = await pool.query(
      'SELECT DISTINCT symbol FROM holdings WHERE quantity > 0'
    );
    activeSymbols = new Set(result.rows.map(row => row.symbol));
  } catch (err) {
    console.error('Error refreshing active symbols:', err.message);
  }
}

module.exports = {
  fetchPrice,
  fetchPrices,
  getPrice,
  getCachedPrice,
  updatePriceCache,
  searchStocks,
  addActiveSymbol,
  removeActiveSymbol,
  getActiveSymbols,
  refreshActiveSymbols
};
