// frontend/src/components/Navbar.jsx
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!user) return null;

  return (
    <nav className="bg-black border-b border-gray-800 backdrop-blur-sm sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-8">
            <Link to="/dashboard" className="text-xl font-bold bg-gradient-to-r from-red-600 to-red-400 bg-clip-text text-transparent">
              MaroonMarkets
            </Link>
            <div className="flex items-center space-x-6">
              <Link to="/dashboard" className="text-gray-400 hover:text-white transition-colors font-medium">
                Dashboard
              </Link>
              <Link to="/trade" className="text-gray-400 hover:text-white transition-colors font-medium">
                Trade
              </Link>
              <Link to="/portfolio" className="text-gray-400 hover:text-white transition-colors font-medium">
                Portfolio
              </Link>
              <Link to="/leaderboard" className="text-gray-400 hover:text-white transition-colors font-medium">
                Leaderboard
              </Link>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="px-4 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-600/50 rounded-lg transition-all font-medium"
          >
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
