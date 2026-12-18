import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

const LIFE_AREAS = [
  'Career', 'Finances', 'Physical well-being', 'Mental well-being',
  'Intimate relationship', 'Children', 'Family', 'Friends',
  'Fun and recreation', 'Spirituality', 'Home', 'Automobile',
];

const RATING_OPTIONS = ['Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];

export default function CoachingProfile() {
  const { profile } = useUser();
  const [coachingProfile, setCoachingProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    vision: '', identity_statement: '', north_star: '', purpose: '',
    values: [], life_ratings: {}, transformation_objectives: [], strengths: [],
  });
  const [newValue, setNewValue] = useState('');
  const [newObjective, setNewObjective] = useState('');
  const [newStrength, setNewStrength] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => { fetchProfile(); }, []);

  const fetchProfile = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    const { data } = await supabase.from('coaching_profiles').select('*').eq('user_id', user.id).maybeSingle();
    if (data) {
      setCoachingProfile(data);
      setForm({
        vision: data.vision || '',
        identity_statement: data.identity_statement || '',
        north_star: data.north_star || '',
        purpose: data.purpose || '',
        values: data.values || [],
        life_ratings: data.life_ratings || {},
        transformation_objectives: data.transformation_objectives || [],
        strengths: data.strengths || [],
      });
    }
    setLoading(false);
  };

  const saveProfile = async () => {
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    const payload = { user_id: user.id, ...form, updated_at: new Date().toISOString() };

    if (coachingProfile) {
      await supabase.from('coaching_profiles').update(payload).eq('id', coachingProfile.id);
    } else {
      await supabase.from('coaching_profiles').insert(payload);
    }
    setEditing(false);
    setSaving(false);
    fetchProfile();
  };

  const addToList = (field, value, setter) => {
    if (value.trim()) {
      setForm(f => ({ ...f, [field]: [...(f[field] || []), value.trim()] }));
      setter('');
    }
  };

  const removeFromList = (field, index) => {
    setForm(f => ({ ...f, [field]: f[field].filter((_, i) => i !== index) }));
  };

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  return (
    <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Today">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 className="page-title" style={{ fontWeight: 300 }}>My Life</h1>
        <button className={editing ? 'btn-secondary' : 'btn-primary'}
          style={{ fontSize: '0.7rem', padding: '10px 20px' }}
          onClick={() => editing ? saveProfile() : setEditing(true)}>
          {saving ? 'Saving...' : editing ? 'Save changes' : 'Edit'}
        </button>
      </div>

      {/* Vision & Identity */}
      <div className="card" style={{ borderLeft: '3px solid var(--text)', marginBottom: 24 }}>
        <div className="eyebrow" style={{ marginBottom: 16 }}>Vision & Identity</div>

        <div className="form-group" style={{ marginBottom: 16 }}>
          <label className="form-label" style={{ fontSize: '0.7rem' }}>North Star</label>
          {editing ? (
            <textarea className="form-textarea" rows={2} value={form.north_star}
              placeholder="Your guiding principle..."
              onChange={e => setForm(f => ({ ...f, north_star: e.target.value }))} />
          ) : (
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: '1rem', fontWeight: 300, fontStyle: 'italic', margin: 0 }}>
              {form.north_star || 'Not set yet'}
            </p>
          )}
        </div>

        <div className="form-group" style={{ marginBottom: 16 }}>
          <label className="form-label" style={{ fontSize: '0.7rem' }}>Vision</label>
          {editing ? (
            <textarea className="form-textarea" rows={2} value={form.vision}
              placeholder="I feel..."
              onChange={e => setForm(f => ({ ...f, vision: e.target.value }))} />
          ) : (
            <p style={{ fontSize: '0.95rem', fontWeight: 300, margin: 0 }}>{form.vision || 'Not set yet'}</p>
          )}
        </div>

        <div className="form-group" style={{ marginBottom: 16 }}>
          <label className="form-label" style={{ fontSize: '0.7rem' }}>Identity Aspiration</label>
          {editing ? (
            <input className="form-input" value={form.identity_statement}
              placeholder="I am..."
              onChange={e => setForm(f => ({ ...f, identity_statement: e.target.value }))} />
          ) : (
            <p style={{ fontSize: '0.95rem', fontWeight: 300, margin: 0 }}>{form.identity_statement || 'Not set yet'}</p>
          )}
        </div>

        <div className="form-group">
          <label className="form-label" style={{ fontSize: '0.7rem' }}>Purpose</label>
          {editing ? (
            <textarea className="form-textarea" rows={2} value={form.purpose}
              placeholder="Making a difference in..."
              onChange={e => setForm(f => ({ ...f, purpose: e.target.value }))} />
          ) : (
            <p style={{ fontSize: '0.95rem', fontWeight: 300, margin: 0 }}>{form.purpose || 'Not set yet'}</p>
          )}
        </div>
      </div>

      {/* Values */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="eyebrow" style={{ marginBottom: 12 }}>Core Values</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: editing ? 12 : 0 }}>
          {(form.values || []).map((v, i) => (
            <span key={i} style={{
              padding: '6px 14px', fontSize: '0.8rem', fontWeight: 400,
              background: 'rgba(26, 28, 30, 0.04)', borderRadius: 20,
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              {v}
              {editing && <span style={{ cursor: 'pointer', opacity: 0.5 }} onClick={() => removeFromList('values', i)}>×</span>}
            </span>
          ))}
        </div>
        {editing && (
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="form-input" placeholder="Add a value..." value={newValue}
              onChange={e => setNewValue(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addToList('values', newValue, setNewValue); } }} />
            <button className="btn-secondary" onClick={() => addToList('values', newValue, setNewValue)}>Add</button>
          </div>
        )}
      </div>

      {/* Life Ratings */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="eyebrow" style={{ marginBottom: 16 }}>Life Area Ratings</div>
        {LIFE_AREAS.map(area => (
          <div key={area} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid rgba(26,28,30,0.04)' }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 300 }}>{area}</span>
            {editing ? (
              <select className="form-input" style={{ width: 140, padding: '4px 8px', fontSize: '0.8rem' }}
                value={form.life_ratings[area] || ''}
                onChange={e => setForm(f => ({ ...f, life_ratings: { ...f.life_ratings, [area]: e.target.value } }))}>
                <option value="">—</option>
                {RATING_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            ) : (
              <span style={{
                fontSize: '0.8rem', fontWeight: 400,
                color: form.life_ratings[area] === 'Poor' ? '#D4654A' :
                  form.life_ratings[area] === 'Excellent' ? '#4A7C59' : 'var(--text-mid)',
              }}>
                {form.life_ratings[area] || '—'}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Transformation Objectives */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="eyebrow" style={{ marginBottom: 12 }}>Transformation Objectives</div>
        {(form.transformation_objectives || []).map((obj, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid rgba(26,28,30,0.04)' }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 300 }}>{obj}</span>
            {editing && <span style={{ cursor: 'pointer', opacity: 0.5, fontSize: '0.8rem' }} onClick={() => removeFromList('transformation_objectives', i)}>×</span>}
          </div>
        ))}
        {editing && (
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <input className="form-input" placeholder="Add an objective..." value={newObjective}
              onChange={e => setNewObjective(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addToList('transformation_objectives', newObjective, setNewObjective); } }} />
            <button className="btn-secondary" onClick={() => addToList('transformation_objectives', newObjective, setNewObjective)}>Add</button>
          </div>
        )}
      </div>

      {/* Strengths */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="eyebrow" style={{ marginBottom: 12 }}>My Strengths</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: editing ? 12 : 0 }}>
          {(form.strengths || []).map((s, i) => (
            <span key={i} style={{ padding: '6px 14px', fontSize: '0.8rem', background: 'rgba(74, 124, 89, 0.08)', borderRadius: 20, display: 'flex', alignItems: 'center', gap: 6 }}>
              {s}
              {editing && <span style={{ cursor: 'pointer', opacity: 0.5 }} onClick={() => removeFromList('strengths', i)}>×</span>}
            </span>
          ))}
        </div>
        {editing && (
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="form-input" placeholder="Add a strength..." value={newStrength}
              onChange={e => setNewStrength(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addToList('strengths', newStrength, setNewStrength); } }} />
            <button className="btn-secondary" onClick={() => addToList('strengths', newStrength, setNewStrength)}>Add</button>
          </div>
        )}
      </div>
    </Layout>
  );
}
