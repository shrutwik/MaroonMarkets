// frontend/src/pages/Dashboard.jsx
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';

const Dashboard = () => {
  const [portfolio, setPortfolio] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPortfolio();
  }, []);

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

  const plColor = portfolio.totalPL >= 0 ? 'text-green-600' : 'text-red-600';

  return (
    <div className="min-h-screen bg-black">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-4xl font-bold mb-8 bg-gradient-to-r from-red-600 to-red-400 bg-clip-text text-transparent">Dashboard</h1>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-gradient-to-br from-gray-900 to-gray-800 border border-gray-800 p-6 rounded-xl shadow-xl">
            <h3 className="text-gray-400 text-sm mb-2 uppercase tracking-wide">Total Portfolio Value</h3>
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
            <h3 className="text-gray-400 text-sm mb-2 uppercase tracking-wide">Total P&L</h3>
            <p className={`text-3xl font-bold ${portfolio.totalPL >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              ${portfolio.totalPL?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'} 
              <span className="text-lg ml-2">({portfolio.totalPLPercent?.toFixed(2) || '0.00'}%)</span>
            </p>
          </div>
        </div>

        <div className="bg-gray-900/50 border border-gray-800 p-6 rounded-xl shadow-xl mb-6 backdrop-blur-sm">
          <h2 className="text-xl font-semibold mb-4 text-gray-300">Quick Actions</h2>
          <div className="flex flex-wrap gap-4">
            <Link
              to="/trade"
              className="bg-gradient-to-r from-red-600 to-red-500 text-white px-6 py-3 rounded-lg hover:from-red-500 hover:to-red-400 transition-all font-semibold shadow-lg shadow-red-500/20"
            >
              Trade Stocks
            </Link>
            <Link
              to="/portfolio"
              className="bg-gray-800 text-white px-6 py-3 rounded-lg hover:bg-gray-700 transition-all font-semibold border border-gray-700"
            >
              View Portfolio
            </Link>
            <Link
              to="/leaderboard"
              className="bg-gray-800 text-white px-6 py-3 rounded-lg hover:bg-gray-700 transition-all font-semibold border border-gray-700"
            >
              Leaderboard
            </Link>
          </div>
        </div>

        {portfolio.holdings && portfolio.holdings.length > 0 && (
          <div className="bg-gray-900/50 border border-gray-800 p-6 rounded-xl shadow-xl backdrop-blur-sm">
            <h2 className="text-xl font-semibold mb-4 text-gray-300">Top Holdings</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className="border-b border-gray-800">
                    <th className="text-left py-3 text-gray-400 font-medium">Symbol</th>
                    <th className="text-right py-3 text-gray-400 font-medium">Quantity</th>
                    <th className="text-right py-3 text-gray-400 font-medium">Avg Price</th>
                    <th className="text-right py-3 text-gray-400 font-medium">Current Price</th>
                    <th className="text-right py-3 text-gray-400 font-medium">Value</th>
                    <th className="text-right py-3 text-gray-400 font-medium">P&L</th>
                  </tr>
                </thead>
                <tbody>
                  {portfolio.holdings.slice(0, 5).map((holding) => (
                    <tr key={holding.symbol} className="border-b border-gray-800 hover:bg-gray-800/50 transition-colors">
                      <td className="py-3 font-semibold text-white">{holding.symbol}</td>
                      <td className="text-right py-3 text-gray-300">{holding.quantity}</td>
                      <td className="text-right py-3 text-gray-300">
                        ${holding.avgPrice?.toFixed(2)}
                      </td>
                      <td className="text-right py-3 text-white font-medium">
                        ${holding.currentPrice?.toFixed(2) || 'N/A'}
                      </td>
                      <td className="text-right py-3 text-white font-medium">
                        ${holding.currentValue?.toFixed(2) || '0.00'}
                      </td>
                      <td className={`text-right py-3 font-semibold ${holding.unrealizedPL >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        ${holding.unrealizedPL?.toFixed(2) || '0.00'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
