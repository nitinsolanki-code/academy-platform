import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

const PLAY_LOOP = [
  { letter: 'P', word: 'Pause', desc: 'Notice the situation and your feelings. Orient attention.' },
  { letter: 'L', word: 'Look', desc: 'Separate facts, interpretations, emotions, and uncertainty.' },
  { letter: 'A', word: 'Act', desc: 'Choose one next move aligned with values and reality.' },
  { letter: 'Y', word: 'Yield', desc: 'Accept outcomes you cannot control. Review, adapt, move forward.' },
];

export default function CoachingToday() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const [coachingProfile, setCoachingProfile] = useState(null);
  const [morningCheckin, setMorningCheckin] = useState(null);
  const [eveningCheckin, setEveningCheckin] = useState(null);
  const [activeCommitments, setActiveCommitments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkinForm, setCheckinForm] = useState({ type: null });
  const [saving, setSaving] = useState(false);

  const today = new Date().toISOString().split('T')[0];
  const hour = new Date().getHours();
  const isEvening = hour >= 17;

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [profileRes, morningRes, eveningRes, commitmentsRes] = await Promise.all([
      supabase.from('coaching_profiles').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('daily_checkins').select('*').eq('user_id', user.id).eq('checkin_date', today).eq('checkin_type', 'morning').maybeSingle(),
      supabase.from('daily_checkins').select('*').eq('user_id', user.id).eq('checkin_date', today).eq('checkin_type', 'evening').maybeSingle(),
      supabase.from('commitments').select('*').eq('user_id', user.id).in('status', ['planned', 'in_progress']).order('created_at', { ascending: false }).limit(5),
    ]);

    setCoachingProfile(profileRes.data);
    setMorningCheckin(morningRes.data);
    setEveningCheckin(eveningRes.data);
    setActiveCommitments(commitmentsRes.data || []);
    setLoading(false);
  };

  const startCheckin = (type) => {
    setCheckinForm({
      type,
      feeling: '',
      energy_level: 7,
      todays_intention: '',
      obstacle_anticipated: '',
      if_then_plan: '',
      evening_win: '',
      evening_learning: '',
      evening_self_treatment: '',
      evening_gratitude: '',
    });
  };

  const saveCheckin = async () => {
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    const payload = {
      user_id: user.id,
      checkin_date: today,
      checkin_type: checkinForm.type,
      feeling: checkinForm.feeling,
      energy_level: checkinForm.energy_level,
    };

    if (checkinForm.type === 'morning') {
      payload.todays_intention = checkinForm.todays_intention;
      payload.obstacle_anticipated = checkinForm.obstacle_anticipated;
      payload.if_then_plan = checkinForm.if_then_plan;
    } else {
      payload.evening_win = checkinForm.evening_win;
      payload.evening_learning = checkinForm.evening_learning;
      payload.evening_self_treatment = checkinForm.evening_self_treatment;
      payload.evening_gratitude = checkinForm.evening_gratitude;
    }

    const { error } = await supabase.from('daily_checkins').upsert(payload, {
      onConflict: 'user_id,checkin_date,checkin_type'
    });

    if (!error) {
      setCheckinForm({ type: null });
      fetchData();
    }
    setSaving(false);
  };

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const firstName = profile?.display_name?.split(' ')[0] || 'there';
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <Layout userName={profile?.display_name} backTo="/" backLabel="Home">
      {/* Header */}
      <h1 className="page-title" style={{ fontWeight: 300, fontSize: '1.8rem' }}>
        {greeting}, <em>{firstName}</em>.
      </h1>

      {coachingProfile?.north_star && (
        <p style={{
          fontFamily: 'var(--font-serif)', fontSize: '0.95rem', fontWeight: 300,
          color: 'var(--text-mid)', fontStyle: 'italic', marginBottom: 32, lineHeight: 1.6
        }}>
          {coachingProfile.north_star}
        </p>
      )}

      {/* PLAY Loop Card */}
      <div className="card" style={{ background: 'var(--text)', color: 'var(--bg)', padding: '28px 32px', marginBottom: 24 }}>
        <div className="eyebrow" style={{ color: 'rgba(252,250,247,0.5)', marginBottom: 16 }}>The PLAY Loop</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
          {PLAY_LOOP.map(p => (
            <div key={p.letter}>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.8rem', fontWeight: 300, marginBottom: 4 }}>{p.letter}</div>
              <div style={{ fontSize: '0.72rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', marginBottom: 6 }}>{p.word}</div>
              <div style={{ fontSize: '0.75rem', fontWeight: 300, opacity: 0.7, lineHeight: 1.4 }}>{p.desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Morning / Evening Check-in */}
      {checkinForm.type ? (
        <div className="card" style={{ borderLeft: '3px solid var(--text)', marginBottom: 24 }}>
          <div className="eyebrow" style={{ marginBottom: 16 }}>
            {checkinForm.type === 'morning' ? '☀️ Morning Check-in' : '🌙 Evening Reflection'}
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label">How are you feeling right now?</label>
            <textarea className="form-textarea" rows={2} placeholder="Be honest, not evaluative..."
              value={checkinForm.feeling} onChange={e => setCheckinForm(f => ({ ...f, feeling: e.target.value }))} />
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label">Energy level (1–10)</label>
            <input type="range" min="1" max="10" value={checkinForm.energy_level}
              onChange={e => setCheckinForm(f => ({ ...f, energy_level: parseInt(e.target.value) }))}
              style={{ width: '100%' }} />
            <div style={{ textAlign: 'center', fontSize: '1.2rem', fontFamily: 'var(--font-serif)' }}>{checkinForm.energy_level}</div>
          </div>

          {checkinForm.type === 'morning' ? (
            <>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">Today's one meaningful action</label>
                <textarea className="form-textarea" rows={2} placeholder="What is the one thing that would make today worthwhile?"
                  value={checkinForm.todays_intention} onChange={e => setCheckinForm(f => ({ ...f, todays_intention: e.target.value }))} />
              </div>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">Possible obstacle</label>
                <textarea className="form-textarea" rows={2} placeholder="What might get in the way?"
                  value={checkinForm.obstacle_anticipated} onChange={e => setCheckinForm(f => ({ ...f, obstacle_anticipated: e.target.value }))} />
              </div>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">If that happens, I will...</label>
                <textarea className="form-textarea" rows={2} placeholder="Your if-then plan"
                  value={checkinForm.if_then_plan} onChange={e => setCheckinForm(f => ({ ...f, if_then_plan: e.target.value }))} />
              </div>
            </>
          ) : (
            <>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">Today's small win</label>
                <textarea className="form-textarea" rows={2} placeholder="What went well, however small?"
                  value={checkinForm.evening_win} onChange={e => setCheckinForm(f => ({ ...f, evening_win: e.target.value }))} />
              </div>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">What did I learn?</label>
                <textarea className="form-textarea" rows={2} placeholder="Something I noticed about myself..."
                  value={checkinForm.evening_learning} onChange={e => setCheckinForm(f => ({ ...f, evening_learning: e.target.value }))} />
              </div>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">How did I treat myself today?</label>
                <textarea className="form-textarea" rows={2} placeholder="Was I harsh or compassionate with myself?"
                  value={checkinForm.evening_self_treatment} onChange={e => setCheckinForm(f => ({ ...f, evening_self_treatment: e.target.value }))} />
              </div>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">One thing I appreciate today</label>
                <textarea className="form-textarea" rows={2} placeholder="Independent of achievement..."
                  value={checkinForm.evening_gratitude} onChange={e => setCheckinForm(f => ({ ...f, evening_gratitude: e.target.value }))} />
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: 12 }}>
            <button className="btn-primary" onClick={saveCheckin} disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
            <button className="btn-secondary" onClick={() => setCheckinForm({ type: null })}>Cancel</button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
          {!morningCheckin && (
            <button className="btn-primary" onClick={() => startCheckin('morning')} style={{ flex: 1 }}>
              ☀️ Morning Check-in
            </button>
          )}
          {morningCheckin && !isEvening && (
            <div className="card" style={{ flex: 1, padding: '16px 20px' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8 }}>Today's intention</div>
              <p style={{ fontSize: '0.9rem', fontWeight: 300, margin: 0 }}>{morningCheckin.todays_intention || 'Set this morning'}</p>
            </div>
          )}
          {isEvening && !eveningCheckin && (
            <button className="btn-primary" onClick={() => startCheckin('evening')} style={{ flex: 1 }}>
              🌙 Evening Reflection
            </button>
          )}
          {eveningCheckin && (
            <div className="card" style={{ flex: 1, padding: '16px 20px' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--success)', marginBottom: 8 }}>✓ Day complete</div>
              <p style={{ fontSize: '0.9rem', fontWeight: 300, margin: 0 }}>{eveningCheckin.evening_win || 'Reflected'}</p>
            </div>
          )}
        </div>
      )}

      {/* Talk to Coach */}
      <div className="card" style={{ cursor: 'pointer', borderLeft: '3px solid var(--text)', marginBottom: 24 }}
        onClick={() => navigate('/coaching/chat')}>
        <div className="eyebrow" style={{ marginBottom: 8 }}>AI Coach</div>
        <h2 className="card-title" style={{ fontSize: '1.2rem' }}>Talk to my coach</h2>
        <p className="card-meta">A difficult situation, a decision, a recurring reaction, or a weekly review.</p>
      </div>

      {/* Active Commitments */}
      {activeCommitments.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>Active Commitments</div>
          {activeCommitments.map(c => (
            <div key={c.id} className="card" style={{ padding: '16px 20px', marginBottom: 8, cursor: 'pointer' }}
              onClick={() => navigate('/coaching/commitments')}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 400 }}>{c.title}</span>
                <span className={`badge ${c.status === 'in_progress' ? 'badge-active' : ''}`} style={{ fontSize: '0.6rem' }}>
                  {c.status.replace('_', ' ')}
                </span>
              </div>
              {c.life_area && <div style={{ fontSize: '0.75rem', color: 'var(--text-mid)', marginTop: 4 }}>{c.life_area}</div>}
            </div>
          ))}
        </div>
      )}

      {/* Quick Links */}
      <div className="eyebrow" style={{ marginBottom: 12 }}>My Tools</div>
      <div className="card" style={{ padding: 0 }}>
        {[
          { label: 'Belief Register', path: '/coaching/beliefs', icon: '🔍' },
          { label: 'Experience Journal', path: '/coaching/journal', icon: '📓' },
          { label: 'Commitments', path: '/coaching/commitments', icon: '🎯' },
          { label: 'My Life', path: '/coaching/profile', icon: '🧭' },
          { label: 'Weekly Review', path: '/coaching/review', icon: '📊' },
        ].map((item, i) => (
          <div key={item.path}
            className="doc-item"
            style={{
              padding: '16px 24px', cursor: 'pointer',
              borderBottom: i < 4 ? '1px solid rgba(26, 28, 30, 0.06)' : 'none',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center'
            }}
            onClick={() => navigate(item.path)}>
            <span className="doc-name">{item.icon} {item.label}</span>
            <span className="doc-action">→</span>
          </div>
        ))}
      </div>
    </Layout>
  );
}
