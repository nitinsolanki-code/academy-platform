// Reusable empty state component
export default function EmptyState({ icon, title, message, action, actionLabel }) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
      {icon && <div style={{ fontSize: '2.4rem', marginBottom: 12, opacity: 0.5 }}>{icon}</div>}
      <h3 style={{
        fontFamily: 'var(--font-serif)', fontSize: '1.2rem', fontWeight: 300,
        marginBottom: 8
      }}>
        {title}
      </h3>
      {message && (
        <p style={{
          fontSize: '0.85rem', fontWeight: 300, color: 'var(--text-mid)',
          lineHeight: 1.7, maxWidth: 360, margin: '0 auto',
          marginBottom: action ? 20 : 0,
        }}>
          {message}
        </p>
      )}
      {action && actionLabel && (
        <button className="btn-primary" onClick={action}
          style={{ padding: '10px 28px' }}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
