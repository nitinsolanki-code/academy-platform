import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

const PROGRAM_LABELS = {
  'personal-mastery': 'Personal Mastery',
  'executive-business': 'Executive & Business',
  'dating-relationships': 'Dating & Relationships',
  'spiritual-mastery': 'Spiritual Mastery',
  'communication-influence': 'Communication & Influence',
  'financial-entrepreneurship': 'Financial & Entrepreneurship',
  'mental-performance': 'Mental Performance',
  'health-vitality': 'Health & Vitality',
  'sales-deals': 'Sales & Deals',
};

export default function MyLife() {
  const navigate = useNavigate();
  const { profile: userProfile, user } = useUser();
  const [loading, setLoading] = useState(true);
  const [foundation, setFoundation] = useState(null);
  const [aspirations, setAspirations] = useState([]);
  const [strengths, setStrengths] = useState([]);
  const [approvedCount, setApprovedCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [excludedCount, setExcludedCount] = useState(0);
  const [commitmentCount, setCommitmentCount] = useState(0);
  const [journalCount, setJournalCount] = useState(0);

  useEffect(() => {
    if (!user?.id) return;
    loadData();
  }, [user?.id]);

  const loadData = async () => {
    setLoading(true);
    const results = await Promise.allSettled([
      supabase.from('coaching_profiles')
        .select('vision, identity_statement, north_star, purpose, values')
        .eq('user_id', user.id).maybeSingle(),
      supabase.from('coaching_operating_model')
        .select('id, dimension, content, classification, program_slug')
        .eq('user_id', user.id).eq('approved', true)
        .neq('classification', 'rejected_hypothesis'),
      supabase.from('coaching_operating_model')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id).eq('approved', false)
        .neq('classification', 'rejected_hypothesis'),
      supabase.from('coaching_operating_model')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id).eq('classification', 'rejected_hypothesis'),
      supabase.from('commitments')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id).in('status', ['planned', 'in_progress']),
      supabase.from('journal_entries')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id),
    ]);

    if (results[0].status === 'fulfilled' && results[0].value.data) {
      setFoundation(results[0].value.data);
    }
    if (results[1].status === 'fulfilled' && results[1].value.data) {
      const approved = results[1].value.data;
      setApprovedCount(approved.length);
      // Filter aspirations: exclude records that duplicate the North Star content
      const northStar = results[0].status === 'fulfilled' && results[0].value.data?.north_star;
      setAspirations(approved.filter(a => {
        if (a.classification !== 'stated_aspiration') return false;
        // Skip if content is effectively the North Star (already shown as hero)
        if (northStar && a.content && (
          a.content.trim() === northStar.trim() ||
          northStar.includes(a.content.trim()) ||
          a.content.includes(northStar.split('.')[0])
        )) return false;
        return true;
      }));
      setStrengths(approved.filter(a => a.dimension === 'strengths'));
    }
    if (results[2].status === 'fulfilled') setPendingCount(results[2].value.count || 0);
    if (results[3].status === 'fulfilled') setExcludedCount(results[3].value.count || 0);
    if (results[4].status === 'fulfilled') setCommitmentCount(results[4].value.count || 0);
    if (results[5].status === 'fulfilled') setJournalCount(results[5].value.count || 0);

    setLoading(false);
  };

  if (loading) return (
    <Layout userName={userProfile?.display_name} backTo="/coaching" backLabel="Coaching">
      <div className="loading"><div className="loading-spinner" /></div>
    </Layout>
  );

  return (
    <Layout userName={userProfile?.display_name} backTo="/coaching" backLabel="Coaching">
      {/* North Star Hero */}
      {foundation?.north_star && (
        <div style={{ textAlign: 'center', marginBottom: 32, padding: '24px 16px' }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '2px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 12 }}>
            My North Star · 2027
          </div>
          <h1 style={{ fontFamily: 'var(--font-serif, Georgia, serif)', fontWeight: 300, fontSize: '1.5rem', lineHeight: 1.4, margin: '0 0 8px' }}>
            {foundation.north_star.split('.')[0]}.
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-mid)', fontWeight: 300, lineHeight: 1.6, maxWidth: 500, margin: '0 auto' }}>
            {foundation.north_star.split('.').slice(1).join('.').trim()}
          </p>
        </div>
      )}

      {/* Foundation */}
      {foundation && (foundation.vision || foundation.identity_statement) && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 16 }}>
            My Foundation
          </div>
          {foundation.vision && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-mid)', marginBottom: 4 }}>Vision</div>
              <div style={{ fontSize: 14, fontWeight: 300, lineHeight: 1.6 }}>{foundation.vision}</div>
            </div>
          )}
          {foundation.identity_statement && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-mid)', marginBottom: 4 }}>Identity</div>
              <div style={{ fontSize: 14, fontWeight: 300, lineHeight: 1.6 }}>{foundation.identity_statement}</div>
            </div>
          )}
          {foundation.purpose && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-mid)', marginBottom: 4 }}>Purpose</div>
              <div style={{ fontSize: 14, fontWeight: 300, lineHeight: 1.6 }}>{foundation.purpose}</div>
            </div>
          )}
          {foundation.values?.length > 0 && (
            <div>
              <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-mid)', marginBottom: 8 }}>Values</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {foundation.values.map((v, i) => (
                  <span key={i} style={{ padding: '4px 14px', borderRadius: 20, fontSize: 13, fontWeight: 300,
                    border: '1px solid var(--border)', color: 'var(--text)' }}>{v}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Development Objectives */}
      {aspirations.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 16 }}>
            My 2027 Development Objectives
          </div>
          {(() => {
            // Only show program labels when objectives span multiple programs
            const uniquePrograms = new Set(aspirations.map(a => a.program_slug).filter(Boolean));
            const showProgram = uniquePrograms.size > 1;
            return aspirations.map((a, i) => (
              <div key={a.id} style={{
                padding: '12px 0',
                borderBottom: i < aspirations.length - 1 ? '1px solid rgba(26, 28, 30, 0.06)' : 'none',
                display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12,
              }}>
                <div style={{ fontSize: 14, fontWeight: 300, lineHeight: 1.6, flex: 1 }}>{a.content}</div>
                {showProgram && a.program_slug && PROGRAM_LABELS[a.program_slug] && (
                  <span style={{ fontSize: 11, color: 'var(--text-mid)', whiteSpace: 'nowrap', marginTop: 2 }}>
                    {PROGRAM_LABELS[a.program_slug]}
                  </span>
                )}
              </div>
            ));
          })()}
        </div>
      )}

      {/* Strengths */}
      {strengths.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 16 }}>
            My Strengths
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            {strengths.map((s) => {
              // Extract a concise strength label from the content
              // Formats: "Potential strength: X. ...", "strength: X", or plain text
              const match = s.content.match(/(?:Potential strength:|strength:)\s*([^.]+)/i);
              let label;
              if (match) {
                label = match[1].trim();
              } else {
                // For plain text, take the first meaningful clause (up to 40 chars, break at comma or period)
                const firstClause = s.content.split(/[.,;—]/)[0].trim();
                label = firstClause.length > 40 ? firstClause.substring(0, 37) + '…' : firstClause;
              }
              return (
                <span key={s.id} style={{ padding: '6px 14px', borderRadius: 20, fontSize: 13, fontWeight: 400,
                  background: '#f0fdf4', border: '1px solid #86efac', color: '#166534' }}>
                  {label}
                </span>
              );
            })}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-mid)', fontWeight: 300 }}>
            Drawn from your approved profile, including candidates to explore through coaching.
          </div>
        </div>
      )}

      {/* Personal Intelligence Summary */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 16 }}>
          My Personal Intelligence
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 16 }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 24, fontWeight: 300 }}>{approvedCount}</div>
            <div style={{ fontSize: 11, color: 'var(--text-mid)' }}>Approved</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 24, fontWeight: 300, color: pendingCount > 0 ? '#92400e' : 'var(--text)' }}>{pendingCount}</div>
            <div style={{ fontSize: 11, color: 'var(--text-mid)' }}>Pending</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 24, fontWeight: 300 }}>{excludedCount}</div>
            <div style={{ fontSize: 11, color: 'var(--text-mid)' }}>Excluded</div>
          </div>
        </div>
        <div style={{ display: 'grid', gap: 1 }}>
          <NavLink label="Coach's Understanding" subtitle="What your coaches know about you" onClick={() => navigate('/coaching/understanding')} />
          <NavLink label="Memory Review" subtitle="Approve, correct or exclude insights" onClick={() => navigate('/coaching/memory-review')} />
        </div>
      </div>

      {/* Commitments & Journal */}
      <div className="card" style={{ marginBottom: 16, padding: 0 }}>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)', padding: '16px 20px 8px' }}>
          My Journey
        </div>
        <NavLink label="Commitments" subtitle={commitmentCount > 0 ? `${commitmentCount} active` : 'No active commitments'}
          onClick={() => navigate('/coaching/commitments')} border />
        <NavLink label="Experience Journal" subtitle={journalCount > 0 ? `${journalCount} entries` : 'Reflect on real-world experiences'}
          onClick={() => navigate('/coaching/journal')} border />
        <NavLink label="Belief Register" subtitle="Examine and test personal beliefs"
          onClick={() => navigate('/coaching/beliefs')} />
      </div>

      {/* Edit Foundation link */}
      <div style={{ textAlign: 'center', padding: '8px 0 24px' }}>
        <span onClick={() => navigate('/coaching/profile')}
          style={{ fontSize: 12, color: 'var(--text-mid)', cursor: 'pointer', textDecoration: 'underline' }}>
          Edit my foundation
        </span>
      </div>
    </Layout>
  );
}

function NavLink({ label, subtitle, onClick, border }) {
  return (
    <div onClick={onClick} style={{
      padding: '14px 20px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      borderBottom: border ? '1px solid rgba(26, 28, 30, 0.06)' : 'none',
    }}>
      <div>
        <div style={{ fontSize: 14, fontWeight: 400 }}>{label}</div>
        {subtitle && <div style={{ fontSize: 12, color: 'var(--text-mid)', fontWeight: 300, marginTop: 2 }}>{subtitle}</div>}
      </div>
      <span style={{ color: 'var(--text-mid)' }}>→</span>
    </div>
  );
}
