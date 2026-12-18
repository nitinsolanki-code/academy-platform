import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { useUser } from '../hooks/useUser';

export default function NotFound() {
  const navigate = useNavigate();
  const { profile } = useUser();

  return (
    <Layout userName={profile?.display_name}>
      <div style={{ textAlign: 'center', padding: '60px 24px' }}>
        <div style={{ fontSize: '4rem', marginBottom: 16, opacity: 0.3 }}>404</div>
        <h1 style={{
          fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 300,
          marginBottom: 12
        }}>
          Page not found
        </h1>
        <p style={{
          fontSize: '0.88rem', fontWeight: 300, color: 'var(--text-mid)',
          lineHeight: 1.7, marginBottom: 32, maxWidth: 400, margin: '0 auto 32px'
        }}>
          The page you are looking for does not exist or may have been moved.
        </p>
        <button className="btn-primary" onClick={() => navigate('/')}
          style={{ padding: '12px 32px' }}>
          Go home
        </button>
      </div>
    </Layout>
  );
}
