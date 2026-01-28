// backend/utils/marketHours.js
// 24/7 Trading - Always open for overnight/extended hours trading

function isMarketOpen() {
  // Always return true for 24/7 trading
  return true;
}

function getMarketStatus() {
  const now = new Date();
  const etTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' }));
  
  return {
    isOpen: true,
    currentTime: etTime.toISOString(),
    message: 'Market is open 24/7 (Extended Hours Trading)'
  };
}

module.exports = {
  isMarketOpen,
  getMarketStatus
};
