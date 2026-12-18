// Shimmer loading skeleton for content placeholders
const shimmerStyle = {
  background: 'linear-gradient(90deg, var(--accent) 25%, var(--border) 50%, var(--accent) 75%)',
  backgroundSize: '200% 100%',
  animation: 'shimmer 1.5s infinite',
  borderRadius: 4,
};

export function SkeletonLine({ width = '100%', height = 14, style = {} }) {
  return <div style={{ ...shimmerStyle, width, height, ...style }} />;
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="card" style={{ marginBottom: 8 }}>
      <SkeletonLine width="40%" height={16} style={{ marginBottom: 12 }} />
      {Array.from({ length: lines }).map((_, i) => (
        <SkeletonLine key={i} width={i === lines - 1 ? '60%' : '90%'} style={{ marginBottom: 8 }} />
      ))}
    </div>
  );
}

export function SkeletonDashboard() {
  return (
    <div>
      <SkeletonLine width="30%" height={24} style={{ marginBottom: 8 }} />
      <SkeletonLine width="50%" height={14} style={{ marginBottom: 24 }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, marginBottom: 24 }}>
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="card" style={{ padding: 16, textAlign: 'center' }}>
            <SkeletonLine width="40%" height={28} style={{ margin: '0 auto 8px' }} />
            <SkeletonLine width="60%" height={12} style={{ margin: '0 auto' }} />
          </div>
        ))}
      </div>
      <SkeletonCard lines={4} />
      <SkeletonCard lines={3} />
    </div>
  );
}

export function SkeletonList({ count = 4 }) {
  return (
    <div>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} lines={2} />
      ))}
    </div>
  );
}

export default function LoadingSkeleton({ type = 'list' }) {
  if (type === 'dashboard') return <SkeletonDashboard />;
  if (type === 'card') return <SkeletonCard />;
  return <SkeletonList />;
}
