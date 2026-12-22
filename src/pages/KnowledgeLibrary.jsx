import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

const EVIDENCE_LABELS = { 1: 'Peer-reviewed research', 2: 'Clinical/professional', 3: 'Authoritative book', 4: 'Practitioner framework', 5: 'Popular methodology', 6: 'Anecdotal/opinion' };
const EVIDENCE_COLORS = { 1: '#065f46', 2: '#1e40af', 3: '#92400e', 4: '#6b21a8', 5: '#78716c', 6: '#991b1b' };

export default function KnowledgeLibrary() {
  const { profile } = useUser();
  const navigate = useNavigate();
  const [tab, setTab] = useState('experts');
  const [experts, setExperts] = useState([]);
  const [frameworks, setFrameworks] = useState([]);
  const [principles, setPrinciples] = useState([]);
  const [interventions, setInterventions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({});

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const [expRes, fwRes, prRes, intRes] = await Promise.all([
        supabase.from('knowledge_experts').select('*').eq('user_id', user.id).order('name'),
        supabase.from('knowledge_frameworks').select('*').eq('user_id', user.id).order('name'),
        supabase.from('knowledge_principles').select('*').eq('user_id', user.id).order('principle'),
        supabase.from('knowledge_interventions').select('*').eq('user_id', user.id).order('name'),
      ]);

      setExperts(expRes.data || []);
      setFrameworks(fwRes.data || []);
      setPrinciples(prRes.data || []);
      setInterventions(intRes.data || []);

      // Calculate stats
      const allPrograms = new Set();
      [...(expRes.data || []), ...(fwRes.data || []), ...(prRes.data || []), ...(intRes.data || [])].forEach(item => {
        (item.programs || []).forEach(p => allPrograms.add(p));
      });

      setStats({
        experts: expRes.data?.length || 0,
        frameworks: fwRes.data?.length || 0,
        principles: prRes.data?.length || 0,
        interventions: intRes.data?.length || 0,
        programs: allPrograms.size,
      });

      setLoading(false);
    };
    load();
  }, []);

  if (loading) return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;

  const tabStyle = (t) => ({
    padding: '8px 16px', fontSize: '0.75rem', cursor: 'pointer', borderRadius: 4,
    background: tab === t ? 'var(--text)' : 'transparent',
    color: tab === t ? 'var(--bg)' : 'var(--text-mid)',
    border: tab === t ? 'none' : '1px solid var(--border)',
    fontWeight: 500,
  });

  const programBadge = (programs) => (programs || []).map(p => (
    <span key={p} style={{ fontSize: '0.6rem', padding: '1px 6px', borderRadius: 10,
      border: '1px solid var(--border)', color: 'var(--text-mid)', marginRight: 4 }}>
      {p.replace(/-/g, ' ')}
    </span>
  ));

  return (
    <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Today">
      <h1 className="page-title" style={{ fontWeight: 300, marginBottom: 8 }}>Knowledge Library</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        The coaching intelligence behind your sessions. {stats.experts} experts, {stats.frameworks} frameworks,
        {' '}{stats.principles} principles, {stats.interventions} intervention playbooks across {stats.programs} programs.
      </p>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
        <button style={tabStyle('experts')} onClick={() => setTab('experts')}>
          Experts ({stats.experts})
        </button>
        <button style={tabStyle('frameworks')} onClick={() => setTab('frameworks')}>
          Frameworks ({stats.frameworks})
        </button>
        <button style={tabStyle('principles')} onClick={() => setTab('principles')}>
          Principles ({stats.principles})
        </button>
        <button style={tabStyle('interventions')} onClick={() => setTab('interventions')}>
          Interventions ({stats.interventions})
        </button>
      </div>

      {/* Experts */}
      {tab === 'experts' && (
        <div style={{ display: 'grid', gap: 8 }}>
          {experts.map(exp => (
            <div key={exp.id} className="card" style={{ padding: '12px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 500 }}>{exp.name}</div>
                  {exp.specialty && <div style={{ fontSize: '0.8rem', color: 'var(--text-mid)', marginTop: 2 }}>{exp.specialty}</div>}
                  {exp.notes && <div style={{ fontSize: '0.78rem', color: 'var(--text)', marginTop: 6, lineHeight: 1.5, fontStyle: 'italic' }}>{exp.notes}</div>}
                  <div style={{ marginTop: 6 }}>{programBadge(exp.programs)}</div>
                </div>
                <span style={{ fontSize: '0.6rem', padding: '2px 8px', borderRadius: 10,
                  color: EVIDENCE_COLORS[exp.evidence_level] || '#78716c',
                  border: `1px solid ${EVIDENCE_COLORS[exp.evidence_level] || '#d4d4d4'}`,
                  whiteSpace: 'nowrap', flexShrink: 0 }}>
                  {EVIDENCE_LABELS[exp.evidence_level] || 'Unrated'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Frameworks */}
      {tab === 'frameworks' && (
        <div style={{ display: 'grid', gap: 8 }}>
          {frameworks.map(fw => (
            <div key={fw.id} className="card" style={{ padding: '12px 16px' }}>
              <div style={{ fontSize: '0.9rem', fontWeight: 500, marginBottom: 4 }}>{fw.name}</div>
              {fw.description && <div style={{ fontSize: '0.82rem', color: 'var(--text)', lineHeight: 1.6 }}>{fw.description}</div>}
              <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
                {programBadge(fw.programs)}
                <span style={{ fontSize: '0.6rem', color: EVIDENCE_COLORS[fw.evidence_level] || '#78716c' }}>
                  {EVIDENCE_LABELS[fw.evidence_level] || ''}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Principles */}
      {tab === 'principles' && (
        <div style={{ display: 'grid', gap: 8 }}>
          {principles.map(pr => (
            <div key={pr.id} className="card" style={{ padding: '12px 16px' }}>
              <div style={{ fontSize: '0.9rem', fontWeight: 500, marginBottom: 4 }}>{pr.principle}</div>
              {pr.use_when && (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', marginBottom: 6 }}>
                  <strong>Use when:</strong> {pr.use_when}
                </div>
              )}
              {pr.coaching_question && (
                <div style={{ fontSize: '0.82rem', color: 'var(--text)', fontStyle: 'italic', lineHeight: 1.5,
                  padding: '8px 12px', background: 'var(--accent)', borderRadius: 6, marginBottom: 6 }}>
                  "{pr.coaching_question}"
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {programBadge(pr.programs)}
                <span style={{ fontSize: '0.6rem', padding: '2px 6px', borderRadius: 4,
                  background: pr.status === 'approved' ? '#d1fae5' : '#f5f5f4',
                  color: pr.status === 'approved' ? '#065f46' : '#78716c' }}>
                  {pr.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Interventions */}
      {tab === 'interventions' && (
        <div style={{ display: 'grid', gap: 12 }}>
          {interventions.map(int => (
            <div key={int.id} className="card" style={{ padding: '16px 20px' }}>
              <div style={{ fontSize: '0.95rem', fontWeight: 500, marginBottom: 8 }}>{int.name}</div>
              {int.description && <div style={{ fontSize: '0.82rem', color: 'var(--text)', lineHeight: 1.6, marginBottom: 12 }}>{int.description}</div>}

              {int.exercise_instructions && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>Exercise</div>
                  <div style={{ fontSize: '0.82rem', lineHeight: 1.6, padding: '8px 12px', background: 'var(--accent)', borderRadius: 6 }}>{int.exercise_instructions}</div>
                </div>
              )}

              {int.real_world_application && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>Real-world application</div>
                  <div style={{ fontSize: '0.82rem', lineHeight: 1.6 }}>{int.real_world_application}</div>
                </div>
              )}

              {int.reinforcement_strategy && (
                <div style={{ marginBottom: 8 }}>
                  <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>Follow-up</div>
                  <div style={{ fontSize: '0.82rem', lineHeight: 1.6 }}>{int.reinforcement_strategy}</div>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {programBadge(int.programs)}
                {int.barrier_type && (
                  <span style={{ fontSize: '0.6rem', padding: '2px 6px', borderRadius: 4,
                    border: '1px solid var(--border)', color: 'var(--text-mid)' }}>
                    {int.barrier_type.replace(/_/g, ' ')}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Footer */}
      <div style={{ textAlign: 'center', paddingTop: 24, fontSize: '0.72rem', color: 'var(--text-mid)' }}>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/coaching/understanding')}>Coach's understanding</span>
        {' · '}
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/coaching/programs')}>Programs</span>
        {' · '}
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/coaching')}>Today</span>
      </div>
    </Layout>
  );
}
