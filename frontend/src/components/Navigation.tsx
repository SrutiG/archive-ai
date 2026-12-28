import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useUser } from '../contexts/UserContext';
import './Navigation.css';

function useEscapeToClose(isOpen: boolean, close: () => void) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, close]);
}

const Navigation: React.FC = () => {
  const location = useLocation();
  const { currentUser, signOut } = useUser();
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  useEscapeToClose(showMobileMenu, () => setShowMobileMenu(false));

  const handleMobileMenuToggle = () => {
    setShowMobileMenu(!showMobileMenu);
  };

  const handleLinkClick = () => {
    setShowMobileMenu(false);
  };

  return (
    <>
      <nav className="Navigation">
        <div className="nav-brand">
          <h1>ARCHIVE</h1>
        </div>
        <button 
          className="mobile-menu-toggle"
          onClick={handleMobileMenuToggle}
          aria-label="Menu"
          aria-expanded={showMobileMenu}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
        <div className={`nav-links ${showMobileMenu ? 'mobile-open' : ''}`}>
          <Link 
            to="/profile" 
            className={location.pathname === '/profile' ? 'active' : ''}
            onClick={handleLinkClick}
          >
            Profile
          </Link>
          <Link 
            to="/wardrobe" 
            className={location.pathname === '/wardrobe' || location.pathname === '/' ? 'active' : ''}
            onClick={handleLinkClick}
          >
            Wardrobe
          </Link>
          <Link 
            to="/outfits" 
            className={location.pathname === '/outfits' ? 'active' : ''}
            onClick={handleLinkClick}
          >
            Outfits
          </Link>
          <Link 
            to="/explore" 
            className={location.pathname === '/explore' ? 'active' : ''}
            onClick={handleLinkClick}
          >
            Explore
          </Link>
          <div className="nav-user-mobile">
            <div className="nav-user-info-mobile">
              <span className="nav-user-name-mobile">{currentUser?.name}</span>
              <button className="nav-user-toggle-mobile" onClick={signOut}>
                Sign out
              </button>
            </div>
          </div>
        </div>
        <div className="nav-user">
          <div className="nav-user-info">
            <span className="nav-user-name">{currentUser?.name}</span>
            <button className="nav-user-toggle" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </nav>
      {showMobileMenu && (
        <div className="mobile-menu-overlay" onClick={handleMobileMenuToggle}></div>
      )}
    </>
  );
};

export default Navigation;

