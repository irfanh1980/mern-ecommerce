import { Link, useNavigate, useLocation } from 'react-router-dom';
import { PlusCircle, MessageCircle, User, Menu, X, ShoppingCart, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useEffect, useState } from 'react';

export default function Navbar() {
  const { user, logout, api } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (to) => location.pathname === to;

  const handleLogout = async () => {
    await logout();
    window.location.href = '/';
  };

  const fetchUnreadCount = async () => {
    if (!user || !token) return;
    try {
      const { data } = await api.get('/api/conversations/unread-count');
      setUnreadCount(data.unreadCount || 0);
    } catch (e) {
      setUnreadCount(0);
    }
  };

  useEffect(() => {
    if (user) {
      fetchUnreadCount();
      const interval = setInterval(fetchUnreadCount, 30000);
      return () => clearInterval(interval);
    }
  }, [user, api]);

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [mobileMenuOpen]);

  const activeClasses = 'text-blue-400';

  const navLinks = (
    <>
      {location.pathname !== '/login' && (
        <>
          {user?.role === 'Buyer' ? (
            <button onClick={() => { alert('Please change your account role to Seller or Both in your profile to post ads.'); navigate('/my-profile'); setMobileMenuOpen(false); }} className="flex items-center gap-1 hover:text-gray-300 hover:underline whitespace-nowrap">
              <PlusCircle size={18} /> New ad
            </button>
          ) : (
            <Link to="/my-profile/add-product" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-1 hover:text-gray-300 hover:underline whitespace-nowrap">
              <PlusCircle size={18} /> New ad
            </Link>
          )}
        {user && (
          <Link to="/messaging" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-1 hover:text-gray-300 hover:underline whitespace-nowrap">
            <MessageCircle size={18} /> Messages {unreadCount > 0 && <span className="bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5">{unreadCount}</span>}
          </Link>
        )}
        {user && (
              <Link to="/cart" onClick={() => setMobileMenuOpen(false)} className={`hover:text-gray-300 hover:underline flex items-center gap-1 whitespace-nowrap ${isActive('/cart') ? activeClasses : ''}`} aria-current={isActive('/cart') ? 'page' : undefined}>
                <ShoppingCart size={18} /> Cart
              </Link>
            )}
        </>
      )}
          {user?.role?.toLowerCase() === 'admin' && (
            <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className={`hover:text-gray-300 hover:underline flex items-center gap-1 whitespace-nowrap ${isActive('/admin') ? activeClasses : ''}`} aria-current={isActive('/admin') ? 'page' : undefined}>
              <ShieldCheck size={18} /> Control Center
            </Link>
          )}
          {user && (
            <>
              <Link to="/my-profile" onClick={() => setMobileMenuOpen(false)} className={`hover:text-gray-300 hover:underline flex items-center gap-1 whitespace-nowrap ${isActive('/my-profile') ? activeClasses : ''}`} aria-current={isActive('/my-profile') ? 'page' : undefined}>
                <User size={18} /> My profile
              </Link>
              <button
                onClick={handleLogout}
                className="rounded bg-red-600 px-3 py-1 text-sm hover:bg-red-700 w-full text-left"
              >
                Logout
              </button>
            </>
          )}
      {!user && (
        <>
          {location.pathname !== '/' && location.pathname !== '/login' && (
            <>
              <Link to="/login" onClick={() => setMobileMenuOpen(false)} className={`hover:text-gray-300 hover:underline whitespace-nowrap ${isActive('/login') ? activeClasses : ''}`} aria-current={isActive('/login') ? 'page' : undefined}>Login</Link>
              <Link to="/register" onClick={() => setMobileMenuOpen(false)} className={`rounded bg-blue-600 px-3 py-1 text-sm hover:bg-blue-700 whitespace-nowrap ${isActive('/register') ? activeClasses : ''}`} aria-current={isActive('/register') ? 'page' : undefined}>
                Register
              </Link>
            </>
          )}
        </>
      )}
    </>
  );

  return (
    <nav className="bg-gray-900 text-white fixed top-0 left-0 right-0 z-50">
      <div className="mx-auto max-w-7xl px-4 py-4 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <img src="/logo.jpg" alt="Logo" className="h-8 w-auto" />
          <span className="text-xl font-bold whitespace-nowrap">E-Market</span>
        </Link>
        
        {/* Desktop navigation */}
        <div className="hidden md:flex items-center gap-4">
          {navLinks}
        </div>

        {/* Mobile menu button */}
        <button
          className="md:hidden p-2 rounded-lg hover:bg-gray-800"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="md:hidden bg-gray-900 border-t border-gray-800 px-4 py-4 space-y-3 relative z-50">
            {navLinks}
          </div>
        </>
      )}
    </nav>
  );
}
