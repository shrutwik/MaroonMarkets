// frontend/src/pages/Portfolio.jsx
import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import api from '../utils/api';

const Portfolio = () => {
  const [portfolio, setPortfolio] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPortfolio();
    
    const socket = io('http://localhost:4000');
    
    socket.on('priceUpdate', (data) => {
      if (portfolio?.holdings) {
        setPortfolio((prev) => {
          if (!prev) return prev;
          const updatedHoldings = prev.holdings.map((holding) => {
            if (holding.symbol === data.symbol) {
              const newCurrentPrice = data.price;
              const newCurrentValue = newCurrentPrice * holding.quantity;
              const newUnrealizedPL = (newCurrentPrice - holding.avgPrice) * holding.quantity;
              return {
                ...holding,
                currentPrice: newCurrentPrice,
                currentValue: newCurrentValue,
                unrealizedPL: newUnrealizedPL,
                unrealizedPLPercent: holding.avgPrice > 0 
                  ? ((newCurrentPrice - holding.avgPrice) / holding.avgPrice) * 100 
                  : 0
              };
            }
            return holding;
          });
          
          const newTotalStockValue = updatedHoldings.reduce(
            (sum, h) => sum + (h.currentValue || 0), 
            0
          );
          const newTotalPortfolioValue = prev.cash + newTotalStockValue;
          const newTotalPL = newTotalPortfolioValue - prev.initialCash;
          const newTotalPLPercent = (newTotalPL / prev.initialCash) * 100;
          
          return {
            ...prev,
            holdings: updatedHoldings,
            totalStockValue: newTotalStockValue,
            totalPortfolioValue: newTotalPortfolioValue,
            totalPL: newTotalPL,
            totalPLPercent: newTotalPLPercent
          };
        });
      }
    });

    if (portfolio?.holdings) {
      portfolio.holdings.forEach((holding) => {
        socket.emit('subscribe', holding.symbol);
      });
    }

    return () => {
      socket.disconnect();
    };
  }, [portfolio?.holdings?.length]);

  const fetchPortfolio = async () => {
    try {
      const response = await api.get('/portfolio');
      setPortfolio(response.data);
      setError('');
    } catch (err) {
      setError('Failed to load portfolio');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-gray-400">Loading...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-black">
        <div className="container mx-auto px-4 py-8">
          <div className="bg-red-500/10 border border-red-500/50 text-red-400 px-4 py-3 rounded-lg">
            {error}
          </div>
        </div>
      </div>
    );
  }

  const plColor = portfolio.totalPL >= 0 ? 'text-green-400' : 'text-red-400';

  return (
    <div className="min-h-screen bg-black">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-4xl font-bold mb-8 bg-gradient-to-r from-red-600 to-red-400 bg-clip-text text-transparent">Portfolio</h1>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-gradient-to-br from-gray-900 to-gray-800 border border-gray-800 p-6 rounded-xl shadow-xl">
            <h3 className="text-gray-400 text-sm mb-2 uppercase tracking-wide">Total Value</h3>
            <p className="text-3xl font-bold text-white">
              ${portfolio.totalPortfolioValue?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}
            </p>
          </div>

          <div className="bg-gradient-to-br from-gray-900 to-gray-800 border border-gray-800 p-6 rounded-xl shadow-xl">
            <h3 className="text-gray-400 text-sm mb-2 uppercase tracking-wide">Cash</h3>
            <p className="text-3xl font-bold text-white">
              ${portfolio.cash?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}
            </p>
          </div>

          <div className="bg-gradient-to-br from-gray-900 to-gray-800 border border-gray-800 p-6 rounded-xl shadow-xl">
            <h3 className="text-gray-400 text-sm mb-2 uppercase tracking-wide">Stock Value</h3>
            <p className="text-3xl font-bold text-white">
              ${portfolio.totalStockValue?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}
            </p>
          </div>

          <div className="bg-gradient-to-br from-gray-900 to-gray-800 border border-gray-800 p-6 rounded-xl shadow-xl">
            <h3 className="text-gray-400 text-sm mb-2 uppercase tracking-wide">Total P&L</h3>
            <p className={`text-3xl font-bold ${plColor}`}>
              ${portfolio.totalPL?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}
              <br />
              <span className="text-lg">
                ({portfolio.totalPLPercent?.toFixed(2) || '0.00'}%)
              </span>
            </p>
          </div>
        </div>

        <div className="bg-gray-900/50 border border-gray-800 p-6 rounded-xl shadow-xl backdrop-blur-sm">
          <h2 className="text-xl font-semibold mb-6 text-gray-300">Holdings</h2>
          {portfolio.holdings && portfolio.holdings.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className="border-b border-gray-800">
                    <th className="text-left py-3 text-gray-400 font-medium">Symbol</th>
                    <th className="text-right py-3 text-gray-400 font-medium">Quantity</th>
                    <th className="text-right py-3 text-gray-400 font-medium">Avg Price</th>
                    <th className="text-right py-3 text-gray-400 font-medium">Current Price</th>
                    <th className="text-right py-3 text-gray-400 font-medium">Value</th>
                    <th className="text-right py-3 text-gray-400 font-medium">Unrealized P&L</th>
                    <th className="text-right py-3 text-gray-400 font-medium">P&L %</th>
                  </tr>
                </thead>
                <tbody>
                  {portfolio.holdings.map((holding) => {
                    const plColor = holding.unrealizedPL >= 0 ? 'text-green-400' : 'text-red-400';
                    return (
                      <tr key={holding.symbol} className="border-b border-gray-800 hover:bg-gray-800/50 transition-colors">
                        <td className="py-4 font-semibold text-white">{holding.symbol}</td>
                        <td className="text-right py-4 text-gray-300">{holding.quantity}</td>
                        <td className="text-right py-4 text-gray-300">
                          ${holding.avgPrice?.toFixed(2)}
                        </td>
                        <td className="text-right py-4 text-white font-medium">
                          ${holding.currentPrice?.toFixed(2) || 'N/A'}
                        </td>
                        <td className="text-right py-4 text-white font-medium">
                          ${holding.currentValue?.toFixed(2) || '0.00'}
                        </td>
                        <td className={`text-right py-4 font-semibold ${plColor}`}>
                          ${holding.unrealizedPL?.toFixed(2) || '0.00'}
                        </td>
                        <td className={`text-right py-4 font-semibold ${plColor}`}>
                          {holding.unrealizedPLPercent?.toFixed(2) || '0.00'}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-gray-400 text-center py-8">No holdings yet. Start trading to build your portfolio!</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default Portfolio;
