// backend/services/priceUpdater.js
const cron = require('node-cron');
const marketData = require('./marketData');

let io = null; // Socket.io instance (set from index.js)

function setSocketIO(socketIO) {
  io = socketIO;
}

// Update prices for all active symbols (24/7)
async function updateActivePrices() {
  try {
    // Refresh active symbols from database
    await marketData.refreshActiveSymbols();
    const activeSymbols = marketData.getActiveSymbols();
    
    if (activeSymbols.length === 0) {
      return;
    }
    
    console.log(`Updating prices for ${activeSymbols.length} symbols...`);
    
    // Process one stock at a time to respect Alpha Vantage rate limits (5 calls/min)
    // This function is called every 13 seconds, so we process one stock per call
    if (activeSymbols.length > 0) {
      // Use a simple round-robin approach - process one stock per cycle
      // Store current index in module scope
      if (!global.priceUpdateIndex) {
        global.priceUpdateIndex = 0;
      }
      
      const currentIndex = global.priceUpdateIndex % activeSymbols.length;
      const symbolToUpdate = activeSymbols[currentIndex];
      global.priceUpdateIndex++;
      
      console.log(`Updating price for ${symbolToUpdate}...`);
      
      const prices = await marketData.fetchPrices([symbolToUpdate]);
      
      // Update cache and emit to clients
      for (const [symbol, priceData] of Object.entries(prices)) {
        await marketData.updatePriceCache(symbol, priceData);
        
        // Emit price update to all connected clients
        if (io) {
          io.emit('priceUpdate', {
            symbol,
            price: priceData.price,
            change: priceData.change,
            changePercent: priceData.changePercent
          });
        }
        console.log(`Updated ${symbol}: $${priceData.price.toFixed(2)}`);
      }
    }
    
    console.log('Price update complete');
  } catch (err) {
    console.error('Error updating prices:', err.message);
  }
}

// Start price updater (runs continuously, processing one stock every 13 seconds)
function startPriceUpdater() {
  // Process prices continuously with proper rate limiting
  // Alpha Vantage: 5 calls/min = 1 call per 12 seconds, so 13s is safe
  const processNextStock = async () => {
    await updateActivePrices();
    // Schedule next update after delay
    setTimeout(processNextStock, 13000); // 13 seconds between cycles
  };
  
  // Start processing immediately
  processNextStock();
  
  console.log('Price updater started (updates every 13 seconds per stock, 24/7) - Alpha Vantage API');
  console.log('Note: With multiple stocks, each stock updates sequentially (13s apart)');
}

module.exports = {
  startPriceUpdater,
  setSocketIO,
  updateActivePrices
};
