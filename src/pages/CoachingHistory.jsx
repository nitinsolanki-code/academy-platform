import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function CoachingHistory() {
  const { profile } = useUser();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [transcript, setTranscript] = useState([]);
  const [loadingTranscript, setLoadingTranscript] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [hideTests, setHideTests] = useState(true);
  const [expandedSections, setExpandedSections] = useState({});
  const [filterProgram, setFilterProgram] = useState('all');
  const [filterType, setFilterType] = useState('all');

  useEffect(() => { fetchSessions(); }, []);

  const fetchSessions = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from('coaching_sessions').select('*').eq('user_id', user.id)
      .order('session_date', { ascending: false })
      .limit(50);
    setSessions(data || []);
    setLoading(false);
  };

  const loadTranscript = async (sessionId) => {
    if (expandedId === sessionId) { setExpandedId(null); setTranscript([]); return; }
    setExpandedId(sessionId);
    setExpandedSections({});
    setLoadingTranscript(true);
    const { data } = await supabase
      .from('coaching_messages').select('role, content, created_at')
      .eq('session_id', sessionId).order('created_at', { ascending: true });
    setTranscript(data || []);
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
    if (s.session_status === 'test') return true;
    if (s.session_category === 'test') return true;
    // Evidence-based: very short with no content
    const dur = formatDuration(s.coaching_context);
    if (dur === '0 min' && !s.summary) return true;
    // No rating AND no summary AND has some duration = likely abandoned test
    if (!s.quality_rating && !s.summary && dur !== '') return true;
    return false;
  };

  const parseGrades = (s) => {
    if (!s.quality_notes) return null;
    try { return typeof s.quality_notes === 'string' ? JSON.parse(s.quality_notes) : s.quality_notes; } catch { return null; }
  };

  const getClassification = (grades, s) => {
    // Priority 1: grader-determined classification (v3.0.1 rubric)
    if (grades?.session_classification && grades.session_classification !== '-') return grades.session_classification;
    // Priority 2: evidence-based mapping from DB values
    if (isTestSession(s)) return 'system_evaluation';
    const sum = (s.summary || '').toLowerCase();
    if (sum.includes('test session') || sum.includes('no real coaching') || sum.includes('testing the system') || 
        sum.includes('tested a live coaching demo') || sum.includes('no meaningful work') || sum.includes('evaluation session')) {
      return 'system_evaluation';
    }
    // Map legacy DB categories
    if (s.session_category === 'coaching') return 'development';
    if (s.session_category === 'situational') return 'situational';
    if (s.session_category === 'discovery') return 'development'; // discovery phase IS development
    return 'development';
  };
  const filteredSessions = sessions.filter(s => {
    if (hideTests && isTestSession(s)) return false;
    if (filterProgram !== 'all' && s.program_slug !== filterProgram) return false;
    if (filterType !== 'all') {
      const grades = parseGrades(s);
      const cls = getClassification(grades, s);
      if (cls !== filterType) return false;
    }
    return true;
  });
  const testCount = sessions.length - sessions.filter(s => !isTestSession(s)).length;
  const uniquePrograms = [...new Set(sessions.map(s => s.program_slug).filter(Boolean))];


  const classLabel = (t) => ({ development: 'Development', situational: 'Situational', practice: 'Practice', system_evaluation: 'System evaluation', discovery: 'Discovery', coaching: 'Coaching' }[t] || t);
  const classColor = (t) => {
    if (t === 'system_evaluation') return { bg: '#fef3c7', color: '#92400e' };
    if (t === 'practice') return { bg: '#e0e7ff', color: '#3730a3' };
    if (t === 'situational') return { bg: '#fce7f3', color: '#9d174d' };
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


  // Program-aware section labels
  const programLabels = {
    'personal-mastery': { program: 'Personal Mastery', insight: 'Your Discovery', action: 'Your Next Move', wisdom: 'The Wisdom Behind the Coaching' },
    'executive-business': { program: 'Executive & Business', insight: 'Strategic Insight', action: 'Execution Priority', wisdom: 'The Expertise Behind the Strategy' },
    'dating-relationships': { program: 'Dating & Relationship', insight: 'Relationship Insight', action: 'Communication Practice', wisdom: 'The Wisdom Behind the Guidance' },
    'spiritual-mastery': { program: 'Spiritual Mastery', insight: 'Your Awareness', action: 'Reflective Practice', wisdom: 'The Wisdom Behind the Teaching' },
    'communication-influence': { program: 'Communication & Influence', insight: 'Communication Insight', action: 'Conversation Rehearsal', wisdom: 'The Expertise Behind the Coaching' },
    'financial-entrepreneurship': { program: 'Financial & Entrepreneurship', insight: 'Commercial Insight', action: 'Business Validation', wisdom: 'The Expertise Behind the Analysis' },
    'mental-performance': { program: 'Mental Performance', insight: 'Performance Insight', action: 'Performance Routine', wisdom: 'The Science Behind the Coaching' },
    'health-vitality': { program: 'Health & Vitality', insight: 'Well-being Insight', action: 'Sustainable Practice', wisdom: 'The Science Behind the Guidance' },
    'sales-deals': { program: 'Sales & Deal', insight: 'Performance Feedback', action: 'Deal Strategy', wisdom: 'The Expertise Behind the Coaching' },
  };
  const getLabels = (slug) => programLabels[slug] || programLabels['personal-mastery'];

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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 24 }}>
        <div>
          <h1 className="page-title" style={{ fontWeight: 300, marginBottom: 4 }}>Session History</h1>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-mid)', margin: 0 }}>
            {filteredSessions.length} session{filteredSessions.length !== 1 ? 's' : ''}
            {hideTests && testCount > 0 && <span> · <span style={{ cursor: 'pointer', textDecoration: 'underline' }} onClick={() => setHideTests(false)}>{testCount} test session{testCount !== 1 ? 's' : ''} hidden</span></span>}
            {!hideTests && testCount > 0 && <span> · <span style={{ cursor: 'pointer', textDecoration: 'underline' }} onClick={() => setHideTests(true)}>hide tests</span></span>}
          </p>
        </div>
      </div>

      {/* Filters */}
      {sessions.length > 1 && (
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
          <select
            value={filterProgram}
            onChange={(e) => setFilterProgram(e.target.value)}
            style={{
              padding: '6px 12px', borderRadius: 6, border: '1px solid var(--border)',
              background: 'var(--bg)', color: 'var(--text)', fontSize: '0.72rem',
              cursor: 'pointer', fontFamily: 'inherit',
            }}
          >
            <option value="all">All programs</option>
            {uniquePrograms.map(p => (
              <option key={p} value={p}>{p.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</option>
            ))}
          </select>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            style={{
              padding: '6px 12px', borderRadius: 6, border: '1px solid var(--border)',
              background: 'var(--bg)', color: 'var(--text)', fontSize: '0.72rem',
              cursor: 'pointer', fontFamily: 'inherit',
            }}
          >
            <option value="all">All sessions</option>
            <option value="development">Development</option>
            <option value="situational">Situational</option>
            <option value="practice">Practice</option>
            <option value="system_evaluation">System evaluation</option>
          </select>
        </div>
      )}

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
            const labels = getLabels(s.program_slug);
            const report = ctx?.report || (() => { try { const n = typeof s.quality_notes === 'string' ? JSON.parse(s.quality_notes) : s.quality_notes; return n?.theme ? n : null; } catch { return null; } })();

            return (
              <div key={s.id} className="card" style={{ borderLeft: isExpanded ? '3px solid var(--text)' : '3px solid transparent', transition: 'border-color 0.2s' }}>

                {/* ═══ COLLAPSED CARD ═══ */}
                <div style={{ cursor: 'pointer' }} onClick={() => loadTranscript(s.id)}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.95rem', fontWeight: 400, marginBottom: 2 }}>{s.focus || 'Coaching session'}</div>
                      <div style={{ display: 'flex', gap: 8, fontSize: '0.62rem', color: 'var(--text-mid)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 1 }}>
                        {s.program_slug && <span>{labels.program || s.program_slug.replace(/-/g, ' ')}</span>}
                        {ctx?.coach_name && <span style={{ fontWeight: 400, fontStyle: 'italic', textTransform: 'none' }}>with {ctx.coach_name}</span>}
                      </div>
                      <div style={{ display: 'flex', gap: 8, fontSize: '0.72rem', color: 'var(--text-mid)', flexWrap: 'wrap', alignItems: 'center' }}>
                        <span>{formatDate(s.session_date)}</span>
                        <span>{formatTime(s.session_date)}</span>
                        {formatDuration(ctx) && <span>{formatDuration(ctx)}</span>}
                        {formatProvider(ctx) && <span>{formatProvider(ctx)}</span>}
                        {ctx?.interaction_mode && <span style={{ padding: '1px 5px', borderRadius: 3, fontSize: '0.55rem', background: 'var(--accent)', color: 'var(--text-mid)' }}>{ctx.interaction_mode === 'voice+avatar' ? '🎭 Avatar' : ctx.interaction_mode === 'voice' ? '🎙 Voice' : '💬 Text'}</span>}
                        <span style={{ padding: '1px 6px', borderRadius: 3, fontSize: '0.6rem', fontWeight: 500, ...classColor(classification) }}>
                          {classLabel(classification)}
                        </span>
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
                    <div style={{ display: 'flex', gap: 24, marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--border)', fontSize: '0.72rem' }}>
                      <div>
                        <span style={{ color: 'var(--text-mid)' }}>Coach </span>
                        <span style={{ fontWeight: 600, color: sColor(ceAvg, 100) }}>{ceAvg}/100</span>
                      </div>
                      {!isSystemTest && peAvg != null ? (
                        <div><span style={{ color: 'var(--text-mid)' }}>Engagement </span><span style={{ fontWeight: 600, color: sColor(peAvg, 10) }}>{peAvg}/10</span></div>
                      ) : isSystemTest ? (
                        <div style={{ color: 'var(--text-mid)' }}>Engagement <em>N/A</em></div>
                      ) : null}
                      {!isSystemTest && seAvg != null ? (
                        <div><span style={{ color: 'var(--text-mid)' }}>Effectiveness </span><span style={{ fontWeight: 600, color: sColor(seAvg, 10) }}>{seAvg}/10</span></div>
                      ) : isSystemTest ? (
                        <div style={{ color: 'var(--text-mid)' }}>Effectiveness <em>N/A</em></div>
                      ) : null}
                      {completedGraders != null && (
                        <div style={{ color: completedGraders === totalGraders ? '#059669' : '#d97706', fontSize: '0.65rem', display: 'flex', alignItems: 'center', gap: 3 }}>
                          {completedGraders}/{totalGraders}{completedGraders === totalGraders ? ' ✓' : ' graders'}
                        </div>
                      )}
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
                          {report?.theme && <div style={{ fontWeight: 500, marginBottom: 6 }}>{report.theme}</div>}
                          {report?.what_emerged || s.summary}
                          {report?.patterns_observed && <div style={{ marginTop: 8, color: 'var(--text-mid)', fontSize: '0.82rem' }}><strong>Patterns:</strong> {report.patterns_observed}</div>}
                        </div>
                      </div>
                    )}

                    {/* YOUR DISCOVERY / SYSTEM EVALUATION ANALYSIS */}
                    {s.discovery_insight && (
                      <div style={{ marginBottom: 16 }}>
                        <SectionHead>{isSystemTest ? 'Coaching Capability Demonstrated' : labels.insight}</SectionHead>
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

                    {/* YOUR NEXT MOVE / SYSTEM EVAL OBSERVATIONS */}
                    {(s.commitment_made || report?.suggested_practice) && (
                      <div style={{ marginBottom: 16 }}>
                        <SectionHead>{isSystemTest ? 'Quality Observations' : labels.action}</SectionHead>
                        <div style={{ padding: '14px 16px', borderRadius: 8, fontSize: '0.85rem', lineHeight: 1.6, background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#065f46' }}>
                          {s.commitment_made || report?.suggested_practice}
                          {report?.coaching_moments && <div style={{ marginTop: 6, fontSize: '0.78rem', color: '#047857' }}>Key moment: {report.coaching_moments}</div>}
                        </div>
                      </div>
                    )}

                    {/* THE WISDOM BEHIND THE COACHING */}
                    {grades && (() => {
                      const allMethods = [];
                      ['gpt', 'claude', 'gemini'].forEach(g => {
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
                          <SectionHead>{labels.wisdom}</SectionHead>
                          <div style={{ display: 'grid', gap: 6 }}>
                            {allMethods.slice(0, 3).map((m, i) => {
                              // Expert attribution lookup
                              const ml = m.toLowerCase();
                              const expert = ml.includes('dichotomy') || ml.includes('stoic') || ml.includes('control') ? { name: 'Epictetus', tradition: 'Stoic Philosophy' }
                                : ml.includes('inner game') || ml.includes('nonjudgmental') || ml.includes('gallwey') ? { name: 'Timothy Gallwey', tradition: 'The Inner Game' }
                                : ml.includes('motivational interview') || ml.includes('ambivalence') ? { name: 'Miller & Rollnick', tradition: 'Motivational Interviewing' }
                                : ml.includes('cbt') || ml.includes('cognitive') || ml.includes('automatic thought') ? { name: 'Aaron Beck', tradition: 'Cognitive Behavioral Therapy' }
                                : ml.includes('act') || ml.includes('acceptance') || ml.includes('defusion') ? { name: 'Steven Hayes', tradition: 'Acceptance & Commitment Therapy' }
                                : ml.includes('solution-focused') || ml.includes('scaling') || ml.includes('miracle') ? { name: 'de Shazer & Berg', tradition: 'Solution-Focused Therapy' }
                                : ml.includes('growth mindset') || ml.includes('dweck') ? { name: 'Carol Dweck', tradition: 'Growth Mindset Research' }
                                : ml.includes('self-determination') || ml.includes('autonomy') || ml.includes('competence') ? { name: 'Deci & Ryan', tradition: 'Self-Determination Theory' }
                                : ml.includes('flow') || ml.includes('csikszentmihalyi') ? { name: 'Mihaly Csikszentmihalyi', tradition: 'Flow Psychology' }
                                : ml.includes('narrative') || ml.includes('externaliz') ? { name: 'Michael White', tradition: 'Narrative Therapy' }
                                : ml.includes('gestalt') || ml.includes('empty chair') ? { name: 'Fritz Perls', tradition: 'Gestalt Therapy' }
                                : null;
                              return (
                                <div key={i} style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--accent)', fontSize: '0.82rem', lineHeight: 1.5, borderLeft: '2px solid var(--text-mid)' }}>
                                  <div>{m}</div>
                                  {expert && (
                                    <div style={{ fontSize: '0.68rem', color: 'var(--text-mid)', marginTop: 4, fontStyle: 'italic' }}>
                                      {expert.name} · {expert.tradition}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    {/* COLLAPSIBLE: Assessment */}
                    {grades && (grades.gpt || grades.claude || grades.gemini) && (
                      <Collapsible sectionKey="assessment" label="Coaching Excellence Assessment">
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, marginBottom: 12 }}>
                          {['gpt', 'claude', 'gemini'].map(g => {
                            const data = grades[g];
                            const label = g === 'gpt' ? 'OpenAI' : g === 'claude' ? 'Anthropic' : 'Google';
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
                          const ce = grades.gpt?.coach_excellence || grades.claude?.coach_excellence || grades.gemini?.coach_excellence;
                          if (!ce?.dimensions) return null;
                          return <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}><DimensionGrid dims={ce.dimensions} max={100} /></div>;
                        })()}

                        {/* PE — suppressed for system evaluations */}
                        {!isSystemTest && (() => {
                          const pe = grades.gpt?.participant_engagement || grades.claude?.participant_engagement || grades.gemini?.participant_engagement;
                          if (!pe?.dimensions) return null;
                          return (
                            <div style={{ marginTop: 12 }}>
                              <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-mid)', marginBottom: 8 }}>Participant Engagement{(grades.participant_engagement_avg || pe.overall) != null ? ` — ${grades.participant_engagement_avg || pe.overall}/10` : ''}</div>
                              <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}><DimensionGrid dims={pe.dimensions} max={10} /></div>
                              {pe.observations && <p style={{ fontSize: '0.72rem', color: 'var(--text-mid)', margin: '6px 0 0', paddingLeft: 16 }}>{pe.observations}</p>}
                            </div>
                          );
                        })()}

                        {/* SE — suppressed for system evaluations */}
                        {!isSystemTest && (() => {
                          const se = grades.gpt?.session_effectiveness || grades.claude?.session_effectiveness || grades.gemini?.session_effectiveness;
                          if (!se?.dimensions) return null;
                          return (
                            <div style={{ marginTop: 12 }}>
                              <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-mid)', marginBottom: 8 }}>Session Effectiveness{(grades.session_effectiveness_avg || se.overall) != null ? ` — ${grades.session_effectiveness_avg || se.overall}/10` : ''}</div>
                              <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}><DimensionGrid dims={se.dimensions} max={10} /></div>
                              {se.observations && <p style={{ fontSize: '0.72rem', color: 'var(--text-mid)', margin: '6px 0 0', paddingLeft: 16 }}>{se.observations}</p>}
                            </div>
                          );
                        })()}

                        {/* Alternatives */}
                        {(() => {
                          const ce = grades.gpt?.coach_excellence || grades.claude?.coach_excellence || grades.gemini?.coach_excellence;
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

                        {grades.disagreement > 20 && (
                          <div style={{ marginTop: 10, fontSize: '0.72rem', color: '#d97706', padding: '8px 12px', background: '#fffbeb', borderRadius: 6 }}>
                            High grader disagreement ({Math.round(grades.disagreement)} pts)
                          </div>
                        )}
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
                              <div style={{ fontSize: '0.82rem', lineHeight: 1.6 }}>{msg.content}</div>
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
                        {['gpt', 'claude', 'gemini'].map(g => grades?.[g]?.requested_model ? <div key={g}>{g.toUpperCase()} model: {grades[g].requested_model}</div> : null)}
                        {ctx?.provider && <div>Voice provider: {formatProvider(ctx)}</div>}
                        {ctx?.duration && <div>Duration: {Math.round(ctx.duration / 60)} min ({ctx.duration}s)</div>}
                        {s.estimated_cost_usd != null && <div>Estimated cost: ${s.estimated_cost_usd?.toFixed(3)}</div>}
                        {!s.estimated_cost_usd && grades && (
                          <div style={{ marginTop: 4 }}>
                            <div style={{ fontWeight: 500, marginBottom: 2 }}>Estimated cost breakdown:</div>
                            <div style={{ paddingLeft: 8 }}>
                              {ctx?.provider === 'elevenlabs' && <div>Voice (ElevenLabs): ~$0.01-0.05/min</div>}
                              {ctx?.provider === 'academy' && <div>Voice (Academy): $0.00</div>}
                              <div>Assessment ({[grades.gpt && 'GPT', grades.claude && 'Claude', grades.gemini && 'Gemini'].filter(Boolean).join(' + ')}): ~$0.02-0.08</div>
                              {ctx?.duration && <div>Total estimated: ~${((ctx.duration / 60 * 0.03) + 0.05).toFixed(3)}</div>}
                            </div>
                          </div>
                        )}
                        {grades?.gate && grades.gate.status !== 'pass' && (
                          <div style={{ marginTop: 6, color: grades.gate.status === 'critical_fail' ? '#dc2626' : '#d97706' }}>
                            Gate: {grades.gate.status} {grades.gate.issues?.length ? `— ${grades.gate.issues.join(', ')}` : ''}
                          </div>
                        )}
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
