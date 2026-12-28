import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function CoachingHistory() {
  const { profile } = useUser();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [sessionCosts, setSessionCosts] = useState({});
  const [coachMap, setCoachMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [transcript, setTranscript] = useState([]);
  const [sessionUsage, setSessionUsage] = useState([]);
  const [loadingTranscript, setLoadingTranscript] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [hideTests, setHideTests] = useState(true);
  const [filterProgram, setFilterProgram] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [expandedSections, setExpandedSections] = useState({});

  useEffect(() => { fetchSessions(); }, []);

  const fetchSessions = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [sessRes, usageRes, programsRes] = await Promise.all([
      supabase.from('coaching_sessions').select('*').eq('user_id', user.id).order('session_date', { ascending: false }).limit(50),
      supabase.from('coaching_usage').select('session_id, provider, model, estimated_cost_usd, purpose').eq('user_id', user.id),
      supabase.from('coaching_programs').select('slug, coach_name').eq('user_id', user.id),
    ]);

    setSessions(sessRes.data || []);

    // Build per-session cost totals from usage ledger
    const costs = {};
    (usageRes.data || []).forEach(u => {
      const sid = u.session_id;
      if (!sid) return;
      if (!costs[sid]) costs[sid] = 0;
      costs[sid] += parseFloat(u.estimated_cost_usd) || 0;
    });
    setSessionCosts(costs);

    // Build coach name lookup by program slug
    const coaches = {};
    (programsRes.data || []).forEach(p => { if (p.coach_name) coaches[p.slug] = p.coach_name; });
    setCoachMap(coaches);

    setLoading(false);
  };

  const loadTranscript = async (sessionId) => {
    if (expandedId === sessionId) { setExpandedId(null); setTranscript([]); setSessionUsage([]); return; }
    setExpandedId(sessionId);
    setExpandedSections({});
    setLoadingTranscript(true);

    const [msgRes, usageRes] = await Promise.all([
      supabase.from('coaching_messages').select('role, content, created_at').eq('session_id', sessionId).order('created_at', { ascending: true }),
      supabase.from('coaching_usage').select('provider, model, estimated_cost_usd, purpose, input_tokens, output_tokens, is_estimate').eq('session_id', sessionId).order('created_at', { ascending: true }),
    ]);

    setTranscript(msgRes.data || []);
    setSessionUsage(usageRes.data || []);
    setLoadingTranscript(false);
  };

  const toggleSection = (key) => setExpandedSections(prev => ({ ...prev, [key]: !prev[key] }));

  const exportSessionTranscript = async (session) => {
    const { data } = await supabase
      .from('coaching_messages').select('role, content')
      .eq('session_id', session.id).order('created_at', { ascending: true });
    if (!data?.length) return;
    const text = data.map(m => `${m.role === 'user' ? 'You' : 'Coach'}: ${m.content}`).join('\n\n');
    const header = `Session: ${session.focus || 'Coaching session'}\nDate: ${new Date(session.session_date).toLocaleString()}\n\n---\n\n`;
    navigator.clipboard.writeText(header + text).then(() => {
      setCopiedId(session.id);
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  // Safely render a value that might be an object instead of a string
  const safeText = (val) => {
    if (val == null) return '';
    if (typeof val === 'string') return val;
    if (typeof val === 'number' || typeof val === 'boolean') return String(val);
    if (Array.isArray(val)) return val.map(v => typeof v === 'string' ? v : (v?.name || v?.text || v?.content || v?.moment || v?.suggestion || JSON.stringify(v))).join('; ');
    if (typeof val === 'object') return val.name || val.text || val.content || val.description || val.summary || val.moment || JSON.stringify(val);
    return String(val);
  };

  const formatDuration = (ctx) => {
    if (!ctx || typeof ctx !== 'object') return '';
    return ctx.duration ? Math.round(ctx.duration / 60) + ' min' : '';
  };

  const formatProvider = (ctx) => {
    if (!ctx || typeof ctx !== 'object') return '';
    const p = ctx.provider || '';
    return p === 'openai' ? 'OpenAI' : p === 'elevenlabs' ? 'ElevenLabs' : p === 'anthropic' ? 'Claude' : p;
  };

  const formatDate = (d) => {
    if (!d) return '';
    const date = new Date(d);
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const formatTime = (d) => !d ? '' : new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

  const isTestSession = (s) => {
    if (s.session_category === 'system_evaluation') return true;
    if (s.session_status === 'test') return true;
    if (formatDuration(s.coaching_context) === '0 min' && !s.summary) return true;
    if (!s.quality_rating && !s.summary && formatDuration(s.coaching_context) !== '') return true;
    return false;
  };

  // Apply filters: test/system toggle + program + type
  const filteredSessions = sessions.filter(s => {
    if (hideTests && isTestSession(s)) return false;
    if (filterProgram !== 'all') {
      const slug = s.program_slug || s.coaching_context?.program_slug || 'personal-mastery';
      if (slug !== filterProgram) return false;
    }
    if (filterType !== 'all') {
      const grades = parseGrades(s);
      const cls = getClassification(grades, s);
      if (cls !== filterType) return false;
    }
    return true;
  });
  const testCount = sessions.length - sessions.filter(s => !isTestSession(s)).length;
  const programSlugs = [...new Set(sessions.map(s => s.program_slug || s.coaching_context?.program_slug || 'personal-mastery'))];
  const classTypes = [...new Set(sessions.map(s => { const g = parseGrades(s); return getClassification(g, s); }))];

  const parseGrades = (s) => {
    if (!s.quality_notes) return null;
    try { return typeof s.quality_notes === 'string' ? JSON.parse(s.quality_notes) : s.quality_notes; } catch { return null; }
  };

  // Find grader results regardless of key format (gpt/claude/gemini or grader_a/grader_b/grader_c)
  const getGraderKeys = (grades) => {
    if (!grades) return [];
    const standard = ['gpt', 'claude', 'gemini'].filter(k => grades[k] && typeof grades[k] === 'object');
    if (standard.length > 0) return standard;
    return ['grader_a', 'grader_b', 'grader_c'].filter(k => grades[k] && typeof grades[k] === 'object');
  };
  const getGraderLabel = (key) => {
    const labels = { gpt: 'OpenAI', claude: 'Anthropic', gemini: 'Google', grader_a: 'Grader A', grader_b: 'Grader B', grader_c: 'Grader C' };
    return labels[key] || key;
  };
  const getBestGrader = (grades) => {
    const keys = getGraderKeys(grades);
    for (const k of keys) { if (grades[k] && !grades[k].failed) return grades[k]; }
    return null;
  };

  const getClassification = (grades, s) => {
    if (grades?.session_classification) return grades.session_classification;
    if (s.session_category) return s.session_category;
    // Check report session_purpose for self-described system evaluations
    const ctx = s.coaching_context;
    const report = ctx?.report;
    if (report?.session_purpose === 'system_evaluation') return 'system_evaluation';
    if (report?.session_purpose === 'mixed') return 'mixed';
    if (isTestSession(s)) return 'system_evaluation';
    return 'development';
  };

  const classLabel = (t) => ({ development: 'Development', situational: 'Situational', practice: 'Practice', system_evaluation: 'System evaluation', mixed: 'Mixed', discovery: 'Discovery', coaching: 'Coaching' }[t] || t);
  const classColor = (t) => {
    if (t === 'system_evaluation') return { bg: '#fef3c7', color: '#92400e' };
    if (t === 'practice') return { bg: '#e0e7ff', color: '#3730a3' };
    if (t === 'situational') return { bg: '#fce7f3', color: '#9d174d' };
    if (t === 'mixed') return { bg: '#fff7ed', color: '#9a3412' };
    return { bg: '#d1fae5', color: '#065f46' };
  };

  const sColor = (score, max) => {
    const pct = (score / max) * 100;
    return pct >= 70 ? '#059669' : pct >= 50 ? '#d97706' : '#dc2626';
  };

  const dimLabel = (key) => ({
    expert_methodology: 'Expert Methodology', depth: 'Depth', challenge: 'Challenge',
    barrier_matching: 'Barrier Matching', personalization: 'Personalization',
    listening: 'Listening', behavioral_experiments: 'Behavioral Experiments',
    mode_compliance: 'Mode Compliance', continuity: 'Continuity', independence: 'Independence',
    openness: 'Openness', depth_of_reflection: 'Reflection Depth',
    emotional_presence: 'Emotional Presence', initiative: 'Initiative',
    commitment_quality: 'Commitment Quality', resistance_awareness: 'Resistance Awareness',
    application_intent: 'Application Intent', session_investment: 'Session Investment',
    insight_generation: 'Insight Generation', behavioral_impact: 'Behavioral Impact',
    therapeutic_alliance: 'Coach-Participant Alliance', progress_momentum: 'Progress Momentum',
  }[key] || key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()));

  const SectionHead = ({ children }) => (
    <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8 }}>{children}</div>
  );

  const Collapsible = ({ sectionKey, label, children }) => {
    const isOpen = expandedSections[sectionKey] ?? false;
    return (
      <div style={{ marginTop: 16 }}>
        <div onClick={() => toggleSection(sectionKey)} style={{
          display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer',
          fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.5px', textTransform: 'uppercase',
          color: 'var(--text-mid)', padding: '8px 0', userSelect: 'none',
        }}>
          <span style={{ display: 'inline-block', fontSize: '0.6rem', transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.15s' }}>&#9654;</span>
          {label}
        </div>
        {isOpen && children}
      </div>
    );
  };

  const ScoreBar = ({ score, max, height = 4 }) => {
    if (score == null) return null;
    const pct = Math.min((score / max) * 100, 100);
    return (
      <div style={{ height, background: 'var(--border)', borderRadius: height / 2, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: sColor(score, max), borderRadius: height / 2, transition: 'width 0.3s' }} />
      </div>
    );
  };

  const DimensionGrid = ({ dims, max }) => (
    <div style={{ display: 'grid', gap: 8 }}>
      {Object.entries(dims).map(([key, val]) => {
        const score = typeof val === 'object' && val !== null ? val.score : val;
        if (score == null) return null;
        return (
          <div key={key}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', marginBottom: 3 }}>
              <span>{dimLabel(key)}</span>
              <span style={{ color: sColor(score, max), fontWeight: 500 }}>{score}/{max}</span>
            </div>
            <ScoreBar score={score} max={max} height={4} />
          </div>
        );
      })}
    </div>
  );

  if (loading) return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;

  return (
    <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Today">
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 }}>
          <div>
            <h1 className="page-title" style={{ fontWeight: 300, marginBottom: 4 }}>Session History</h1>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-mid)', margin: 0 }}>
              {filteredSessions.length} session{filteredSessions.length !== 1 ? 's' : ''}
              {testCount > 0 && (
                <span> · <span style={{ cursor: 'pointer', textDecoration: 'underline' }}
                  onClick={() => setHideTests(!hideTests)}>
                  {hideTests ? `${testCount} test/system hidden` : 'hide test sessions'}
                </span></span>
            )}
          </p>
          </div>
        </div>
        {/* Filters */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {programSlugs.length > 1 && (
            <select value={filterProgram} onChange={e => setFilterProgram(e.target.value)}
              style={{ fontSize: '0.72rem', padding: '4px 8px', borderRadius: 4, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', cursor: 'pointer' }}>
              <option value="all">All programs</option>
              {programSlugs.map(slug => (
                <option key={slug} value={slug}>{slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</option>
              ))}
            </select>
          )}
          {classTypes.length > 1 && (
            <select value={filterType} onChange={e => setFilterType(e.target.value)}
              style={{ fontSize: '0.72rem', padding: '4px 8px', borderRadius: 4, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', cursor: 'pointer' }}>
              <option value="all">All types</option>
              {classTypes.map(t => (
                <option key={t} value={t}>{classLabel(t)}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {filteredSessions.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontWeight: 300, margin: '0 0 8px' }}>No sessions yet</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-mid)', margin: '0 0 20px' }}>Start a coaching session to see your history here.</p>
          <button className="btn-primary" onClick={() => navigate('/coaching')} style={{ fontSize: '0.75rem', padding: '10px 24px' }}>Start Session</button>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {filteredSessions.map((s) => {
            const isExpanded = expandedId === s.id;
            const ctx = s.coaching_context;
            const grades = parseGrades(s);
            const classification = getClassification(grades, s);
            const isSystemTest = classification === 'system_evaluation';
            const ceAvg = grades?.average || null;
            const peAvg = grades?.participant_engagement_avg || null;
            const seAvg = grades?.session_effectiveness_avg || null;
            const completedGraders = grades?.grader_status ? Object.values(grades.grader_status).filter(v => v === 'completed').length : null;
            const totalGraders = grades?.grader_status ? Object.keys(grades.grader_status).length : null;
            const report = ctx?.report || (() => { try { const n = typeof s.quality_notes === 'string' ? JSON.parse(s.quality_notes) : s.quality_notes; return n?.theme ? n : null; } catch { return null; } })();
            const pSlug = s.program_slug || ctx?.program_slug || 'personal-mastery';
            const coachName = ctx?.coach_name || ctx?.coach_title || coachMap[pSlug] || null;
            const programName = ctx?.program_name || pSlug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
            const sessionCost = sessionCosts[s.id] || s.estimated_cost_usd || null;

            return (
              <div key={s.id} className="card" style={{ borderLeft: isExpanded ? '3px solid var(--text)' : '3px solid transparent', transition: 'border-color 0.2s' }}>

                {/* ═══ COLLAPSED CARD ═══ */}
                <div style={{ cursor: 'pointer' }} onClick={() => loadTranscript(s.id)}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.95rem', fontWeight: 400, marginBottom: 2 }}>{s.focus || 'Coaching session'}</div>
                      <div style={{ display: 'flex', gap: 8, fontSize: '0.72rem', color: 'var(--text-mid)', flexWrap: 'wrap', alignItems: 'center' }}>
                        {coachName && <span style={{ fontWeight: 500 }}>{coachName}</span>}
                        {coachName && programName && <span>·</span>}
                        {programName && <span>{programName}</span>}
                        {(coachName || programName) && <span>·</span>}
                        <span>{formatDate(s.session_date)}</span>
                        <span>{formatTime(s.session_date)}</span>
                        {formatDuration(ctx) && <span>{formatDuration(ctx)}</span>}
                        {formatProvider(ctx) && <span>{formatProvider(ctx)}</span>}
                        <span style={{ padding: '1px 6px', borderRadius: 3, fontSize: '0.6rem', fontWeight: 500, ...classColor(classification) }}>
                          {classLabel(classification)}
                        </span>
                        {sessionCost != null && <span style={{ fontWeight: 500 }}>${sessionCost.toFixed(2)}</span>}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button onClick={(e) => { e.stopPropagation(); exportSessionTranscript(s); }}
                        style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 4, cursor: 'pointer', fontSize: '0.65rem', color: 'var(--text-mid)', padding: '2px 8px' }}>
                        {copiedId === s.id ? 'Copied!' : 'Copy'}
                      </button>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-mid)', transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s', display: 'inline-block' }}>&#9662;</span>
                    </div>
                  </div>

                  {ceAvg != null && (
                    <div style={{ display: 'flex', gap: 24, marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--border)', fontSize: '0.72rem', flexWrap: 'wrap' }}>
                      <div>
                        <span style={{ color: 'var(--text-mid)' }}>Coach </span>
                        <span style={{ fontWeight: 600, color: sColor(ceAvg, 100) }}>{ceAvg}/100</span>
                      </div>
                      {isSystemTest ? (
                        <div style={{ color: 'var(--text-mid)' }}>Engagement <em>N/A</em></div>
                      ) : (
                        <div><span style={{ color: 'var(--text-mid)' }}>Engagement </span><span style={{ fontWeight: 600, color: peAvg != null ? sColor(peAvg, 10) : 'var(--text-mid)' }}>{peAvg != null ? `${peAvg}/10` : '—'}</span></div>
                      )}
                      {isSystemTest ? (
                        <div style={{ color: 'var(--text-mid)' }}>Effectiveness <em>N/A</em></div>
                      ) : (
                        <div><span style={{ color: 'var(--text-mid)' }}>Effectiveness </span><span style={{ fontWeight: 600, color: seAvg != null ? sColor(seAvg, 10) : 'var(--text-mid)' }}>{seAvg != null ? `${seAvg}/10` : '—'}</span></div>
                      )}
                      <div style={{ color: completedGraders != null && completedGraders === totalGraders ? '#059669' : completedGraders != null ? '#d97706' : 'var(--text-mid)', fontSize: '0.65rem', display: 'flex', alignItems: 'center', gap: 3 }}>
                        {completedGraders != null ? `${completedGraders}/${totalGraders}${completedGraders === totalGraders ? ' ✓' : ' graders'}` : '1/1'}
                      </div>
                    </div>
                  )}
                </div>

                {/* ═══ EXPANDED VIEW ═══ */}
                {isExpanded && (
                  <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)' }}>

                    {isSystemTest && (
                      <div style={{ padding: '10px 14px', borderRadius: 8, marginBottom: 16, background: '#fffbeb', border: '1px solid #fde68a', fontSize: '0.78rem', color: '#92400e', lineHeight: 1.5 }}>
                        System evaluation detected — this session tested the coaching system. Scores are not included in personal growth metrics.
                      </div>
                    )}

                    {/* THE SESSION */}
                    {(report?.theme || s.summary) && (
                      <div style={{ marginBottom: 16 }}>
                        <SectionHead>The Session</SectionHead>
                        <div style={{ fontSize: '0.85rem', lineHeight: 1.7 }}>
                          {report?.theme && <div style={{ fontWeight: 500, marginBottom: 6 }}>{safeText(report.theme)}</div>}
                          {safeText(report?.what_emerged) || safeText(s.summary)}
                          {report?.patterns_observed && <div style={{ marginTop: 8, color: 'var(--text-mid)', fontSize: '0.82rem' }}><strong>Patterns:</strong> {safeText(report.patterns_observed)}</div>}
                        </div>
                      </div>
                    )}

                    {/* OBSERVATIONS & HYPOTHESES — purpose-aware report */}
                    {report?.observations?.length > 0 && (
                      <div style={{ marginBottom: 16 }}>
                        <SectionHead>Observations</SectionHead>
                        <div style={{ display: 'grid', gap: 4 }}>
                          {(Array.isArray(report.observations) ? report.observations : [report.observations]).map((o, i) => (
                            <div key={i} style={{ padding: '8px 12px', fontSize: '0.82rem', lineHeight: 1.5, background: 'var(--accent)', borderRadius: 6, borderLeft: '2px solid var(--text-mid)' }}>
                              {safeText(o)}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {report?.hypotheses?.length > 0 && (
                      <div style={{ marginBottom: 16 }}>
                        <SectionHead>Hypotheses</SectionHead>
                        <div style={{ display: 'grid', gap: 4 }}>
                          {(Array.isArray(report.hypotheses) ? report.hypotheses : [report.hypotheses]).map((h, i) => (
                            <div key={i} style={{ padding: '8px 12px', fontSize: '0.82rem', lineHeight: 1.5, background: '#fefce8', borderRadius: 6, borderLeft: '2px solid #ca8a04', fontStyle: 'italic', color: '#713f12' }}>
                              {safeText(h)}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* YOUR DISCOVERY */}
                    {s.discovery_insight && (
                      <div style={{ marginBottom: 16 }}>
                        <SectionHead>Your Discovery</SectionHead>
                        <div style={{ padding: '14px 16px', borderRadius: 8, fontSize: '0.85rem', lineHeight: 1.7, background: 'var(--accent)', borderLeft: '3px solid var(--text)' }}>
                          {(() => {
                            try {
                              const di = typeof s.discovery_insight === 'string' && s.discovery_insight.startsWith('{') ? JSON.parse(s.discovery_insight) : null;
                              if (di?.extracted_insights) {
                                return di.extracted_insights.map((ins, i) => (
                                  <div key={i} style={{ marginBottom: i < di.extracted_insights.length - 1 ? 8 : 0 }}>
                                    <div>{ins.content}</div>
                                    {ins.evidence && <div style={{ fontSize: '0.75rem', color: 'var(--text-mid)', fontStyle: 'italic', marginTop: 4 }}>"{ins.evidence}"</div>}
                                  </div>
                                ));
                              }
                              return s.discovery_insight;
                            } catch { return s.discovery_insight; }
                          })()}
                        </div>
                      </div>
                    )}

                    {/* YOUR NEXT MOVE */}
                    {(s.commitment_made || report?.suggested_practice) && (
                      <div style={{ marginBottom: 16 }}>
                        <SectionHead>Your Next Move</SectionHead>
                        <div style={{ padding: '14px 16px', borderRadius: 8, fontSize: '0.85rem', lineHeight: 1.6, background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#065f46' }}>
                          {safeText(s.commitment_made) || safeText(report?.suggested_practice)}
                          {report?.coaching_moments && <div style={{ marginTop: 6, fontSize: '0.78rem', color: '#047857' }}>Key moment: {safeText(report.coaching_moments)}</div>}
                        </div>
                      </div>
                    )}

                    {/* THE WISDOM BEHIND THE COACHING */}
                    {grades && (() => {
                      const allMethods = [];
                      getGraderKeys(grades).forEach(g => {
                        const ce = grades[g]?.coach_excellence;
                        if (ce?.expert_methodologies_applied?.length) {
                          ce.expert_methodologies_applied.forEach(m => {
                            const text = typeof m === 'string' ? m : m.name || m.methodology || '';
                            if (text && !allMethods.some(e => e.toLowerCase().includes(text.substring(0, 20).toLowerCase()))) allMethods.push(text);
                          });
                        }
                      });
                      if (!allMethods.length) return null;
                      return (
                        <div style={{ marginBottom: 16 }}>
                          <SectionHead>The Wisdom Behind the Coaching</SectionHead>
                          <div style={{ display: 'grid', gap: 6 }}>
                            {allMethods.slice(0, 3).map((m, i) => (
                              <div key={i} style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--accent)', fontSize: '0.82rem', lineHeight: 1.5, borderLeft: '2px solid var(--text-mid)' }}>
                                {m}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* COLLAPSIBLE: Assessment */}
                    {grades && getGraderKeys(grades).length > 0 && (
                      <Collapsible sectionKey="assessment" label="Coaching Excellence Assessment">
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, marginBottom: 12 }}>
                          {getGraderKeys(grades).map(g => {
                            const data = grades[g];
                            const label = getGraderLabel(g);
                            const status = grades.grader_status?.[g];
                            return (
                              <div key={g} style={{ padding: '10px 14px', background: 'var(--accent)', borderRadius: 8, textAlign: 'center' }}>
                                <div style={{ fontSize: '0.6rem', fontWeight: 600, color: 'var(--text-mid)', marginBottom: 4, textTransform: 'uppercase' }}>{label}</div>
                                {data?.overall != null ? (
                                  <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.3rem', fontWeight: 300, color: sColor(data.overall, 100) }}>{data.overall}</div>
                                ) : (
                                  <div style={{ fontSize: '0.72rem', color: '#d97706', fontStyle: 'italic' }}>{status === 'failed' ? 'Failed' : 'Unavailable'}</div>
                                )}
                                {data?.requested_model && <div style={{ fontSize: '0.55rem', color: 'var(--text-mid)', marginTop: 2 }}>{data.requested_model}</div>}
                              </div>
                            );
                          })}
                        </div>

                        {/* CE dimensions */}
                        {(() => {
                          const ce = getBestGrader(grades)?.coach_excellence;
                          if (!ce?.dimensions) return null;
                          return <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}><DimensionGrid dims={ce.dimensions} max={100} /></div>;
                        })()}

                        {/* PE */}
                        {(() => {
                          const pe = getBestGrader(grades)?.participant_engagement;
                          if (!pe?.dimensions) return null;
                          return (
                            <div style={{ marginTop: 12 }}>
                              <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-mid)', marginBottom: 8 }}>Participant Engagement{pe.overall != null ? ` — ${pe.overall}/10` : ''}</div>
                              <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}><DimensionGrid dims={pe.dimensions} max={10} /></div>
                              {pe.observations && <p style={{ fontSize: '0.72rem', color: 'var(--text-mid)', margin: '6px 0 0', paddingLeft: 16 }}>{safeText(pe.observations)}</p>}
                            </div>
                          );
                        })()}

                        {/* SE */}
                        {(() => {
                          const se = getBestGrader(grades)?.session_effectiveness;
                          if (!se?.dimensions) return null;
                          return (
                            <div style={{ marginTop: 12 }}>
                              <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-mid)', marginBottom: 8 }}>Session Effectiveness{se.overall != null ? ` — ${se.overall}/10` : ''}</div>
                              <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}><DimensionGrid dims={se.dimensions} max={10} /></div>
                              {se.observations && <p style={{ fontSize: '0.72rem', color: 'var(--text-mid)', margin: '6px 0 0', paddingLeft: 16 }}>{safeText(se.observations)}</p>}
                            </div>
                          );
                        })()}

                        {/* Alternatives */}
                        {(() => {
                          const ce = getBestGrader(grades)?.coach_excellence;
                          if (!ce?.alternative_coaching_responses?.length) return null;
                          return (
                            <div style={{ marginTop: 12 }}>
                              <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-mid)', marginBottom: 8 }}>Alternative Approaches</div>
                              {ce.alternative_coaching_responses.map((a, i) => (
                                <div key={i} style={{ padding: '8px 12px', background: 'var(--accent)', borderRadius: 6, fontSize: '0.78rem', lineHeight: 1.5, marginBottom: 4 }}>
                                  {typeof a === 'string' ? a : a.suggestion || a.response || JSON.stringify(a)}
                                </div>
                              ))}
                            </div>
                          );
                        })()}

                        {grades.disagreement > 15 && (() => {
                          // Show dimension-level differences when disagreement is significant
                          const keys = getGraderKeys(grades);
                          const dimDiffs = [];
                          const CE_DIMS = ['expert_methodology', 'depth', 'challenge', 'barrier_matching', 'personalization', 'listening', 'behavioral_experiments', 'mode_compliance', 'continuity', 'independence'];
                          CE_DIMS.forEach(dim => {
                            const scores = keys.map(k => {
                              const d = grades[k]?.coach_excellence?.dimensions;
                              return d ? (typeof d[dim] === 'object' ? d[dim]?.score : d[dim]) : null;
                            }).filter(s => typeof s === 'number');
                            if (scores.length >= 2) {
                              const spread = Math.max(...scores) - Math.min(...scores);
                              if (spread > 20) dimDiffs.push({ dim: dimLabel(dim), scores, spread });
                            }
                          });
                          dimDiffs.sort((a, b) => b.spread - a.spread);
                          return (
                            <div style={{ marginTop: 10, fontSize: '0.72rem', color: '#d97706', padding: '8px 12px', background: '#fffbeb', borderRadius: 6 }}>
                              <div style={{ fontWeight: 600, marginBottom: 4 }}>Grader disagreement: {Math.round(grades.disagreement)} pts overall</div>
                              {dimDiffs.length > 0 && (
                                <div style={{ marginTop: 4, fontSize: '0.68rem' }}>
                                  <div style={{ fontWeight: 500, marginBottom: 2 }}>Largest dimension differences:</div>
                                  {dimDiffs.slice(0, 4).map((d, i) => (
                                    <div key={i}>{d.dim}: {d.scores.join(' / ')} (spread: {d.spread})</div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </Collapsible>
                    )}

                    {/* COLLAPSIBLE: Transcript */}
                    <Collapsible sectionKey="transcript" label={`Conversation Transcript${transcript.length ? ` (${transcript.length})` : ''}`}>
                      {loadingTranscript ? (
                        <div style={{ textAlign: 'center', padding: 16 }}><div className="loading-spinner" style={{ width: 20, height: 20 }} /></div>
                      ) : transcript.length === 0 ? (
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-mid)', fontStyle: 'italic' }}>No transcript available.</p>
                      ) : (
                        <div style={{ display: 'grid', gap: 6, maxHeight: 500, overflowY: 'auto' }}>
                          {transcript.map((msg, i) => (
                            <div key={i} style={{
                              padding: '10px 14px', borderRadius: 10,
                              background: msg.role === 'assistant' || msg.role === 'coach' ? 'var(--accent)' : 'transparent',
                              border: msg.role === 'user' ? '1px solid var(--border)' : 'none',
                            }}>
                              <div style={{ fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.5px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 3 }}>
                                {msg.role === 'assistant' || msg.role === 'coach' ? 'Coach' : 'You'}
                              </div>
                              <div style={{ fontSize: '0.82rem', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{safeText(msg.content)}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </Collapsible>

                    {/* COLLAPSIBLE: Technical */}
                    <Collapsible sectionKey="technical" label="Technical Details & Cost">
                      <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8, fontSize: '0.72rem', color: 'var(--text-mid)', lineHeight: 1.8 }}>
                        {grades?.rubric_version && <div>Rubric: v{grades.rubric_version}</div>}
                        {grades?.session_classification && <div>Classification: {classLabel(grades.session_classification)}</div>}
                        {grades?.rating && <div>Rating: {grades.rating}</div>}
                        {grades?.grader_status && (
                          <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
                            {Object.entries(grades.grader_status).map(([g, status]) => (
                              <span key={g} style={{ display: 'flex', alignItems: 'center', gap: 3, textTransform: 'capitalize' }}>
                                <span style={{ width: 6, height: 6, borderRadius: '50%', background: status === 'completed' ? '#059669' : '#dc2626', display: 'inline-block' }} />
                                {g}: {status}
                              </span>
                            ))}
                          </div>
                        )}
                        {grades?.multi_model != null && (
                          <div style={{ color: grades.multi_model ? '#059669' : '#d97706' }}>
                            {grades.multi_model ? 'Multi-model independent grading' : 'Single-model grading (limited independence)'}
                          </div>
                        )}
                        {getGraderKeys(grades).map(g => {
                          const gr = grades?.[g];
                          if (!gr?.requested_model) return null;
                          return <div key={g}>{getGraderLabel(g)}: {gr.provider || gr.requested_model} ({gr.requested_model})</div>;
                        })}
                        {ctx?.provider && <div>Voice provider: {formatProvider(ctx)}</div>}
                        {ctx?.duration && <div>Duration: {Math.round(ctx.duration / 60)} min ({ctx.duration}s)</div>}
                        {coachName && <div>Coach: {coachName}</div>}
                        {programName && <div>Program: {programName}</div>}
                        {sessionCost != null && <div style={{ fontWeight: 500 }}>Estimated session cost: ${sessionCost.toFixed(3)}</div>}
                        {grades?.gate && grades.gate.status !== 'pass' && (
                          <div style={{ marginTop: 6, color: grades.gate.status === 'critical_fail' ? '#dc2626' : '#d97706' }}>
                            Gate: {grades.gate.status} {grades.gate.issues?.length ? `— ${grades.gate.issues.join(', ')}` : ''}
                          </div>
                        )}
                        {/* Per-provider cost breakdown from usage ledger */}
                        {isExpanded && sessionUsage.length > 0 && (() => {
                          const byProvider = {};
                          sessionUsage.forEach(u => {
                            const key = `${u.provider || 'unknown'}|${u.model || ''}`;
                            if (!byProvider[key]) byProvider[key] = { provider: u.provider, model: u.model, cost: 0, calls: 0, purpose: new Set() };
                            byProvider[key].cost += parseFloat(u.estimated_cost_usd) || 0;
                            byProvider[key].calls += 1;
                            if (u.purpose) byProvider[key].purpose.add(u.purpose);
                          });
                          return (
                            <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                              <div style={{ fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: 4 }}>Cost Breakdown</div>
                              {Object.values(byProvider).map((p, i) => (
                                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                                  <span>{p.provider}{p.model ? ` (${p.model})` : ''}</span>
                                  <span>${p.cost.toFixed(4)} · {p.calls} call{p.calls !== 1 ? 's' : ''}{p.purpose.size > 0 ? ` · ${[...p.purpose].join(', ')}` : ''}</span>
                                </div>
                              ))}
                              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0 0', borderTop: '1px solid var(--border)', fontWeight: 500, marginTop: 4 }}>
                                <span>Total</span>
                                <span>${sessionUsage.reduce((s, u) => s + (parseFloat(u.estimated_cost_usd) || 0), 0).toFixed(4)}</span>
                              </div>
                              {sessionUsage.some(u => u.is_estimate) && (
                                <div style={{ fontSize: '0.6rem', fontStyle: 'italic', marginTop: 2 }}>Some costs are estimates based on token usage</div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </Collapsible>

                    {s.session_helpful != null && (
                      <div style={{ marginTop: 12, fontSize: '0.78rem', color: 'var(--text-mid)' }}>
                        Your feedback: {s.session_helpful === true ? 'Helpful' : s.session_helpful === false ? 'Not helpful' : s.session_helpful}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Layout>
  );
}
