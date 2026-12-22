import { useState, useEffect } from 'react';
import { supabase } from '../services/supabase';

export default function CoachConfig() {
  const [config, setConfig] = useState({
    ai_provider: 'anthropic',
    ai_model: '',
    voice_provider: 'elevenlabs',
    voice_id: '',
    coaching_intensity: 'challenging',
    default_duration: 25,
    coaching_style: 'adaptive',
  });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error: loadErr } = await supabase.from('coaching_config').select('*').eq('user_id', user.id).maybeSingle();
      if (loadErr) console.error('Failed to load coaching config:', loadErr);
      if (data) {
        setConfig({
          ai_provider: data.ai_provider || 'anthropic',
          ai_model: data.ai_model || '',
          voice_provider: data.voice_provider || 'elevenlabs',
          voice_id: data.voice_id || '',
          coaching_intensity: data.coaching_intensity || 'challenging',
          default_duration: data.default_duration || 25,
          coaching_style: data.coaching_style || 'adaptive',
        });
      }
      setLoading(false);
    };
    load();
  }, []);

  const save = async () => {
    setSaving(true);
    setError(null);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError('Not authenticated'); setSaving(false); return; }

    const { error: saveErr } = await supabase.from('coaching_config').upsert({
      user_id: user.id, ...config, updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });

    setSaving(false);
    if (saveErr) {
      console.error('Failed to save coaching config:', saveErr);
      setError('Save failed: ' + saveErr.message);
    } else {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
  };

  if (loading) return null;

  const selectStyle = {
    width: '100%', padding: '10px 12px', fontSize: '0.85rem',
    border: '1px solid var(--border)', borderRadius: 6,
    background: 'var(--bg)', color: 'var(--text)',
    appearance: 'none', cursor: 'pointer',
  };
  const labelStyle = {
    fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1px',
    textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 6, display: 'block',
  };
  const descStyle = { fontSize: '0.75rem', color: 'var(--text-mid)', marginTop: 4, lineHeight: 1.4 };

  return (
    <div style={{ maxWidth: 480 }}>
      <h3 style={{ fontSize: '1rem', fontWeight: 400, marginBottom: 24 }}>Coach Configuration</h3>
      <div style={{ display: 'grid', gap: 20 }}>
        <div>
          <label style={labelStyle}>AI Provider</label>
          <select style={selectStyle} value={config.ai_provider}
            onChange={e => setConfig(c => ({ ...c, ai_provider: e.target.value, ai_model: '' }))}>
            <option value="anthropic">Anthropic (Claude)</option>
            <option value="openai">OpenAI (GPT)</option>
          </select>
          <div style={descStyle}>Which intelligence powers your coaching sessions</div>
        </div>
        <div>
          <label style={labelStyle}>AI Model</label>
          <select style={selectStyle} value={config.ai_model}
            onChange={e => setConfig(c => ({ ...c, ai_model: e.target.value }))}>
            <option value="">Default</option>
            {config.ai_provider === 'anthropic' ? (
              <><option value="claude-sonnet-4-6">Claude Sonnet 4.6</option><option value="claude-opus-4-6">Claude Opus 4.6</option></>
            ) : (
              <><option value="gpt-5.5">GPT-5.5</option><option value="gpt-5.5-pro">GPT-5.5 Pro</option><option value="gpt-5.4-mini">GPT-5.4 Mini</option></>
            )}
          </select>
          <div style={descStyle}>Leave as default or choose a specific model</div>
        </div>
        <div>
          <label style={labelStyle}>Voice Provider</label>
          <select style={selectStyle} value={config.voice_provider}
            onChange={e => setConfig(c => ({ ...c, voice_provider: e.target.value }))}>
            <option value="elevenlabs">ElevenLabs</option>
            <option value="openai">OpenAI Realtime</option>
          </select>
          <div style={descStyle}>ElevenLabs uses the AI provider above. OpenAI Realtime uses its own GPT model directly.</div>
        </div>
        {config.voice_provider === 'elevenlabs' && (
          <div>
            <label style={labelStyle}>Voice</label>
            <select style={selectStyle} value={config.voice_id}
              onChange={e => setConfig(c => ({ ...c, voice_id: e.target.value }))}>
              <option value="">Default (Adam)</option>
              <option value="pNInz6obpgDQGcFmaJgB">Adam — warm, professional male</option>
              <option value="ErXwobaYiN019PkySvjV">Antoni — calm, articulate male</option>
              <option value="VR6AewLTigWG4xSOukaG">Arnold — deep, authoritative male</option>
              <option value="onwK4e9ZLuTAKqWW03F9">Daniel — composed British male</option>
              <option value="N2lVS1w4EtoT3dr4eOWO">Callum — mature, deliberate male</option>
              <option value="IKne3meq5aSn9XLyUdCD">Charlie — conversational male</option>
              <option value="XB0fDUnXU5powFXDhCwa">Charlotte — clear, professional female</option>
              <option value="EXAVITQu4vr4xnSDxMaL">Sarah — natural, warm female</option>
              <option value="21m00Tcm4TlvDq8ikWAM">Rachel — composed, grounded female</option>
            </select>
            <div style={descStyle}>Choose a voice for your ElevenLabs coaching sessions. Look for mature, calm, and professional.</div>
          </div>
        )}
        <div>
          <label style={labelStyle}>Coaching Intensity</label>
          <select style={selectStyle} value={config.coaching_intensity}
            onChange={e => setConfig(c => ({ ...c, coaching_intensity: e.target.value }))}>
            <option value="gentle">Gentle — patient, empathetic, follow your pace</option>
            <option value="balanced">Balanced — warm but direct</option>
            <option value="challenging">Challenging — intellectually demanding, calls it like it sees it</option>
          </select>
        </div>
        <div>
          <label style={labelStyle}>Coaching Style</label>
          <select style={selectStyle} value={config.coaching_style}
            onChange={e => setConfig(c => ({ ...c, coaching_style: e.target.value }))}>
            <option value="adaptive">Adaptive — moves between styles as needed</option>
            <option value="performance">Performance — execution, decisions, business outcomes</option>
            <option value="transformational">Transformational — beliefs, identity, what is possible</option>
            <option value="spiritual">Spiritual — presence, acceptance, detachment from outcomes</option>
          </select>
        </div>
        <div>
          <label style={labelStyle}>Default Session Duration</label>
          <select style={selectStyle} value={config.default_duration}
            onChange={e => setConfig(c => ({ ...c, default_duration: parseInt(e.target.value) }))}>
            <option value={5}>5 minutes</option>
            <option value={15}>15 minutes</option>
            <option value={25}>25 minutes</option>
            <option value={45}>45 minutes</option>
          </select>
        </div>
        {error && (
          <div style={{ padding: '10px 14px', fontSize: '0.82rem', borderRadius: 6,
            background: '#fef2f2', color: '#991b1b', border: '1px solid #fecaca' }}>
            {error}
          </div>
        )}
        <button className="btn-primary" onClick={save} disabled={saving}
          style={{ padding: '12px 32px', fontSize: '0.85rem', width: 'fit-content', opacity: saving ? 0.6 : 1 }}>
          {saving ? 'Saving...' : saved ? 'Saved \u2713' : 'Save Configuration'}
        </button>
      </div>
    </div>
  );
}
