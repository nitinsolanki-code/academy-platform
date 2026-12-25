import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

const STYLES = [
  { value: 'adaptive', label: 'Adaptive' },
  { value: 'transformational', label: 'Transformational' },
  { value: 'performance', label: 'Performance' },
  { value: 'spiritual', label: 'Spiritual' },
  { value: 'executive', label: 'Executive' },
  { value: 'relationship', label: 'Relationship' },
];
const INTENSITIES = [
  { value: 'gentle', label: 'Gentle' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'challenging', label: 'Challenging' },
];
const MODELS = [
  { value: 'gpt-6.2-sol', label: 'GPT-6.2 Sol' },
  { value: 'claude-sonnet-5-6', label: 'Claude Sonnet 5.6' },
  { value: 'gemini-4-carbon', label: 'Gemini 4 Carbon' },
];

const inputStyle = {
  border: '1px solid var(--border)', padding: '10px 14px', borderRadius: 8,
  width: '100%', fontSize: '0.85rem', fontFamily: 'var(--font-sans)',
  background: 'var(--bg)', color: 'var(--text)', boxSizing: 'border-box',
};
const labelStyle = {
  fontSize: '0.7rem', fontWeight: 500, color: 'var(--text-mid)',
  marginBottom: 4, display: 'block',
};

export default function MyCoach() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [edits, setEdits] = useState({});
  const [saving, setSaving] = useState({});
  const [saved, setSaved] = useState({});
  const [errors, setErrors] = useState({});
  const [expanded, setExpanded] = useState({});

  useEffect(() => {
    supabase.from('coaching_programs')
      .select('*')
      .order('slug')
      .then(({ data }) => {
        setPrograms(data || []);
        setLoading(false);
      });
  }, []);

  const getField = (progId, field, fallback) => {
    if (edits[progId] && edits[progId][field] !== undefined) return edits[progId][field];
    return fallback || '';
  };

  const setField = (progId, field, value) => {
    setEdits(prev => ({
      ...prev,
      [progId]: { ...prev[progId], [field]: value },
    }));
    setSaved(prev => ({ ...prev, [progId]: false }));
  };

  const handleSave = async (prog) => {
    const progEdits = edits[prog.id];
    if (!progEdits) return;

    setSaving(prev => ({ ...prev, [prog.id]: true }));
    setErrors(prev => ({ ...prev, [prog.id]: null }));

    const updates = {};
    if (progEdits.coach_name !== undefined) updates.coach_name = progEdits.coach_name;
    if (progEdits.coach_personality !== undefined) updates.coach_personality = progEdits.coach_personality;
    if (progEdits.coach_style !== undefined) updates.coach_style = progEdits.coach_style;
    if (progEdits.coach_intensity !== undefined) updates.coach_intensity = progEdits.coach_intensity;
    if (progEdits.coach_model !== undefined) updates.coach_model = progEdits.coach_model;
    if (progEdits.coach_voice_id !== undefined) updates.coach_voice_id = progEdits.coach_voice_id;

    if (Object.keys(updates).length === 0) {
      setSaving(prev => ({ ...prev, [prog.id]: false }));
      return;
    }

    const { error } = await supabase
      .from('coaching_programs')
      .update(updates)
      .eq('id', prog.id);

    setSaving(prev => ({ ...prev, [prog.id]: false }));

    if (error) {
      setErrors(prev => ({ ...prev, [prog.id]: error.message }));
    } else {
      setSaved(prev => ({ ...prev, [prog.id]: true }));
      setPrograms(prev => prev.map(p =>
        p.id === prog.id ? { ...p, ...updates } : p
      ));
      setTimeout(() => setSaved(prev => ({ ...prev, [prog.id]: false })), 3000);
    }
  };

  const hasChanges = (progId) => {
    return edits[progId] && Object.keys(edits[progId]).length > 0 && !saved[progId];
  };

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const activePrograms = programs.filter(p => p.status === 'active');
  const otherPrograms = programs.filter(p => p.status !== 'active');

  const CoachEditor = ({ prog, featured }) => {
    const isExpanded = featured || expanded[prog.id];

    return (
      <div className="card" style={{
        borderLeft: featured ? '3px solid var(--accent)' : '1px solid var(--border)',
        marginBottom: 16,
        padding: 0,
        overflow: 'hidden',
      }}>
        <div
          style={{
            padding: '20px 32px',
            cursor: featured ? 'default' : 'pointer',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            transition: 'background 0.15s ease',
          }}
          onClick={() => !featured && setExpanded(prev => ({ ...prev, [prog.id]: !prev[prog.id] }))}
          onMouseEnter={e => !featured && (e.currentTarget.style.background = 'rgba(26, 28, 30, 0.015)')}
          onMouseLeave={e => !featured && (e.currentTarget.style.background = '')}
        >
          <div>
            <h2 style={{
              fontFamily: 'var(--font-serif)',
              fontSize: featured ? '1.3rem' : '1.05rem',
              fontWeight: 400,
              margin: '0 0 2px 0',
            }}>
              {prog.coach_name || 'Coach'}
            </h2>
            <p style={{ fontSize: '0.72rem', color: 'var(--text-mid)', margin: 0 }}>
              {prog.name}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span className={`badge ${prog.status === 'active' ? 'badge-active' : ''}`}
              style={{ fontSize: '0.6rem' }}>
              {prog.status === 'active' ? 'Active' : 'Available'}
            </span>
            {!featured && (
              <span style={{ fontSize: '1rem', color: 'var(--text-light)', transition: 'transform 0.2s',
                transform: isExpanded ? 'rotate(90deg)' : 'none' }}>
                &#8250;
              </span>
            )}
          </div>
        </div>

        {isExpanded && (
          <div style={{ padding: '0 32px 24px', borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 24px', marginTop: 20 }}>
              <div>
                <label style={labelStyle}>Coach Name</label>
                <input
                  type="text"
                  value={getField(prog.id, 'coach_name', prog.coach_name)}
                  onChange={e => setField(prog.id, 'coach_name', e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Personality</label>
                <input
                  type="text"
                  value={getField(prog.id, 'coach_personality', prog.coach_personality)}
                  onChange={e => setField(prog.id, 'coach_personality', e.target.value)}
                  style={inputStyle}
                  placeholder="e.g. Warm, perceptive, empowering"
                />
              </div>
              <div>
                <label style={labelStyle}>Style</label>
                <select
                  value={(getField(prog.id, 'coach_style', prog.coach_style) || 'adaptive').toLowerCase()}
                  onChange={e => setField(prog.id, 'coach_style', e.target.value)}
                  style={inputStyle}
                >
                  {STYLES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Intensity</label>
                <select
                  value={(getField(prog.id, 'coach_intensity', prog.coach_intensity) || 'balanced').toLowerCase()}
                  onChange={e => setField(prog.id, 'coach_intensity', e.target.value)}
                  style={inputStyle}
                >
                  {INTENSITIES.map(i => <option key={i.value} value={i.value}>{i.label}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Reasoning Model</label>
                <select
                  value={getField(prog.id, 'coach_model', prog.coach_model) || 'gpt-6.2-sol'}
                  onChange={e => setField(prog.id, 'coach_model', e.target.value)}
                  style={inputStyle}
                >
                  {MODELS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Voice</label>
                <select
                  value={getField(prog.id, 'coach_voice_id', prog.coach_voice_id) || ''}
                  onChange={e => setField(prog.id, 'coach_voice_id', e.target.value)}
                  style={inputStyle}
                >
                  <option value="">Default (Rachel)</option>
                  <option value="JBFqnCBsd6RMkjVDRZzb">Rachel — Calm, professional</option>
                  <option value="EXAVITQu4vr4xnSDxMaL">Sarah — Warm, conversational</option>
                  <option value="pNInz6obpgDQGcFmaJgB">Adam — Deep, authoritative</option>
                  <option value="yoZ06aMxZJJ28mfd3POQ">Sam — Casual, friendly</option>
                  <option value="onwK4e9ZLuTAKqWW03F9">Daniel — British, articulate</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 20 }}>
              <button
                className="btn-secondary"
                onClick={() => handleSave(prog)}
                disabled={saving[prog.id] || !hasChanges(prog.id)}
                style={{
                  padding: '10px 24px', fontSize: '0.72rem',
                  opacity: (saving[prog.id] || !hasChanges(prog.id)) ? 0.5 : 1,
                }}
              >
                {saving[prog.id] ? 'Saving...' : saved[prog.id] ? 'Saved' : 'Save Changes'}
              </button>
              {saved[prog.id] && (
                <span style={{ fontSize: '0.75rem', color: '#4a8c5c' }}>Changes saved</span>
              )}
              {errors[prog.id] && (
                <span style={{ fontSize: '0.75rem', color: '#c44' }}>{errors[prog.id]}</span>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <Layout userName={profile?.display_name}>
      <button className="btn-secondary" onClick={() => navigate('/coaching')}
        style={{ marginBottom: 24, padding: '6px 14px', fontSize: '0.65rem' }}>
        &larr; Back
      </button>

      <h1 className="page-title" style={{ fontWeight: 300 }}>My Coaches</h1>
      <p className="page-subtitle" style={{ marginBottom: 32 }}>
        Configure your specialist AI coaches — personality, style and intensity for each program.
      </p>

      {activePrograms.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginBottom: 16 }}>Active Coaches</div>
          {activePrograms.map(p => <CoachEditor key={p.id} prog={p} featured />)}
        </>
      )}

      {otherPrograms.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginTop: 32, marginBottom: 16 }}>Available Coaches</div>
          {otherPrograms.map(p => <CoachEditor key={p.id} prog={p} />)}
        </>
      )}

      {programs.length === 0 && (
        <div className="empty-state">
          <h3>No coaches configured</h3>
          <p>Activate a program to meet your coach.</p>
        </div>
      )}
    </Layout>
  );
}
