import { useState } from 'react';
import { supabase, config } from '../services/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
    }
    setLoading(false);
  };

  const handleOAuth = async (provider) => {
    setError('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) {
      setError(error.message);
    }
  };

  return (
    <div className="gate-screen">
      <div className="gate-container">
        <div className="gate-mark">S</div>
        <h1 className="gate-title">{config.name}</h1>
        <p className="gate-subtitle">{config.tagline}</p>

        <form className="gate-form" onSubmit={handleLogin} style={{ maxWidth: 360, margin: '0 auto' }}>
          <input
            className="gate-input"
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            className="gate-input"
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && <div className="gate-error">{error}</div>}
          <button
            className="gate-submit"
            type="submit"
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={{
          display: 'flex', flexDirection: 'column', gap: 10,
          maxWidth: 360, margin: '24px auto 0', 
        }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 16,
            margin: '8px 0',
          }}>
            <div style={{ flex: 1, height: 1, background: 'var(--accent)' }} />
            <span style={{ fontSize: '0.7rem', color: 'var(--text-mid)', letterSpacing: 2, textTransform: 'uppercase' }}>or</span>
            <div style={{ flex: 1, height: 1, background: 'var(--accent)' }} />
          </div>

          <button
            onClick={() => handleOAuth('google')}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
              padding: '12px 24px',
              background: 'var(--white)',
              border: '1px solid var(--accent)',
              borderRadius: 'var(--radius)',
              cursor: 'pointer',
              fontSize: '0.85rem',
              fontFamily: 'var(--font-body)',
              color: 'var(--text)',
              letterSpacing: '0.5px',
              transition: 'background 0.2s',
            }}
            onMouseOver={(e) => e.target.style.background = 'var(--bg-card)'}
            onMouseOut={(e) => e.target.style.background = 'var(--white)'}
          >
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Continue with Google
          </button>

          <button
            onClick={() => handleOAuth('apple')}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
              padding: '12px 24px',
              background: 'var(--text)',
              border: '1px solid var(--text)',
              borderRadius: 'var(--radius)',
              cursor: 'pointer',
              fontSize: '0.85rem',
              fontFamily: 'var(--font-body)',
              color: 'var(--white)',
              letterSpacing: '0.5px',
              transition: 'opacity 0.2s',
            }}
            onMouseOver={(e) => e.target.style.opacity = '0.9'}
            onMouseOut={(e) => e.target.style.opacity = '1'}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
              <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
            </svg>
            Continue with Apple
          </button>
        </div>

        <p style={{
          marginTop: 48,
          fontSize: '0.68rem',
          fontWeight: 300,
          color: 'var(--text-mid)',
          letterSpacing: '0.5px'
        }}>
          A private learning and development platform
          <br />
          <span style={{ letterSpacing: 3, textTransform: 'uppercase', fontSize: '0.6rem', marginTop: 8, display: 'inline-block' }}>
            Est. 2026
          </span>
        </p>
      </div>
    </div>
  );
}
