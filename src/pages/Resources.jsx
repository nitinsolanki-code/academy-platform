import { useParams } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function Resources() {
  const { programId } = useParams();
  const { profile } = useUser();
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase.from('sections').select('*')
        .eq('program_id', programId).order('sort_order');
      setSections(data || []);
      setLoading(false);
    };
    fetch();
  }, [programId]);

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  // Extract resources from each section
  const allResources = sections.flatMap(sec => {
    const res = sec.resources || [];
    return res.map(r => ({ ...r, sectionTitle: sec.title }));
  });

  // Also common business/investing resources for the Academy
  const commonResources = [
    { title: 'Investopedia', url: 'https://www.investopedia.com', desc: 'Comprehensive financial education and dictionary', category: 'Reference' },
    { title: 'Khan Academy - Finance', url: 'https://www.khanacademy.org/economics-finance-domain', desc: 'Free video lessons on economics and finance', category: 'Video Lessons' },
    { title: 'SEC Investor Education', url: 'https://www.investor.gov', desc: 'Official government resource for investing basics', category: 'Reference' },
    { title: 'NerdWallet', url: 'https://www.nerdwallet.com', desc: 'Personal finance tools and comparisons', category: 'Tools' },
    { title: 'The Balance', url: 'https://www.thebalancemoney.com', desc: 'Practical money management articles', category: 'Articles' },
  ];

  return (
    <Layout userName={profile?.display_name} backTo={'/dashboard/' + programId} backLabel="Dashboard">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Resources</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        Helpful links and materials for your research.
      </p>

      {/* Section-specific resources */}
      {sections.filter(s => (s.resources || []).length > 0).map(sec => (
        <div key={sec.id} style={{ marginBottom: 24 }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>{sec.title}</div>
          {(sec.resources || []).map((r, i) => (
            <a key={i} href={r.url} target="_blank" rel="noopener noreferrer"
              className="card" style={{
                marginBottom: 4, display: 'flex', justifyContent: 'space-between',
                alignItems: 'center', textDecoration: 'none', color: 'inherit'
              }}>
              <div>
                <div style={{ fontSize: '0.88rem', fontWeight: 400 }}>{r.title || r.url}</div>
                {r.desc && <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300 }}>{r.desc}</div>}
              </div>
              <span style={{ color: 'var(--text-light)', fontSize: '0.82rem' }}>{'\u2197'}</span>
            </a>
          ))}
        </div>
      ))}

      {/* General resources */}
      <div className="eyebrow" style={{ marginBottom: 8, marginTop: allResources.length > 0 ? 24 : 0 }}>
        General learning resources
      </div>
      {commonResources.map((r, i) => (
        <a key={i} href={r.url} target="_blank" rel="noopener noreferrer"
          className="card" style={{
            marginBottom: 4, display: 'flex', justifyContent: 'space-between',
            alignItems: 'center', textDecoration: 'none', color: 'inherit'
          }}>
          <div>
            <div style={{ fontSize: '0.88rem', fontWeight: 400 }}>{r.title}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300 }}>{r.desc}</div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <span style={{ fontSize: '0.65rem', fontWeight: 500, letterSpacing: 1, textTransform: 'uppercase', color: 'var(--text-light)' }}>
              {r.category}
            </span>
            <div style={{ color: 'var(--text-light)', fontSize: '0.82rem' }}>{'\u2197'}</div>
          </div>
        </a>
      ))}
    </Layout>
  );
}
