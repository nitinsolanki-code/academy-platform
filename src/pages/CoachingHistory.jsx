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
    setLoadingTranscript(true);
    const { data } = await supabase
      .from('coaching_messages').select('role, content, created_at')
      .eq('session_id', sessionId).order('created_at', { ascending: true });
    setTranscript(data || []);
    setLoadingTranscript(false);
  };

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
    if (ctx.duration) return Math.round(ctx.duration / 60) + ' min';
    return '';
  };

  const formatProvider = (ctx) => {
    if (!ctx || typeof ctx !== 'object') return '';
    const p = ctx.provider || '';
    if (p === 'openai') return 'OpenAI';
    if (p === 'elevenlabs') return 'ElevenLabs';
    if (p === 'anthropic') return 'Claude';
    return p;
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

  const isTestSession = (s) => s.session_status === 'test' || (formatDuration(s.coaching_context) === '0 min' && !s.summary) || (!s.quality_rating && !s.summary && formatDuration(s.coaching_context) !== '');

  const filteredSessions = hideTests ? sessions.filter(s => !isTestSession(s)) : sessions;
  const testCount = sessions.length - sessions.filter(s => !isTestSession(s)).length;

  const parseGrades = (s) => {
    if (!s.quality_notes) return null;
    try {
      const notes = typeof s.quality_notes === 'string' ? JSON.parse(s.quality_notes) : s.quality_notes;
      return notes;
    } catch { return null; }
  };

  const dimensionLabels = {
    p: 'Personalization', d: 'Depth', c: 'Challenge', m: 'Methodology',
    k: 'Knowledge', l: 'Listening', a: 'Adaptability', act: 'Action', con: 'Continuity', e: 'Empowerment',
    personalization: 'Personalization', depth: 'Depth', challenge: 'Challenge', methodology: 'Methodology',
    knowledge: 'Knowledge', listening: 'Listening', adaptability: 'Adaptability',
    action_orientation: 'Action Orientation', continuity: 'Continuity', empowerment: 'Empowerment',
    expert_methodology: 'Expert Methodology', barrier_matching: 'Barrier Matching',
    behavioral_experiments: 'Behavioral Experiments', mode_compliance: 'Mode Compliance',
    independence: 'Independence', depth_of_reflection: 'Depth of Reflection',
    emotional_presence: 'Emotional Presence', initiative: 'Initiative',
    commitment_quality: 'Commitment Quality', resistance_awareness: 'Resistance Awareness',
    application_intent: 'Application Intent', session_investment: 'Session Investment',
    openness: 'Openness', insight_generation: 'Insight Generation',
    behavioral_impact: 'Behavioral Impact', therapeutic_alliance: 'Coach-Participant Alliance',
    progress_momentum: 'Progress Momentum',
  };

  const dimLabel = (key) => dimensionLabels[key] || key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  const renderGradeBar = (score, max = 10) => {
    if (score == null) return null;
    const pct = (score / max) * 100;
    const color = pct >= 70 ? '#059669' : pct >= 50 ? '#d97706' : '#dc2626';
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ flex: 1, height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
          <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 2, transition: 'width 0.3s' }} />
        </div>
        <span style={{ fontSize: '0.7rem', fontWeight: 600, color, minWidth: 24, textAlign: 'right' }}>{score}/{max}</span>
      </div>
    );
  };

  const sectionHeader = (label) => (
    <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8, marginTop: 16 }}>
      {label}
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
            {hideTests && testCount > 0 && <span> · <span style={{ cursor: 'pointer', textDecoration: 'underline' }} onClick={() => setHideTests(false)}>{testCount} test sessions hidden</span></span>}
            {!hideTests && testCount > 0 && <span> · <span style={{ cursor: 'pointer', textDecoration: 'underline' }} onClick={() => setHideTests(true)}>hide tests</span></span>}
          </p>
        </div>
      </div>

      {filteredSessions.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontWeight: 300, margin: '0 0 8px' }}>No sessions yet</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-mid)', margin: '0 0 20px' }}>
            Start a coaching session to see your history here.
          </p>
          <button className="btn-primary" onClick={() => navigate('/coaching')}
            style={{ fontSize: '0.75rem', padding: '10px 24px' }}>Start Session</button>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {filteredSessions.map((s) => {
            const isExpanded = expandedId === s.id;
            const ctx = s.coaching_context;
            const grades = parseGrades(s);
            return (
              <div key={s.id} className="card" style={{
                borderLeft: isExpanded ? '3px solid var(--text)' : '3px solid transparent',
                transition: 'border-color 0.2s',
              }}>
                {/* Session header row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', cursor: 'pointer' }}
                  onClick={() => loadTranscript(s.id)}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '0.95rem', fontWeight: 400, marginBottom: 4 }}>
                      {s.focus || 'Session ' + (s.session_number || '')}
                    </div>
                    <div style={{ display: 'flex', gap: 12, fontSize: '0.75rem', color: 'var(--text-mid)', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span>{formatDate(s.session_date)}</span>
                      <span>{formatTime(s.session_date)}</span>
                      {formatDuration(ctx) && <span>{formatDuration(ctx)}</span>}
                      {formatProvider(ctx) && (
                        <span style={{ padding: '1px 6px', borderRadius: 3, fontSize: '0.65rem', background: 'var(--accent)', fontWeight: 500 }}>
                          {formatProvider(ctx)}
                        </span>
                      )}
                      {isTestSession(s) && (
                        <span style={{ padding: '1px 6px', borderRadius: 3, fontSize: '0.65rem', background: '#fef3c7', color: '#92400e', fontWeight: 500 }}>
                          Test
                        </span>
                      )}
                      {grades && (grades.gpt?.overall || grades.claude?.overall || grades.gemini?.overall) && (() => {
                        const graders = [
                          { key: 'gpt', label: 'GPT', data: grades.gpt },
                          { key: 'claude', label: 'Claude', data: grades.claude },
                          { key: 'gemini', label: 'Gemini', data: grades.gemini },
                        ];
                        const completed = graders.filter(g => g.data?.overall != null);
                        const missing = graders.filter(g => !g.data?.overall);
                        return (
                          <>
                            <span style={{
                              padding: '1px 6px', borderRadius: 3, fontSize: '0.65rem', fontWeight: 500,
                              background: (grades.average || 0) >= 70 ? '#d1fae5' : (grades.average || 0) >= 50 ? '#fef3c7' : '#fee2e2',
                              color: (grades.average || 0) >= 70 ? '#065f46' : (grades.average || 0) >= 50 ? '#92400e' : '#991b1b',
                            }}>
                              {completed.map((g, i) => `${g.data.requested_model || g.label}: ${g.data.overall}`).join(' · ')}
                              {grades.average != null && ` · Avg: ${grades.average}`}
                              {completed.length < 3 && ` (${completed.length}/3 graders)`}
                            </span>
                            {missing.length > 0 && (
                              <span style={{ fontSize: '0.6rem', color: '#b45309' }}>
                                {missing.map(g => g.label).join(', ')}: not recorded
                              </span>
                            )}
                          </>
                        );
                      })()}
                      {/* PE/SE badges */}
                      {grades && (() => {
                        const pe = grades.gpt?.participant_engagement || grades.claude?.participant_engagement || grades.gemini?.participant_engagement;
                        const se = grades.gpt?.session_effectiveness || grades.claude?.session_effectiveness || grades.gemini?.session_effectiveness;
                        return (pe?.overall || se?.overall) ? (
                          <span style={{ fontSize: '0.65rem', color: 'var(--text-mid)' }}>
                            {pe?.overall != null && `PE: ${pe.overall}/10`}
                            {pe?.overall != null && se?.overall != null && ' · '}
                            {se?.overall != null && `SE: ${se.overall}/10`}
                          </span>
                        ) : null;
                      })()}
                      {s.quality_rating && !grades && (
                        <span style={{ padding: '1px 6px', borderRadius: 3, fontSize: '0.65rem', background: '#d1fae5', color: '#065f46', fontWeight: 500 }}>
                          Quality: {s.quality_rating * 20}/100
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button onClick={(e) => { e.stopPropagation(); exportSessionTranscript(s); }}
                      style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 4,
                        cursor: 'pointer', fontSize: '0.65rem', color: 'var(--text-mid)', padding: '2px 8px' }}>
                      {copiedId === s.id ? 'Copied!' : 'Copy'}
                    </button>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-mid)',
                      transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.2s', display: 'inline-block' }}>&#9662;</span>
                  </div>
                </div>

                {/* Expanded detail view */}
                {isExpanded && (
                  <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)' }}>

                    {/* Session report (from coaching_context.report or quality_notes with theme) */}
                    {(() => {
                      const report = s.coaching_context?.report || (() => {
                        try { const n = typeof s.quality_notes === 'string' ? JSON.parse(s.quality_notes) : s.quality_notes; return n?.theme ? n : null; } catch { return null; }
                      })();
                      return report?.theme ? (
                        <div>
                          {sectionHeader('Session Report')}
                          <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8, fontSize: '0.85rem', lineHeight: 1.7 }}>
                            <div style={{ fontWeight: 500, marginBottom: 8 }}>{report.theme}</div>
                            {report.what_emerged && <div style={{ marginBottom: 8 }}>{report.what_emerged}</div>}
                            {report.patterns_observed && <div style={{ marginBottom: 8, color: 'var(--text-mid)' }}><strong>Patterns:</strong> {report.patterns_observed}</div>}
                            {report.coaching_moments && <div style={{ marginBottom: 8, color: 'var(--text-mid)' }}><strong>Key moment:</strong> {report.coaching_moments}</div>}
                            {report.suggested_practice && <div style={{ padding: '8px 12px', background: 'var(--bg)', borderRadius: 6, border: '1px solid var(--border)' }}>💡 <strong>Practice:</strong> {report.suggested_practice}</div>}
                          </div>
                        </div>
                      ) : s.summary ? (
                        <div>
                          {sectionHeader('Session Summary')}
                          <div style={{ fontSize: '0.85rem', color: 'var(--text)', lineHeight: 1.7, padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}>
                            {s.summary}
                          </div>
                        </div>
                      ) : null;
                    })()}

                    {/* Takeaways */}
                    {s.takeaways && Array.isArray(s.takeaways) && s.takeaways.length > 0 && (
                      <div>
                        {sectionHeader('Key Takeaways')}
                        <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}>
                          {s.takeaways.map((t, i) => (
                            <div key={i} style={{ fontSize: '0.82rem', color: 'var(--text)', padding: '3px 0', display: 'flex', gap: 8 }}>
                              <span style={{ color: 'var(--text-mid)' }}>&#8226;</span>
                              <span>{typeof t === 'string' ? t : t.text || JSON.stringify(t)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Quality grades breakdown */}
                    {grades && (grades.gpt || grades.claude || grades.gemini) && (
                      <div>
                        {sectionHeader(`Coaching Session Assessment${grades.rubric_version ? ` v${grades.rubric_version}` : ''}`)}
                        <div style={{ display: 'grid', gap: 8 }}>
                          {/* Overall scores by grader */}
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
                            {grades.gpt?.overall != null && (
                              <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}>
                                <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-mid)', marginBottom: 4 }}>{grades.gpt?.requested_model || 'GPT'}</div>
                                {renderGradeBar(grades.gpt.overall, 100)}
                              </div>
                            )}
                            {grades.claude?.overall != null && (
                              <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}>
                                <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-mid)', marginBottom: 4 }}>{grades.claude?.requested_model || 'Claude'}</div>
                                {renderGradeBar(grades.claude.overall, 100)}
                              </div>
                            )}
                            {grades.gemini?.overall != null && (
                              <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}>
                                <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-mid)', marginBottom: 4 }}>{grades.gemini?.requested_model || 'Gemini'}</div>
                                {renderGradeBar(grades.gemini.overall, 100)}
                              </div>
                            )}
                          </div>

                          {/* Grader status */}
                          {grades.grader_status && (
                            <div style={{ padding: '8px 16px', background: 'var(--accent)', borderRadius: 8, fontSize: '0.72rem', display: 'flex', gap: 16, color: 'var(--text-mid)' }}>
                              {Object.entries(grades.grader_status).map(([grader, status]) => (
                                <span key={grader} style={{ display: 'flex', alignItems: 'center', gap: 4, textTransform: 'capitalize' }}>
                                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: status === 'completed' ? '#059669' : '#dc2626', display: 'inline-block' }} />
                                  {grader}: {status}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Dimension breakdown — Coach Excellence */}
                          {(() => {
                            // Try v3 structure first, then legacy
                            const ce = grades.gpt?.coach_excellence || grades.claude?.coach_excellence || grades.gemini?.coach_excellence;
                            const dims = ce?.dimensions || grades.gpt?.dimensions || grades.claude?.dimensions || {};
                            const max = ce ? 100 : 10;
                            return Object.keys(dims).length > 0 ? (
                              <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}>
                                <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-mid)', marginBottom: 10 }}>
                                  {ce ? 'Coach Excellence Dimensions' : 'Dimension Breakdown'}
                                </div>
                                <div style={{ display: 'grid', gap: 10 }}>
                                  {Object.entries(dims).map(([key, val]) => {
                                    const score = typeof val === "object" && val !== null ? val.score : val;
                                    if (score == null) return null;
                                    const pct = (score / max) * 100;
                                    const color = pct >= 70 ? '#059669' : pct >= 50 ? '#d97706' : '#dc2626';
                                    return (
                                      <div key={key} style={{ marginBottom: 8 }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '0.72rem', marginBottom: 6, gap: 8 }}>
                                          <span style={{ color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{dimLabel(key)}</span>
                                          <span style={{ color, fontWeight: 500, minWidth: 44, textAlign: 'right', flexShrink: 0 }}>{score}/{max}</span>
                                        </div>
                                        <div style={{ height: 5, background: 'var(--border)', borderRadius: 3 }}>
                                          <div style={{ height: '100%', width: `${Math.min(pct, 100)}%`, background: color, borderRadius: 3, transition: 'width 0.3s ease' }} />
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ) : null;
                          })()}

                          {/* Disagreement indicator */}
                          {grades.disagreement != null && grades.disagreement > 20 && (
                            <div style={{ fontSize: '0.75rem', color: '#d97706', padding: '8px 12px', background: '#fffbeb', borderRadius: 6 }}>
                              ⚠ High grader disagreement ({grades.disagreement} pts) — coaching quality may vary by evaluation criteria
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Participant Engagement */}
                    {grades && (() => {
                      const pe = grades.gpt?.participant_engagement || grades.claude?.participant_engagement || grades.gemini?.participant_engagement;
                      if (!pe) return null;
                      return (
                        <div>
                          {sectionHeader('Participant Engagement')}
                          <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
                              <span style={{ fontSize: '0.75rem', fontWeight: 500 }}>Overall</span>
                              <span style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', fontWeight: 300 }}>{pe.overall}/10</span>
                            </div>
                            {pe.interaction_stats && (
                              <div style={{ display: 'flex', gap: 16, marginBottom: 12, fontSize: '0.72rem', color: 'var(--text-mid)' }}>
                                {pe.interaction_stats.avg_response_words != null && <span>Avg words: {pe.interaction_stats.avg_response_words}</span>}
                                {pe.interaction_stats.short_response_pct != null && <span>Short responses: {pe.interaction_stats.short_response_pct}%</span>}
                                {pe.interaction_stats.noncommittal_count != null && <span>Noncommittal: {pe.interaction_stats.noncommittal_count}</span>}
                              </div>
                            )}
                            {pe.dimensions && (
                              <div style={{ display: 'grid', gap: 10 }}>
                                {Object.entries(pe.dimensions).map(([key, dim]) => {
                                  if (dim?.score == null) return null;
                                  const pct = (dim.score / 10) * 100;
                                  const color = pct >= 70 ? '#059669' : pct >= 50 ? '#d97706' : '#dc2626';
                                  return (
                                    <div key={key}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', marginBottom: 4, gap: 8 }}>
                                        <span style={{ color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{dimLabel(key)}</span>
                                        <span style={{ color, fontWeight: 500, minWidth: 36, textAlign: 'right', flexShrink: 0 }}>{dim.score}/10</span>
                                      </div>
                                      <div style={{ height: 5, background: 'var(--border)', borderRadius: 3 }}>
                                        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 3, transition: 'width 0.3s ease' }} />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                            {pe.observations && <p style={{ fontSize: '0.72rem', color: 'var(--text-mid)', marginTop: 8, margin: '8px 0 0' }}>{pe.observations}</p>}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Session Effectiveness */}
                    {grades && (() => {
                      const se = grades.gpt?.session_effectiveness || grades.claude?.session_effectiveness || grades.gemini?.session_effectiveness;
                      if (!se) return null;
                      return (
                        <div>
                          {sectionHeader('Session Effectiveness')}
                          <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
                              <span style={{ fontSize: '0.72rem', fontWeight: 500 }}>Overall</span>
                              <span style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', fontWeight: 300 }}>{se.overall}/10</span>
                            </div>
                            {se.dimensions && (
                              <div style={{ display: 'grid', gap: 10 }}>
                                {Object.entries(se.dimensions).map(([key, dim]) => {
                                  if (dim?.score == null) return null;
                                  const pct = (dim.score / 10) * 100;
                                  const color = pct >= 70 ? '#059669' : pct >= 50 ? '#d97706' : '#dc2626';
                                  return (
                                    <div key={key}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', marginBottom: 4, gap: 8 }}>
                                        <span style={{ color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{dimLabel(key)}</span>
                                        <span style={{ color, fontWeight: 500, minWidth: 36, textAlign: 'right', flexShrink: 0 }}>{dim.score}/10</span>
                                      </div>
                                      <div style={{ height: 6, background: 'var(--border)', borderRadius: 3 }}>
                                        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 3, transition: 'width 0.3s ease' }} />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                            {se.observations && <p style={{ fontSize: '0.75rem', color: 'var(--text-mid)', marginTop: 8, margin: '8px 0 0' }}>{se.observations}</p>}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Expert Methodologies Applied */}
                    {grades && (() => {
                      const ce = grades.gpt?.coach_excellence || grades.claude?.coach_excellence || grades.gemini?.coach_excellence;
                      const methodologies = ce?.expert_methodologies_applied;
                      if (!methodologies?.length) return null;
                      return (
                        <div>
                          {sectionHeader('Expert Methodologies Applied')}
                          <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}>
                            {methodologies.map((m, i) => (
                              <div key={i} style={{ fontSize: '0.78rem', marginBottom: i < methodologies.length - 1 ? 8 : 0, padding: '8px 12px', background: 'var(--bg)', borderRadius: 6, border: '1px solid var(--border)' }}>
                                {typeof m === 'string' ? m : m.name || m.methodology || m.expert || JSON.stringify(m)}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Alternative coaching responses */}
                    {grades && (() => {
                      const ce = grades.gpt?.coach_excellence || grades.claude?.coach_excellence || grades.gemini?.coach_excellence;
                      const alternatives = ce?.alternative_coaching_responses;
                      if (!alternatives?.length) return null;
                      return (
                        <div>
                          {sectionHeader('Alternative Coaching Responses')}
                          <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8 }}>
                            {alternatives.map((a, i) => (
                              <div key={i} style={{ fontSize: '0.78rem', marginBottom: i < alternatives.length - 1 ? 8 : 0, padding: '8px 12px', background: 'var(--bg)', borderRadius: 6, border: '1px solid var(--border)', lineHeight: 1.5 }}>
                                {typeof a === 'string' ? a : a.suggestion || a.response || JSON.stringify(a)}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* User feedback */}
                    {s.session_helpful != null && (
                      <div>
                        {sectionHeader('Your Feedback')}
                        <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8, fontSize: '0.85rem' }}>
                          {s.session_helpful === true ? '👍 Helpful' : s.session_helpful === false ? '👎 Not helpful' : s.session_helpful}
                        </div>
                      </div>
                    )}

                    {/* Commitment */}
                    {s.commitment_made && (
                      <div>
                        {sectionHeader('Commitment Made')}
                        <div style={{ padding: '12px 16px', background: '#f0fdf4', borderRadius: 8, fontSize: '0.85rem', color: '#065f46', border: '1px solid #bbf7d0' }}>
                          ✓ {s.commitment_made}
                        </div>
                      </div>
                    )}

                    {/* Discovery insight */}
                    {s.discovery_insight && (
                      <div>
                        {sectionHeader('Discovery Insight')}
                        <div style={{ padding: '12px 16px', background: 'var(--accent)', borderRadius: 8, fontSize: '0.85rem', lineHeight: 1.6 }}>
                          {(() => {
                            try {
                              const di = typeof s.discovery_insight === 'string' && s.discovery_insight.startsWith('{') ? JSON.parse(s.discovery_insight) : null;
                              if (di?.extracted_insights) {
                                return di.extracted_insights.map((ins, i) => (
                                  <div key={i} style={{ marginBottom: 8 }}>
                                    <div>{ins.content}</div>
                                    {ins.evidence && <div style={{ fontSize: '0.75rem', color: 'var(--text-mid)', fontStyle: 'italic', marginTop: 4 }}>{ins.evidence}</div>}
                                  </div>
                                ));
                              }
                              return s.discovery_insight;
                            } catch { return s.discovery_insight; }
                          })()}
                        </div>
                      </div>
                    )}

                    {/* Transcript */}
                    {sectionHeader('Transcript')}
                    {loadingTranscript ? (
                      <div style={{ textAlign: 'center', padding: 16 }}><div className="loading-spinner" style={{ width: 20, height: 20 }} /></div>
                    ) : transcript.length === 0 ? (
                      <p style={{ fontSize: '0.82rem', color: 'var(--text-mid)', fontStyle: 'italic' }}>No transcript available for this session.</p>
                    ) : (
                      <div style={{ display: 'grid', gap: 8, maxHeight: 600, overflowY: 'auto', padding: '4px 0' }}>
                        {transcript.map((msg, i) => (
                          <div key={i} style={{
                            padding: '10px 14px', borderRadius: 10,
                            background: msg.role === 'assistant' || msg.role === 'coach' ? 'var(--accent)' : 'transparent',
                            border: msg.role === 'user' ? '1px solid var(--border)' : 'none',
                          }}>
                            <div style={{ fontSize: '0.6rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>
                              {msg.role === 'assistant' || msg.role === 'coach' ? '🎯 Coach' : '💬 You'}
                            </div>
                            <div style={{ fontSize: '0.85rem', lineHeight: 1.6, color: 'var(--text)' }}>{msg.content}</div>
                          </div>
                        ))}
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
