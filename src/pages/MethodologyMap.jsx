import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function MethodologyMap() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const [experts, setExperts] = useState([]);
  const [principles, setPrinciples] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }
      const [expRes, prinRes] = await Promise.allSettled([
        supabase.from('knowledge_experts').select('*').eq('user_id', user.id).order('name'),
        supabase.from('knowledge_principles').select('*').eq('user_id', user.id).order('program_slug, title'),
      ]);
      setExperts(expRes.status === 'fulfilled' ? (expRes.value.data || []) : []);
      setPrinciples(prinRes.status === 'fulfilled' ? (prinRes.value.data || []) : []);
      setLoading(false);
    };
    load();
  }, []);

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  // Group experts by their programs
  const programGroups = {};
  experts.forEach(exp => {
    const progs = exp.program_slugs || exp.programs || ['general'];
    (Array.isArray(progs) ? progs : [progs]).forEach(slug => {
      if (!programGroups[slug]) programGroups[slug] = [];
      programGroups[slug].push(exp);
    });
  });

  const slugToName = {
    'personal-mastery': 'Personal Mastery',
    'executive-business': 'Executive & Business',
    'dating-relationships': 'Dating & Relationships',
    'spiritual-mastery': 'Spiritual Mastery',
    'communication-influence': 'Communication & Influence',
    'financial-entrepreneurship': 'Financial & Entrepreneurship',
    'mental-performance': 'Mental Performance',
    'health-vitality': 'Health & Vitality',
    'sales-deals': 'Sales & Deal Mastery',
    'general': 'Cross-Program',
  };

  // Count principles per program
  const principleCounts = {};
  principles.forEach(p => {
    const slug = p.program_slug || 'general';
    principleCounts[slug] = (principleCounts[slug] || 0) + 1;
  });

  const sortedSlugs = Object.keys(programGroups).sort((a, b) =>
    (a === 'personal-mastery' ? -1 : b === 'personal-mastery' ? 1 : a.localeCompare(b))
  );

  return (
    <Layout userName={profile?.display_name}>
      <button className="btn-secondary" onClick={() => navigate('/coaching')}
        style={{ marginBottom: 24, padding: '6px 14px', fontSize: '0.65rem' }}>
        &larr; Back
      </button>

      <h1 className="page-title" style={{ fontWeight: 300 }}>Methodology Maps</h1>
      <p className="page-subtitle" style={{ marginBottom: 16 }}>
        How expert knowledge connects to each program.
      </p>

      <div style={{ fontSize: '0.75rem', color: 'var(--text-mid)', marginBottom: 32 }}>
        {experts.length} experts &middot; {principles.length} principles
      </div>

      {sortedSlugs.map(slug => (
        <div key={slug} style={{ marginBottom: 32 }}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>
            {slugToName[slug] || slug}
            {principleCounts[slug] && (
              <span style={{ fontWeight: 300, letterSpacing: 0 }}> &middot; {principleCounts[slug]} principles</span>
            )}
          </div>

          <div className="card" style={{ padding: 0 }}>
            {programGroups[slug].map((exp, i) => (
              <div key={exp.id || i} style={{
                padding: '16px 28px',
                borderBottom: i < programGroups[slug].length - 1 ? '1px solid rgba(26,28,30,0.06)' : 'none',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: '0.95rem',
                    fontWeight: 400,
                  }}>
                    {exp.name}
                  </span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-light)' }}>
                    {exp.field || exp.specialty || ''}
                  </span>
                </div>
                {exp.methodology_summary && (
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-mid)', margin: '6px 0 0 0', lineHeight: 1.5 }}>
                    {exp.methodology_summary}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      {experts.length === 0 && (
        <div className="empty-state">
          <h3>No expert data loaded</h3>
          <p>Run the knowledge seed to populate expert methodologies.</p>
        </div>
      )}
    </Layout>
  );
}
