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

  if (loading) return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;

  return (
    <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Today">
      <h1 className="page-title" style={{ fontWeight: 300, marginBottom: 8 }}>Session History</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        {sessions.length} session{sessions.length !== 1 ? 's' : ''} recorded
      </p>

      {sessions.length === 0 ? (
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
          {sessions.map((s) => {
            const isExpanded = expandedId === s.id;
            const ctx = s.coaching_context;
            return (
              <div key={s.id} className="card" style={{
                borderLeft: isExpanded ? '3px solid var(--text)' : '3px solid transparent',
                transition: 'border-color 0.2s',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', cursor: 'pointer' }}
                  onClick={() => loadTranscript(s.id)}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '0.95rem', fontWeight: 400, marginBottom: 4 }}>
                      {s.focus || 'Session ' + (s.session_number || '')}
                    </div>
                    <div style={{ display: 'flex', gap: 12, fontSize: '0.75rem', color: 'var(--text-mid)', flexWrap: 'wrap' }}>
                      <span>{formatDate(s.session_date)}</span>
                      <span>{formatTime(s.session_date)}</span>
                      {formatDuration(ctx) && <span>{formatDuration(ctx)}</span>}
                      {formatProvider(ctx) && (
                        <span style={{ padding: '1px 6px', borderRadius: 3, fontSize: '0.65rem', background: 'var(--accent)', fontWeight: 500 }}>
                          {formatProvider(ctx)}
                        </span>
                      )}
                      {s.session_status === 'test' && (
                        <span style={{ padding: '1px 6px', borderRadius: 3, fontSize: '0.65rem', background: '#fef3c7', color: '#92400e', fontWeight: 500 }}>
                          Test
                        </span>
                      )}
                      {s.quality_rating && (() => {
                        let gptScore = null, claudeScore = null, geminiScore = null;
                        try {
                          const notes = JSON.parse(s.quality_notes || '{}');
                          gptScore = notes.gpt?.overall;
                          claudeScore = notes.claude?.overall;
                          geminiScore = notes.gemini?.overall;
                        } catch {}
                        return gptScore || claudeScore ? (
                          <span style={{ padding: '1px 6px', borderRadius: 3, fontSize: '0.65rem', background: '#d1fae5', color: '#065f46', fontWeight: 500 }}>
                            {gptScore && `GPT: ${gptScore}`}{gptScore && claudeScore && ' · '}{claudeScore && `Claude: ${claudeScore}`} · Avg: {s.quality_rating * 10}
                          </span>
                        ) : (
                          <span style={{ padding: '1px 6px', borderRadius: 3, fontSize: '0.65rem', background: '#d1fae5', color: '#065f46', fontWeight: 500 }}>
                            Quality: {s.quality_rating * 10}/100
                          </span>
                        );
                      })()}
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

                {s.summary && (
                  <div style={{ marginTop: 12, fontSize: '0.85rem', color: 'var(--text)', lineHeight: 1.6, fontStyle: 'italic' }}>
                    {s.summary}
                  </div>
                )}

                {s.takeaways && Array.isArray(s.takeaways) && s.takeaways.length > 0 && (
                  <div style={{ marginTop: 12 }}>
                    <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 6 }}>
                      Key Takeaways
                    </div>
                    {s.takeaways.map((t, i) => (
                      <div key={i} style={{ fontSize: '0.82rem', color: 'var(--text)', padding: '4px 0', display: 'flex', gap: 8 }}>
                        <span style={{ color: 'var(--text-mid)' }}>&#8226;</span>
                        <span>{typeof t === 'string' ? t : t.text || JSON.stringify(t)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {isExpanded && (
                  <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
                    <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 12 }}>
                      Transcript
                    </div>
                    {loadingTranscript ? (
                      <div style={{ textAlign: 'center', padding: 16 }}><div className="loading-spinner" style={{ width: 20, height: 20 }} /></div>
                    ) : transcript.length === 0 ? (
                      <p style={{ fontSize: '0.82rem', color: 'var(--text-mid)', fontStyle: 'italic' }}>No transcript available for this session.</p>
                    ) : (
                      <div style={{ display: 'grid', gap: 8, maxHeight: 400, overflowY: 'auto' }}>
                        {transcript.map((msg, i) => (
                          <div key={i} style={{
                            padding: '8px 12px', borderRadius: 8,
                            background: msg.role === 'assistant' || msg.role === 'coach' ? 'var(--accent)' : 'var(--bg)',
                            border: msg.role === 'user' ? '1px solid var(--border)' : 'none',
                          }}>
                            <div style={{ fontSize: '0.6rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>
                              {msg.role === 'assistant' || msg.role === 'coach' ? 'Coach' : 'You'}
                            </div>
                            <div style={{ fontSize: '0.82rem', lineHeight: 1.5, color: 'var(--text)' }}>{msg.content}</div>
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
