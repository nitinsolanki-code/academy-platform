import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function CoachingCosts() {
  const { profile } = useUser();
  const [usage, setUsage] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('month');

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('coaching_usage')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(500);
      setUsage(data || []);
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
    if (!byProvider[p]) byProvider[p] = { cost: 0, calls: 0, tokens: 0 };
    byProvider[p].cost += parseFloat(u.estimated_cost_usd) || 0;
    byProvider[p].calls += 1;
    byProvider[p].tokens += (u.input_tokens || 0) + (u.output_tokens || 0);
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

      {/* Cost context */}
      <div style={{ textAlign: 'center', paddingTop: 16, fontSize: '0.75rem', color: 'var(--text-mid)' }}>
        Costs are estimated from token counts. Actual API billing may differ slightly.
        {totalCalls === 0 && ' No usage recorded yet — costs are tracked from your next coaching session.'}
      </div>
    </Layout>
  );
}
