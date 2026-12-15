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
          <div className="gate-error">{error}</div>
          <button
            className="gate-submit"
            type="submit"
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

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
