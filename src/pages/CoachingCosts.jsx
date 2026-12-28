import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function CoachingCosts() {
  const { profile } = useUser();
  const [usage, setUsage] = useState([]);
  const [sessions, setSessions] = useState({});
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('month');

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const [usageRes, sessionsRes] = await Promise.all([
        supabase.from('coaching_usage').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(500),
        supabase.from('coaching_sessions').select('id, session_category, session_status, coaching_context, summary, quality_rating, focus').eq('user_id', user.id),
      ]);
      setUsage(usageRes.data || []);
      // Index sessions by ID for quick lookup
      const sessMap = {};
      (sessionsRes.data || []).forEach(s => { sessMap[s.id] = s; });
      setSessions(sessMap);
      setLoading(false);
    };
    load();
  }, []);

  if (loading) return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;

  const now = new Date();
  const periodStart = new Date(now);
  if (period === 'week') periodStart.setDate(now.getDate() - 7);
  else if (period === 'month') periodStart.setMonth(now.getMonth() - 1);
  else if (period === 'quarter') periodStart.setMonth(now.getMonth() - 3);
  else periodStart.setFullYear(now.getFullYear() - 1);

  const filtered = usage.filter(u => new Date(u.created_at) >= periodStart);

  const totalCost = filtered.reduce((s, u) => s + (parseFloat(u.estimated_cost_usd) || 0), 0);
  const totalInputTokens = filtered.reduce((s, u) => s + (u.input_tokens || 0), 0);
  const totalOutputTokens = filtered.reduce((s, u) => s + (u.output_tokens || 0), 0);
  const totalCalls = filtered.length;

  // Group by day
  const byDay = {};
  filtered.forEach(u => {
    const day = new Date(u.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (!byDay[day]) byDay[day] = { cost: 0, calls: 0 };
    byDay[day].cost += parseFloat(u.estimated_cost_usd) || 0;
    byDay[day].calls += 1;
  });

  // Group by provider
  const byProvider = {};
  filtered.forEach(u => {
    const p = u.provider || 'unknown';
    if (!byProvider[p]) byProvider[p] = { cost: 0, calls: 0, tokens: 0, model: '' };
    byProvider[p].cost += parseFloat(u.estimated_cost_usd) || 0;
    byProvider[p].calls += 1;
    byProvider[p].tokens += (u.input_tokens || 0) + (u.output_tokens || 0);
    if (u.model) byProvider[p].model = u.model; // keep latest model name
  });

  // Group by session — use session_id if available, else group by 5-minute time windows
  const bySession = {};
  // Build a time-index for session_id lookups: map session_id → earliest timestamp
  const sessionTimestamps = {};
  const sortedFiltered = [...filtered].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

  // First pass: collect all known session_ids and their time ranges
  sortedFiltered.forEach(u => {
    if (u.session_id) {
      const ts = new Date(u.created_at).getTime();
      if (!sessionTimestamps[u.session_id]) sessionTimestamps[u.session_id] = { min: ts, max: ts };
      sessionTimestamps[u.session_id].min = Math.min(sessionTimestamps[u.session_id].min, ts);
      sessionTimestamps[u.session_id].max = Math.max(sessionTimestamps[u.session_id].max, ts);
    }
  });

  sortedFiltered.forEach(u => {
    let sid = u.session_id;
    if (!sid) {
      // Try to match to an existing session by time proximity (5 minutes)
      const ts = new Date(u.created_at).getTime();
      // Check if any known session_id is within 5 minutes
      const matchedSession = Object.entries(sessionTimestamps).find(([, range]) =>
        ts >= range.min - 300000 && ts <= range.max + 300000
      );
      if (matchedSession) {
        sid = matchedSession[0];
      } else {
        // Group orphan records by 5-minute proximity to each other
        const existingKey = Object.keys(bySession).find(k => {
          const group = bySession[k];
          const groupTs = new Date(group.date).getTime();
          return Math.abs(ts - groupTs) < 300000;
        });
        sid = existingKey || `orphan_${ts}`;
      }
    }
    if (!bySession[sid]) bySession[sid] = { cost: 0, calls: 0, date: u.created_at, providers: new Set(), models: new Set(), purpose: u.purpose || '', breakdown: [] };
    bySession[sid].cost += parseFloat(u.estimated_cost_usd) || 0;
    bySession[sid].calls += 1;
    bySession[sid].providers.add(u.provider || 'unknown');
    if (u.model) bySession[sid].models.add(u.model);
    if (u.purpose) bySession[sid].purpose = u.purpose;
    if (new Date(u.created_at) < new Date(bySession[sid].date)) bySession[sid].date = u.created_at;
    bySession[sid].breakdown.push({ provider: u.provider || 'unknown', model: u.model || '', cost: parseFloat(u.estimated_cost_usd) || 0, purpose: u.purpose || '' });
  });

  // Projection
  const daysInPeriod = Math.max(1, (now - periodStart) / 86400000);
  const dailyRate = totalCost / daysInPeriod;
  const monthlyProjection = dailyRate * 30;

  const cardStyle = { padding: '16px 20px', borderRadius: 12, border: '1px solid var(--border)', marginBottom: 12 };
  const labelStyle = { fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8 };
  const statStyle = { fontSize: '1.4rem', fontWeight: 300, fontFamily: 'var(--font-serif)' };
  const btnStyle = { padding: '4px 12px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', fontSize: '0.75rem', cursor: 'pointer' };
  const btnActive = { ...btnStyle, background: 'var(--text)', color: 'var(--bg)' };

  return (
    <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Coaching">
      <h1 style={{ fontFamily: 'var(--font-serif)', fontWeight: 300, fontSize: '1.6rem', margin: '0 0 8px' }}>
        Coaching Costs
      </h1>
      <p style={{ fontSize: '0.8rem', color: 'var(--text-mid)', margin: '0 0 16px' }}>
        API usage and estimated costs for your coaching sessions
      </p>

      {/* Period selector */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {['week', 'month', 'quarter', 'year'].map(p => (
          <button key={p} style={period === p ? btnActive : btnStyle} onClick={() => setPeriod(p)}>
            {p === 'week' ? '7 days' : p === 'month' ? '30 days' : p === 'quarter' ? '90 days' : '1 year'}
          </button>
        ))}
      </div>

      {/* Summary stats */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
        <div style={cardStyle}>
          <div style={labelStyle}>Total Cost</div>
          <div style={statStyle}>${totalCost.toFixed(2)}</div>
        </div>
        <div style={cardStyle}>
          <div style={labelStyle}>API Calls</div>
          <div style={statStyle}>{totalCalls}</div>
        </div>
        <div style={cardStyle}>
          <div style={labelStyle}>Tokens Used</div>
          <div style={statStyle}>{((totalInputTokens + totalOutputTokens) / 1000).toFixed(1)}K</div>
        </div>
        <div style={cardStyle}>
          <div style={labelStyle}>Monthly Projection</div>
          <div style={statStyle}>${monthlyProjection.toFixed(2)}</div>
        </div>
      </div>

      {/* Provider breakdown */}
      {Object.keys(byProvider).length > 0 && (
        <div style={cardStyle}>
          <div style={labelStyle}>By Provider</div>
          <div style={{ display: 'grid', gap: 8 }}>
            {Object.entries(byProvider).sort((a, b) => b[1].cost - a[1].cost).map(([prov, data]) => (
              <div key={prov} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem' }}>
                <span style={{ textTransform: 'capitalize' }}>{prov}</span>
                <span style={{ color: 'var(--text-mid)' }}>
                  {data.calls} calls · {(data.tokens / 1000).toFixed(1)}K tokens · ${data.cost.toFixed(4)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Purpose breakdown */}
      {(() => {
        const byPurpose = {};
        filtered.forEach(u => {
          const p = u.purpose || 'coaching';
          if (!byPurpose[p]) byPurpose[p] = { cost: 0, calls: 0 };
          byPurpose[p].cost += parseFloat(u.estimated_cost_usd) || 0;
          byPurpose[p].calls += 1;
        });
        return Object.keys(byPurpose).length > 1 ? (
          <div style={cardStyle}>
            <div style={labelStyle}>By Purpose</div>
            <div style={{ display: 'grid', gap: 8 }}>
              {Object.entries(byPurpose).sort((a, b) => b[1].cost - a[1].cost).map(([purpose, data]) => (
                <div key={purpose} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem' }}>
                  <span style={{ textTransform: 'capitalize' }}>{purpose}</span>
                  <span style={{ color: 'var(--text-mid)' }}>
                    {data.calls} calls · ${data.cost.toFixed(4)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null;
      })()}

      {/* Test vs Personal sessions */}
      {(() => {
        // Classify sessions using actual session metadata (consistent with Session History)
        const isTestSession = (sid) => {
          if (sid.startsWith('orphan_')) return true;
          const s = sessions[sid];
          if (!s) return false; // unknown session — treat as personal
          if (s.session_category === 'system_evaluation') return true;
          if (s.session_status === 'test') return true;
          const ctx = s.coaching_context;
          const dur = ctx && typeof ctx === 'object' ? ctx.duration : null;
          if (dur === 0 && !s.summary) return true;
          if (!s.quality_rating && !s.summary && dur != null) return true;
          return false;
        };
        const sessionEntries = Object.entries(bySession);
        const testSessions = sessionEntries.filter(([sid]) => isTestSession(sid));
        const personalSessions = sessionEntries.filter(([sid]) => !isTestSession(sid));
        const testCost = testSessions.reduce((s, [, d]) => s + d.cost, 0);
        const personalCost = personalSessions.reduce((s, [, d]) => s + d.cost, 0);
        return (testSessions.length > 0 && personalSessions.length > 0) ? (
          <div style={cardStyle}>
            <div style={labelStyle}>Test vs Personal</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div style={{ padding: '12px 16px', background: '#f0fdf4', borderRadius: 8, border: '1px solid #bbf7d0' }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 600, color: '#065f46', marginBottom: 4 }}>Personal Sessions</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 300, fontFamily: 'var(--font-serif)' }}>${personalCost.toFixed(2)}</div>
                <div style={{ fontSize: '0.72rem', color: '#065f46' }}>{personalSessions.length} sessions</div>
              </div>
              <div style={{ padding: '12px 16px', background: '#fef3c7', borderRadius: 8, border: '1px solid #fde68a' }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 600, color: '#92400e', marginBottom: 4 }}>Test Sessions</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 300, fontFamily: 'var(--font-serif)' }}>${testCost.toFixed(2)}</div>
                <div style={{ fontSize: '0.72rem', color: '#92400e' }}>{testSessions.length} sessions</div>
              </div>
            </div>
          </div>
        ) : null;
      })()}

      {/* Daily breakdown */}
      {Object.keys(byDay).length > 0 && (
        <div style={cardStyle}>
          <div style={labelStyle}>Daily Usage</div>
          <div style={{ maxHeight: 300, overflow: 'auto' }}>
            {Object.entries(byDay).map(([day, data]) => (
              <div key={day} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: '0.82rem' }}>
                <span>{day}</span>
                <span style={{ color: 'var(--text-mid)' }}>{data.calls} calls · ${data.cost.toFixed(4)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Per Session Breakdown */}
      <div style={cardStyle}>
        <div style={labelStyle}>Per Session</div>
        {Object.keys(bySession).length === 0 ? (
          <div style={{ fontSize: '0.82rem', color: 'var(--text-mid)', padding: '8px 0' }}>
            {totalCalls === 0
              ? 'No usage recorded yet — costs are tracked from your next coaching session.'
              : 'Usage records could not be grouped into sessions. Session attribution will improve as new sessions are recorded.'}
          </div>
        ) : (
          <div style={{ maxHeight: 400, overflow: 'auto', display: 'grid', gap: 8 }}>
            {Object.entries(bySession)
              .sort((a, b) => new Date(b[1].date) - new Date(a[1].date))
              .map(([sid, data]) => {
                // Consolidate breakdown by provider
                const providerTotals = {};
                data.breakdown.forEach(b => {
                  const key = b.provider + (b.model ? ` (${b.model})` : '');
                  if (!providerTotals[key]) providerTotals[key] = { cost: 0, count: 0, purpose: b.purpose };
                  providerTotals[key].cost += b.cost;
                  providerTotals[key].count += 1;
                  if (b.purpose) providerTotals[key].purpose = b.purpose;
                });
                return (
                  <div key={sid} style={{
                    padding: '12px 16px', borderRadius: 8, border: '1px solid var(--border)',
                    background: 'var(--accent)', fontSize: '0.82rem',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                      <div>
                        <div style={{ fontWeight: 500 }}>
                          {new Date(data.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                          {' '}
                          <span style={{ color: 'var(--text-mid)', fontWeight: 300 }}>
                            {new Date(data.date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                          </span>
                        </div>
                        {data.purpose && <div style={{ fontSize: '0.72rem', color: 'var(--text-light)', marginTop: 2, textTransform: 'capitalize' }}>{data.purpose}</div>}
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 500, fontSize: '0.9rem' }}>${data.cost.toFixed(4)}</div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-light)' }}>{data.calls} API calls</div>
                      </div>
                    </div>
                    {data.calls > 1 && (
                      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 6, display: 'grid', gap: 2 }}>
                        {Object.entries(providerTotals).map(([key, val]) => (
                          <div key={key} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-mid)' }}>
                            <span style={{ textTransform: 'capitalize' }}>{key}{val.purpose ? ` · ${val.purpose}` : ''}</span>
                            <span>${val.cost.toFixed(4)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* Cost context */}
      <div style={{ textAlign: 'center', paddingTop: 16, fontSize: '0.75rem', color: 'var(--text-mid)' }}>
        Costs are estimated from token counts. Actual API billing may differ slightly.
      </div>
    </Layout>
  );
}
