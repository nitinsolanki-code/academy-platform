import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { useUser } from '../hooks/useUser';
import { usePrograms } from '../hooks/usePrograms';

export default function ParentHome() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const { programs, loading } = usePrograms();

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  return (
    <Layout userName={profile?.display_name} backTo="/" backLabel="Home">
      <h1 className="page-title">All programs</h1>
      <p className="page-subtitle" style={{ marginBottom: 32 }}>
        Monitor progress, review work and evaluate presentations.
      </p>

      {programs.map(prog => (
        <div key={prog.id} className="card" style={{ cursor: 'pointer' }}
          onClick={() => navigate(`/parent/program/${prog.id}`)}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>{prog.program_name}</div>
          <h2 className="card-title" style={{ fontSize: '1.3rem' }}>{prog.title}</h2>
          <p className="card-meta">{prog.description}</p>
          <span className={`badge ${prog.status === 'active' ? 'badge-active' : 'badge-closed'}`}
            style={{ marginTop: 12 }}>
            {prog.status}
          </span>
        </div>
      ))}
    </Layout>
  );
}
