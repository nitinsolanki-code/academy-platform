import { useState, useEffect, useRef } from 'react';

export default function StudyTimer() {
  const [minutes, setMinutes] = useState(25);
  const [seconds, setSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [mode, setMode] = useState('focus'); // focus | break
  const [sessions, setSessions] = useState(0);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setSeconds(prev => {
          if (prev === 0) {
            if (minutes === 0) {
              clearInterval(intervalRef.current);
              setIsRunning(false);
              if (mode === 'focus') {
                setSessions(s => s + 1);
                setMode('break');
                setMinutes(5);
                setSeconds(0);
              } else {
                setMode('focus');
                setMinutes(25);
                setSeconds(0);
              }
              // Browser notification
              if (Notification.permission === 'granted') {
                new Notification(mode === 'focus' ? 'Focus session complete! Take a break.' : 'Break over! Time to focus.');
              }
              return 0;
            }
            setMinutes(m => m - 1);
            return 59;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(intervalRef.current);
  }, [isRunning, minutes, mode]);

  const toggle = () => {
    if (!isRunning && Notification.permission === 'default') {
      Notification.requestPermission();
    }
    setIsRunning(!isRunning);
  };

  const reset = () => {
    clearInterval(intervalRef.current);
    setIsRunning(false);
    setMinutes(mode === 'focus' ? 25 : 5);
    setSeconds(0);
  };

  const pct = mode === 'focus'
    ? 1 - (minutes * 60 + seconds) / (25 * 60)
    : 1 - (minutes * 60 + seconds) / (5 * 60);

  return (
    <div className="card" style={{ textAlign: 'center', padding: '20px 24px' }}>
      <div className="eyebrow" style={{ marginBottom: 12 }}>
        {mode === 'focus' ? 'Focus time' : 'Break time'}
      </div>

      {/* Timer display */}
      <div style={{
        fontFamily: 'var(--font-serif)', fontSize: '2.4rem', fontWeight: 300,
        letterSpacing: 2, marginBottom: 8,
      }}>
        {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
      </div>

      {/* Progress bar */}
      <div style={{ background: 'var(--accent)', height: 3, marginBottom: 16, borderRadius: 2 }}>
        <div style={{
          width: (pct * 100) + '%', height: '100%',
          background: mode === 'focus' ? 'var(--text)' : 'var(--success)',
          transition: 'width 1s linear', borderRadius: 2,
        }} />
      </div>

      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 8 }}>
        <button className={isRunning ? 'btn-secondary' : 'btn-primary'}
          onClick={toggle} style={{ padding: '8px 24px', fontSize: '0.68rem' }}>
          {isRunning ? 'Pause' : 'Start'}
        </button>
        <button className="btn-secondary" onClick={reset}
          style={{ padding: '8px 16px', fontSize: '0.68rem' }}>
          Reset
        </button>
      </div>

      {sessions > 0 && (
        <div style={{ fontSize: '0.72rem', color: 'var(--text-mid)', fontWeight: 300 }}>
          {sessions} focus session{sessions !== 1 ? 's' : ''} completed today
        </div>
      )}
    </div>
  );
}
