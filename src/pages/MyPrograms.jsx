import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

const DEFAULT_PROGRAMS = [
  { slug: 'personal-mastery', name: 'Personal Mastery', description: 'Unlock potential, strengthen self-belief, overcome internal interference and develop resilience.', focus: 'Identity, potential, confidence, limiting beliefs and resilience', duration_weeks: 12, structure: 'program', priority: 'immediate', discovery_sessions: 6 },
  { slug: 'dating-relationships', name: 'Dating & Relationship Mastery', description: 'Develop confidence, understand attraction, navigate dating and build a meaningful partnership.', focus: 'Attraction, dating, confidence, emotional connection and partnership', duration_weeks: 8, structure: 'program', priority: 'immediate', discovery_sessions: 3 },
  { slug: 'executive-business', name: 'Executive & Business Mastery', description: 'Improve commercial execution, leadership, decision-making, partnerships and business growth.', focus: 'Leadership, execution, business development and partnerships', duration_weeks: 12, structure: 'program', priority: 'high', discovery_sessions: 3 },
  { slug: 'spiritual-mastery', name: 'Spiritual Mastery', description: 'Practice presence, surrender, acceptance, purpose and fulfillment.', focus: 'Presence, surrender, acceptance, purpose and fulfillment', duration_weeks: null, structure: 'ongoing', priority: 'high', discovery_sessions: 2 },
  { slug: 'mental-performance', name: 'Mental Performance', description: 'Develop focus, composure, competitiveness and recovery from mistakes in tennis, golf and life.', focus: 'Focus, composure, competition and recovery', duration_weeks: 6, structure: 'program', priority: 'medium', discovery_sessions: 2 },
  { slug: 'communication-influence', name: 'Communication & Influence', description: 'Improve storytelling, persuasion, negotiation, charisma and interpersonal effectiveness.', focus: 'Conversation, negotiation, persuasion and interpersonal effectiveness', duration_weeks: 8, structure: 'program', priority: 'medium', discovery_sessions: 2 },
  { slug: 'financial-entrepreneurship', name: 'Financial Mindset & Entrepreneurship', description: 'Develop a constructive relationship with money, risk, setbacks and wealth creation.', focus: 'Relationship with money, entrepreneurial decision-making and business creation', duration_weeks: 8, structure: 'program', priority: 'medium', discovery_sessions: 2 },
  { slug: 'health-vitality', name: 'Health & Vitality', description: 'Establish sustainable practices that support strength, energy and physical well-being.', focus: 'Sustainable habits, strength, energy and well-being', duration_weeks: null, structure: 'ongoing', priority: 'medium', discovery_sessions: 2 },
];

const statusColors = {
  draft: '#5B7BA5', available: '#5B7BA5', active: '#4A7C59', paused: '#C9A96E', completed: '#333',
};

// Derive program readiness from configuration completeness
const deriveReadiness = (program, hasCurriculum, hasCoach) => {
  if (!program) return 'not_configured';
  if (program.status === 'active' && hasCurriculum && hasCoach) return 'production_ready';
  if (program.status === 'active' && hasCoach) return 'validated';
  if (hasCoach) return 'testing';
  return 'configured';
};
const readinessLabels = {
  not_configured: 'Not Configured',
  configured: 'Configured',
  testing: 'Testing',
  validated: 'Validated',
  production_ready: 'Production Ready',
};
const readinessColors = {
  not_configured: '#999', configured: '#5B7BA5', testing: '#C9A96E', validated: '#4A7C59', production_ready: '#2d6a4f',
};

const priorityOrder = { immediate: 0, high: 1, medium: 2, low: 3 };

export default function MyPrograms() {
  const { profile, user } = useUser();
  const navigate = useNavigate();
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { if (user) initPrograms(); }, [user]);

  const initPrograms = async () => {
    if (!user) return;

    // Load programs from DB
    const { data: existing } = await supabase
      .from('coaching_programs').select('*').eq('user_id', user.id);

    if (!existing || existing.length === 0) {
      // Seed default programs
      const toInsert = DEFAULT_PROGRAMS.map(p => ({ ...p, user_id: user.id }));
      const { data: inserted } = await supabase.from('coaching_programs').insert(toInsert).select();
      if (inserted) {
        const pm = inserted.find(p => p.slug === 'personal-mastery');
        if (pm) {
          await supabase.from('coaching_programs').update({
            status: 'active', started_at: new Date().toISOString()
          }).eq('id', pm.id);
        }
      }
      const { data: refreshed } = await supabase
        .from('coaching_programs').select('*').eq('user_id', user.id);
      await enrichWithDiscovery(refreshed || []);
    } else {
      await enrichWithDiscovery(existing);
    }
    setLoading(false);
  };

  const enrichWithDiscovery = async (dbPrograms) => {
    // Use coaching_progress table as the authoritative discovery source
    const { data: progressRecords } = await supabase
      .from('coaching_progress')
      .select('program_slug, discovery_completed')
      .eq('user_id', user.id);

    const progressBySlug = {};
    (progressRecords || []).forEach(p => {
      progressBySlug[p.program_slug] = p.discovery_completed || 0;
    });

    // Check which programs have curriculum
    const { data: curriculumSlugs } = await supabase
      .from('coaching_modules')
      .select('program_slug')
      .or(`user_id.is.null,user_id.eq.${user.id}`);
    const slugsWithCurriculum = new Set((curriculumSlugs || []).map(c => c.program_slug));

    const enriched = dbPrograms.map(p => {
      const hasCurriculum = slugsWithCurriculum.has(p.slug);
      const hasCoach = !!p.coach_name;
      return {
        ...p,
        discovery_completed: progressBySlug[p.slug] ?? p.discovery_completed ?? 0,
        readiness: deriveReadiness(p, hasCurriculum, hasCoach),
      };
    });

    setPrograms(enriched.sort((a, b) => (priorityOrder[a.priority] || 3) - (priorityOrder[b.priority] || 3)));
  };

  const activateProgram = async (id) => {
    await supabase.from('coaching_programs').update({
      status: 'active', started_at: new Date().toISOString(), updated_at: new Date().toISOString()
    }).eq('id', id);
    initPrograms();
  };

  // Map display status — draft programs show as "Available" to the user
  const displayStatus = (status) => {
    if (status === 'draft') return 'Available';
    if (status === 'active') return 'Active';
    if (status === 'paused') return 'Paused';
    if (status === 'completed') return 'Completed';
    return status;
  };

  if (loading) return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;

  const activePrograms = programs.filter(p => p.status === 'active');
  const otherPrograms = programs.filter(p => p.status !== 'active');

  return (
    <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Today">
      <h1 className="page-title" style={{ fontWeight: 300, marginBottom: 8 }}>My Programs</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        One foundation. Multiple areas of application. Continuous coaching.
      </p>

      {activePrograms.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginBottom: 12 }}>Active</div>
          {activePrograms.map(p => (
            <div key={p.id} className="card" style={{
              marginBottom: 12, borderLeft: '3px solid var(--text)',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '1rem', fontWeight: 400, marginBottom: 4 }}>{p.name}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-mid)', lineHeight: 1.5 }}>{p.description}</div>
                  {p.coach_name && (
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-light)', marginTop: 6 }}>
                      Coach: {p.coach_name}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                  <span style={{
                    fontSize: '0.6rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase',
                    padding: '4px 10px', borderRadius: 4, whiteSpace: 'nowrap',
                    background: `${statusColors[p.status]}15`, color: statusColors[p.status],
                  }}>{displayStatus(p.status)}</span>
                  <button className="btn-secondary" style={{ fontSize: '0.6rem', padding: '4px 10px' }}
                    onClick={(e) => { e.stopPropagation(); navigate(`/coaching/program/${p.slug}`); }}>
                    View Program
                  </button>
                  <button className="btn-secondary" style={{ fontSize: '0.65rem', padding: '4px 10px' }}
                    onClick={(e) => { e.stopPropagation(); navigate(`/coaching?program=${p.slug}`); }}>
                    Continue
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 16, marginTop: 10, fontSize: '0.72rem', color: 'var(--text-mid)' }}>
                {p.structure === 'program' && p.duration_weeks && <span>{p.duration_weeks} weeks</span>}
                {p.structure === 'ongoing' && <span>Ongoing</span>}
                <span>Discovery: {p.discovery_completed}/{p.discovery_sessions}</span>
                {p.current_week > 0 && <span>Week {p.current_week}</span>}
                {p.readiness && (
                  <span style={{ color: readinessColors[p.readiness] || '#999' }}>
                    {readinessLabels[p.readiness]}
                  </span>
                )}
              </div>
            </div>
          ))}
        </>
      )}

      {otherPrograms.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginBottom: 12, marginTop: 24 }}>Available Programs</div>
          {otherPrograms.map(p => (
            <div key={p.id} className="card" style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '0.95rem', fontWeight: 400, marginBottom: 4 }}>{p.name}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-mid)', lineHeight: 1.5 }}>{p.description}</div>
                  {p.coach_name && (
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-light)', marginTop: 6 }}>
                      Coach: {p.coach_name}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                  <span style={{
                    fontSize: '0.6rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase',
                    padding: '4px 10px', borderRadius: 4,
                    background: `${statusColors[p.status]}15`, color: statusColors[p.status],
                  }}>{displayStatus(p.status)}</span>
                  <button className="btn-secondary" style={{ fontSize: '0.6rem', padding: '4px 10px' }}
                    onClick={(e) => { e.stopPropagation(); navigate(`/coaching/program/${p.slug}`); }}>
                    View Program
                  </button>
                  <button className="btn-secondary" style={{ fontSize: '0.65rem', padding: '4px 10px' }}
                    onClick={(e) => { e.stopPropagation(); activateProgram(p.id); }}>
                    Activate
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 16, marginTop: 8, fontSize: '0.72rem', color: 'var(--text-mid)' }}>
                {p.structure === 'program' && p.duration_weeks && <span>{p.duration_weeks} weeks</span>}
                {p.structure === 'ongoing' && <span>Ongoing</span>}
                <span>{p.discovery_sessions} discovery sessions</span>
              </div>
            </div>
          ))}
        </>
      )}
    </Layout>
  );
}
