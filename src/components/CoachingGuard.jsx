import { Navigate } from 'react-router-dom';
import { useUser } from '../hooks/useUser';

const COACHING_EMAILS = ['nitin@solanki.co', 'nitin.k.solanki@gmail.com'];

export default function CoachingGuard({ children }) {
  const { user, loading } = useUser();

  if (loading) {
    return (
      <div className="loading">
        <div className="loading-spinner" />
      </div>
    );
  }

  if (!user || !COACHING_EMAILS.includes(user.email)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
