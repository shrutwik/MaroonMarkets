// frontend/src/pages/Trade.jsx
import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import api from '../utils/api';

const Trade = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedStock, setSelectedStock] = useState(null);
  const [currentPrice, setCurrentPrice] = useState(null);
  const [quantity, setQuantity] = useState('');
  const [tradeType, setTradeType] = useState('BUY');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [marketStatus, setMarketStatus] = useState(null);

  useEffect(() => {
    fetchMarketStatus();
    const interval = setInterval(fetchMarketStatus, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!selectedStock) return;

    const socket = io('http://localhost:4000');
    
    socket.on('priceUpdate', (data) => {
      if (data.symbol === selectedStock.symbol) {
        setCurrentPrice(data.price);
      }
    });

    socket.emit('subscribe', selectedStock.symbol);
    fetchPrice(selectedStock.symbol);

    return () => {
      socket.emit('unsubscribe', selectedStock.symbol);
      socket.disconnect();
    };
  }, [selectedStock]);

  const fetchMarketStatus = async () => {
    try {
      const response = await api.get('/market/status');
      setMarketStatus(response.data);
    } catch (err) {
      console.error('Failed to fetch market status:', err);
    }
  };

  const fetchPrice = async (symbol) => {
    try {
      const response = await api.get(`/stocks/price/${symbol}`);
      setCurrentPrice(response.data.price);
    } catch (err) {
      console.error('Failed to fetch price:', err);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      setMessage('Please enter a stock symbol or name');
      return;
    }

    setLoading(true);
    setMessage('');
    setSearchResults([]);

    try {
      console.log('Searching for:', searchQuery);
      const response = await api.get(`/stocks/search?q=${encodeURIComponent(searchQuery)}`);
      console.log('Search results:', response.data);
      
      if (response.data && response.data.length > 0) {
        setSearchResults(response.data);
        setMessage('');
      } else {
        setMessage('No stocks found. Try searching by symbol (e.g., AAPL, TSLA, MSFT)');
        setSearchResults([]);
      }
    } catch (err) {
      console.error('Search error:', err);
      setMessage(err.response?.data?.message || 'Failed to search stocks. Please try again.');
      setSearchResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleStockSelect = (stock) => {
    setSelectedStock(stock);
    setSearchResults([]);
    setSearchQuery(stock.symbol);
  };

  const handleTrade = async () => {
    if (!selectedStock) {
      setMessage('Please select a stock first');
      return;
    }

    const qty = parseInt(quantity);
    if (!quantity || qty <= 0 || isNaN(qty)) {
      setMessage('Please enter a valid quantity (must be a positive number)');
      return;
    }

    if (!currentPrice || currentPrice <= 0) {
      setMessage('Unable to fetch current price. Please try again in a moment.');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      console.log(`Placing ${tradeType} order:`, {
        symbol: selectedStock.symbol,
        quantity: qty
      });
      
      const endpoint = tradeType === 'BUY' ? '/trades/buy' : '/trades/sell';
      const response = await api.post(endpoint, {
        symbol: selectedStock.symbol,
        quantity: qty,
      });

      console.log('Trade response:', response.data);
      setMessage(`${tradeType} successful! ${response.data.message || 'Order placed'}`);
      setQuantity('');
      
      // Refresh price after trade
      setTimeout(() => {
        fetchPrice(selectedStock.symbol);
      }, 1000);
    } catch (err) {
      console.error('Trade error:', err);
      const errorMsg = err.response?.data?.message || err.message || 'Trade failed. Please try again.';
      setMessage(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-4xl font-bold mb-8 bg-gradient-to-r from-red-600 to-red-400 bg-clip-text text-transparent">Trade Stocks</h1>

        {marketStatus && (
          <div className="mb-6 p-4 rounded-xl border bg-green-500/10 border-green-500/50 text-green-400">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
              {marketStatus.message || 'Market is open 24/7 (Extended Hours Trading)'}
            </div>
          </div>
        )}

        <div className="bg-gray-900/50 border border-gray-800 p-6 rounded-xl shadow-xl mb-6 backdrop-blur-sm">
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-400 mb-2">
              Search Stocks
            </label>
            <div className="flex space-x-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="Enter stock symbol or name (e.g., AAPL, Apple)"
                className="flex-1 px-4 py-3 bg-black/50 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent text-white placeholder-gray-500"
              />
              <button
                onClick={handleSearch}
                disabled={loading}
                className="px-6 py-3 bg-gradient-to-r from-red-600 to-red-500 text-white rounded-lg hover:from-red-500 hover:to-red-400 transition-all font-semibold shadow-lg shadow-red-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Searching...' : 'Search'}
              </button>
            </div>
          </div>

          {message && !message.includes('successful') && (
            <div className="mt-2 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/50 text-yellow-400 text-sm">
              {message}
            </div>
          )}

          {searchResults.length > 0 && (
            <div className="mt-4 border border-gray-800 rounded-lg max-h-48 overflow-y-auto bg-black/50">
              {searchResults.map((stock) => (
                <div
                  key={stock.symbol}
                  onClick={() => handleStockSelect(stock)}
                  className="p-3 hover:bg-gray-800/50 cursor-pointer border-b border-gray-800 transition-colors"
                >
                  <div className="font-semibold text-white">{stock.symbol}</div>
                  <div className="text-sm text-gray-400">{stock.name}</div>
                </div>
              ))}
            </div>
          )}

          {selectedStock && (
            <div className="mt-4 p-4 bg-gradient-to-br from-gray-800 to-gray-900 border border-gray-700 rounded-xl">
              <h3 className="font-semibold text-xl text-white">{selectedStock.symbol}</h3>
              <p className="text-sm text-gray-400">{selectedStock.name}</p>
              {currentPrice && (
                <p className="text-3xl font-bold mt-3 text-white">
                  ${currentPrice.toFixed(2)}
                </p>
              )}
            </div>
          )}
        </div>

        {selectedStock && (
          <div className="bg-gray-900/50 border border-gray-800 p-6 rounded-xl shadow-xl backdrop-blur-sm">
            <h2 className="text-xl font-semibold mb-6 text-gray-300">Place Order</h2>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-400 mb-3">
                Order Type
              </label>
              <div className="flex space-x-4">
                <button
                  onClick={() => setTradeType('BUY')}
                  className={`px-6 py-3 rounded-lg font-semibold transition-all ${
                    tradeType === 'BUY'
                      ? 'bg-gradient-to-r from-green-600 to-green-500 text-white shadow-lg shadow-green-500/20'
                      : 'bg-gray-800 text-gray-400 border border-gray-700 hover:border-gray-600'
                  }`}
                >
                  Buy
                </button>
                <button
                  onClick={() => setTradeType('SELL')}
                  className={`px-6 py-3 rounded-lg font-semibold transition-all ${
                    tradeType === 'SELL'
                      ? 'bg-gradient-to-r from-red-600 to-red-500 text-white shadow-lg shadow-red-500/20'
                      : 'bg-gray-800 text-gray-400 border border-gray-700 hover:border-gray-600'
                  }`}
                >
                  Sell
                </button>
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-400 mb-2">
                Quantity
              </label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                min="1"
                className="w-full px-4 py-3 bg-black/50 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent text-white"
              />
            </div>

            {quantity && currentPrice && (
              <div className="mb-6 p-4 bg-gray-800/50 border border-gray-700 rounded-lg">
                <p className="text-sm text-gray-400 mb-1">Estimated {tradeType === 'BUY' ? 'Cost' : 'Revenue'}</p>
                <p className="text-2xl font-bold text-white">
                  ${(parseFloat(quantity) * currentPrice).toFixed(2)}
                </p>
              </div>
            )}

            {message && (
              <div
                className={`mb-6 p-4 rounded-lg border ${
                  message.includes('successful')
                    ? 'bg-green-500/10 border-green-500/50 text-green-400'
                    : 'bg-red-500/10 border-red-500/50 text-red-400'
                }`}
              >
                {message}
              </div>
            )}

            <button
              onClick={handleTrade}
              disabled={loading || !quantity || !currentPrice}
              className={`w-full py-4 px-4 rounded-lg font-semibold text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg ${
                tradeType === 'BUY'
                  ? 'bg-gradient-to-r from-green-600 to-green-500 hover:from-green-500 hover:to-green-400 shadow-green-500/20'
                  : 'bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 shadow-red-500/20'
              }`}
            >
              {loading ? 'Processing...' : `${tradeType} ${selectedStock.symbol}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Trade;
