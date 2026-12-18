import { useState, useEffect } from 'react';
import { supabase } from '../services/supabase';

export default function ConnectionStatus() {
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div style={{
      position: 'fixed', bottom: 72, left: 0, right: 0,
      background: 'var(--error)', color: '#fff',
      padding: '8px 16px', textAlign: 'center',
      fontSize: '0.78rem', fontWeight: 500, zIndex: 999,
    }}>
      You are offline. Changes will not be saved.
    </div>
  );
}
