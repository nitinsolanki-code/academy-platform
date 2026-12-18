// Circular progress ring for dashboard stats
export default function ProgressRing({ value, max, size = 80, label, sublabel }) {
  const pct = max > 0 ? Math.min(value / max, 1) : 0;
  const r = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct);

  return (
    <div style={{ textAlign: 'center' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke="var(--accent)" strokeWidth={4} />
        <circle cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke="var(--text)" strokeWidth={4}
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.8s ease' }} />
      </svg>
      <div style={{ marginTop: -size / 2 - 12, position: 'relative' }}>
        <div style={{ fontFamily: 'var(--font-serif)', fontSize: size > 60 ? '1.2rem' : '0.9rem', fontWeight: 300 }}>
          {Math.round(pct * 100)}%
        </div>
      </div>
      {label && (
        <div style={{ marginTop: size / 2 - 8, fontSize: '0.72rem', fontWeight: 500, letterSpacing: 1, textTransform: 'uppercase', color: 'var(--text-mid)' }}>
          {label}
        </div>
      )}
      {sublabel && (
        <div style={{ fontSize: '0.68rem', fontWeight: 300, color: 'var(--text-light)', marginTop: 2 }}>
          {sublabel}
        </div>
      )}
    </div>
  );
}
