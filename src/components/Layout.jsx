import MobileNav from './MobileNav';
import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase, config } from '../services/supabase';
import NotificationCenter from './NotificationCenter';

export default function Layout({ children, userName, backTo, backLabel }) {
  const navigate = useNavigate();
  const [dark, setDark] = useState(() => localStorage.getItem('academy-dark') === 'true');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    localStorage.setItem('academy-dark', dark);
  }, [dark]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <>
      <header className="app-header">
        <div className="app-logo" onClick={() => navigate('/')}>
          <span className="app-logo-mark">S</span>
          <span className="app-logo-divider" />
          <span className="app-logo-text">
            <span className="app-logo-name">Solanki</span>
            <span className="app-logo-sub">Academy</span>
          </span>
        </div>
        <div className="app-user">
          <NotificationCenter />
          <button onClick={() => setDark(!dark)} title={dark ? 'Light mode' : 'Dark mode'}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem', padding: '4px 8px', marginRight: 8 }}>
            {dark ? '☀️' : '🌙'}
          </button>
          <span className="app-user-name">{userName}</span>
          <button className="app-signout" onClick={handleSignOut}>
            Sign Out
          </button>
        </div>
      </header>

      {backTo && (
        <div style={{ marginTop: 72, borderBottom: '1px solid var(--border)' }}>
          <div style={{ maxWidth: 920, margin: '0 auto', padding: '0 32px' }}>
            <button
              className="app-tab"
              onClick={() => navigate(backTo)}
              style={{ paddingLeft: 0 }}
            >
              ← {backLabel || 'Back'}
            </button>
          </div>
        </div>
      )}

      <main className="app-main" style={backTo ? { marginTop: 0 } : undefined}>
        {children}
      </main>
    </>
  );
}
