import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Academy error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '2rem', fontFamily: "'Inter', system-ui, sans-serif"
        }}>
          <div style={{ maxWidth: 440, textAlign: 'center' }}>
            <div style={{
              width: 72, height: 72, borderRadius: '50%', background: '#E2DBD6',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 24px', fontSize: '1.6rem'
            }}>!</div>
            <h1 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: '1.8rem', fontWeight: 300, marginBottom: 12 }}>
              Something went wrong
            </h1>
            <p style={{ fontSize: '0.88rem', color: '#786E64', fontWeight: 300, lineHeight: 1.6, marginBottom: 24 }}>
              Don't worry — your work is saved. Try refreshing the page.
            </p>
            <button onClick={() => window.location.reload()}
              style={{
                padding: '14px 48px', fontFamily: "'Inter', sans-serif", fontSize: '0.75rem',
                fontWeight: 500, letterSpacing: '2.5px', textTransform: 'uppercase',
                color: '#1A1C1E', background: 'transparent', border: '1px solid #1A1C1E',
                cursor: 'pointer'
              }}>
              Refresh page
            </button>
            {this.state.error?.message && (
              <details style={{ marginTop: 24, textAlign: 'left' }}>
                <summary style={{ fontSize: '0.75rem', color: '#A09890', cursor: 'pointer' }}>Technical details</summary>
                <pre style={{ fontSize: '0.72rem', color: '#8B3A3A', marginTop: 8, padding: 12, background: '#fef2f2', overflowX: 'auto', whiteSpace: 'pre-wrap' }}>
                  {this.state.error.message}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
