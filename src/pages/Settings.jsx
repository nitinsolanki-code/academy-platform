import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function Settings() {
  const navigate = useNavigate();
  const { profile, user } = useUser();
  const [displayName, setDisplayName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [sessionCount, setSessionCount] = useState(null);
  const [estimatedCost, setEstimatedCost] = useState(null);
  const [graderModels, setGraderModels] = useState(null);

  useEffect(() => {
    if (profile) setDisplayName(profile.display_name || '');
  }, [profile]);

  useEffect(() => {
    if (!user?.id) return;
    loadUsageStats();
    loadGraderModels();
  }, [user?.id]);

  const loadUsageStats = async () => {
    // Always count from coaching_sessions (same source as History page)
    const { count } = await supabase
      .from('coaching_sessions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id);
    setSessionCount(count || 0);

    // Load actual costs from coaching_usage
    const { data: usage } = await supabase
      .from('coaching_usage')
      .select('estimated_cost_usd')
      .eq('user_id', user.id);

    if (usage && usage.length > 0) {
      const totalCost = usage.reduce((sum, u) => sum + (parseFloat(u.estimated_cost_usd) || 0), 0);
      setEstimatedCost(totalCost > 0 ? totalCost.toFixed(2) : null);
    } else {
      setEstimatedCost(null);
    }
  };

  const loadGraderModels = async () => {
    // quality_notes stores the grading JSON (not 'scores')
    const { data } = await supabase
      .from('coaching_sessions')
      .select('quality_notes')
      .not('quality_notes', 'is', null)
      .eq('user_id', user.id)
      .order('session_date', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data?.quality_notes) {
      try {
        const s = typeof data.quality_notes === 'string' ? JSON.parse(data.quality_notes) : data.quality_notes;
        const models = [];
        if (s.gpt) models.push({ provider: 'OpenAI', model: s.gpt.requested_model || s.gpt.grader || 'GPT', score: s.gpt.overall });
        if (s.claude) models.push({ provider: 'Anthropic', model: s.claude.requested_model || s.claude.grader || 'Claude', score: s.claude.overall });
        if (s.gemini) models.push({ provider: 'Google', model: s.gemini.requested_model || s.gemini.grader || 'Gemini', score: s.gemini.overall });
        if (models.length > 0) setGraderModels(models);
      } catch (e) { /* graceful fallback */ }
    }
  };

  const handleSaveName = async () => {
    if (!displayName.trim()) return;
    setSaving(true);
    const { error } = await supabase
      .from('users')
      .update({ display_name: displayName.trim() })
      .eq('id', profile.id);
    if (!error) {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
    setSaving(false);
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters');
      return;
    }
    setChangingPassword(true);
    setPasswordError('');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setPasswordError(error.message);
    } else {
      setPasswordSaved(true);
      setNewPassword('');
      setTimeout(() => setPasswordSaved(false), 5000);
    }
    setChangingPassword(false);
  };

  const providers = [
    { name: 'OpenAI', model: 'Coaching and grading' },
    { name: 'Anthropic', model: 'Coaching and grading' },
    { name: 'Google', model: 'Coaching and grading' },
    { name: 'ElevenLabs', model: 'Voice synthesis' },
    { name: 'Anam', model: 'Avatar (optional)' },
  ];

  return (
    <Layout userName={profile?.display_name} backTo="/" backLabel="Home">
      <h1 className="page-title" style={{ fontSize: '1.6rem', fontWeight: 300 }}>Academy Settings</h1>
      <p className="page-subtitle" style={{ marginBottom: 8, fontWeight: 300 }}>
        Manage your personal coaching platform
      </p>
      <p style={{ fontSize: '0.72rem', color: 'var(--text-light)', marginBottom: 32, fontWeight: 300 }}>
        Platform configuration is managed through the database. This page shows current settings.
      </p>

      {/* AI Providers */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="eyebrow" style={{ marginBottom: 16 }}>AI Providers</div>
        {providers.map((p, i) => (
          <div key={p.name} style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '10px 0',
            borderBottom: i < providers.length - 1 ? '1px solid rgba(26, 28, 30, 0.06)' : 'none',
          }}>
            <div>
              <div style={{ fontSize: '0.88rem', fontWeight: 400 }}>{p.name}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-mid)', fontWeight: 300 }}>{p.model}</div>
            </div>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-light)', fontWeight: 300 }}>
              Configured
            </span>
          </div>
        ))}
      </div>

      {/* Coaching Evaluation */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="eyebrow" style={{ marginBottom: 16 }}>Coaching Evaluation</div>
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 500, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 6 }}>
            Assessment Rubric
          </div>
          <div style={{ fontSize: '0.88rem', fontWeight: 300 }}>v3.0 — Three-part assessment</div>
        </div>
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 500, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 6 }}>
            Configured Grading Pipeline
          </div>
          <div style={{ display: 'grid', gap: 4, marginBottom: 12 }}>
            {[
              { provider: 'OpenAI', model: 'gpt-6.2-sol' },
              { provider: 'Anthropic', model: 'claude-sonnet-5-6' },
              { provider: 'Google', model: 'gemini-4-carbon' },
            ].map(g => (
              <div key={g.provider} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', fontWeight: 300 }}>
                <span>{g.provider}: <span style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '0.78rem' }}>{g.model}</span></span>
                <span style={{ fontSize: '0.62rem', color: 'var(--text-light)', padding: '1px 6px', borderRadius: 3, background: 'rgba(26,28,30,0.03)' }}>Active</span>
              </div>
            ))}
          </div>
          {graderModels && (
            <div style={{ display: 'grid', gap: 4 }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 500, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 2 }}>
                Last Session Scores
              </div>
              {graderModels.map(g => (
                <div key={g.provider} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', fontWeight: 300 }}>
                  <span>{g.provider}: <span style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '0.74rem' }}>{g.model}</span></span>
                  <span style={{ color: 'var(--text-light)', fontSize: '0.72rem' }}>
                    {g.score ? `${g.score}/100` : 'No score'}
                  </span>
                </div>
              ))}
              <div style={{ fontSize: '0.65rem', color: 'var(--text-light)', marginTop: 2 }}>
                From most recent graded session
              </div>
            </div>
          )}
        </div>
        <div>
          <div style={{ fontSize: '0.75rem', fontWeight: 500, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 6 }}>
            Dimensions
          </div>
          <div style={{ fontSize: '0.85rem', fontWeight: 300, lineHeight: 1.8 }}>
            10 coach excellence &middot; 8 participant engagement &middot; 4 session effectiveness
          </div>
        </div>
      </div>

      {/* Usage & Spending */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="eyebrow" style={{ marginBottom: 16 }}>Usage &amp; Spending</div>
        <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 500, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 6 }}>
              Total Sessions
            </div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', fontWeight: 300 }}>
              {sessionCount !== null ? sessionCount : '—'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 500, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 6 }}>
              {estimatedCost !== null ? 'Tracked Cost' : 'Cost Tracking'}
            </div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', fontWeight: 300 }}>
              {estimatedCost !== null ? `$${estimatedCost}` : 'See analytics'}
            </div>
          </div>
        </div>
        <div style={{ marginTop: 16 }}>
          <button className="btn-secondary" onClick={() => navigate('/coaching/costs')}
            style={{ padding: '8px 16px', fontSize: '0.65rem' }}>
            View detailed costs
          </button>
        </div>
      </div>

      {/* Privacy & Data */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="eyebrow" style={{ marginBottom: 16 }}>Privacy &amp; Data</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid rgba(26, 28, 30, 0.06)' }}>
          <div>
            <div style={{ fontSize: '0.88rem', fontWeight: 400 }}>Transcript retention</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300 }}>All coaching transcripts are stored indefinitely</div>
          </div>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300 }}>Indefinite</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0' }}>
          <div>
            <div style={{ fontSize: '0.88rem', fontWeight: 400 }}>Data export</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300 }}>Contact administrator for data export</div>
          </div>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-light)', fontWeight: 300 }}>Manual</span>
        </div>
      </div>

      {/* Profile */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="eyebrow" style={{ marginBottom: 16 }}>Profile</div>
        <div className="form-group">
          <label className="form-label">Display name</label>
          <input type="text" value={displayName}
            onChange={e => setDisplayName(e.target.value)}
            style={{
              width: '100%', padding: '10px 12px', fontSize: '0.88rem',
              border: '1px solid var(--border)', background: 'var(--bg)',
              fontFamily: 'var(--font-sans)', color: 'var(--text)', fontWeight: 300
            }} />
        </div>
        <div className="form-group">
          <label className="form-label">Email</label>
          <div style={{ fontSize: '0.88rem', fontWeight: 300, color: 'var(--text-mid)', padding: '10px 0' }}>
            {user?.email || profile?.email || '\u2014'}
          </div>
        </div>
        {profile?.role && (
          <div className="form-group">
            <label className="form-label">Role</label>
            <div style={{ fontSize: '0.88rem', fontWeight: 300, color: 'var(--text-mid)', padding: '10px 0' }}>
              {profile.role === 'admin' ? 'Administrator' : profile.role === 'evaluator' ? 'Evaluator (Parent)' : profile.role === 'learner' ? 'Learner (Student)' : profile.role}
              {profile.age ? ` \u00b7 Age ${profile.age}` : ''}
            </div>
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn-primary" onClick={handleSaveName} disabled={saving}
            style={{ padding: '10px 24px', fontSize: '0.7rem' }}>
            {saving ? 'Saving...' : 'Save changes'}
          </button>
          {saved && <span style={{ fontSize: '0.82rem', color: 'var(--success)' }}>{'\u2713'} Saved</span>}
        </div>
      </div>

      {/* Password */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="eyebrow" style={{ marginBottom: 16 }}>Change password</div>
        <div className="form-group">
          <label className="form-label">New password</label>
          <input type="password" value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            placeholder="Enter new password (min 6 characters)"
            style={{
              width: '100%', padding: '10px 12px', fontSize: '0.88rem',
              border: '1px solid var(--border)', background: 'var(--bg)',
              fontFamily: 'var(--font-sans)', color: 'var(--text)', fontWeight: 300
            }} />
        </div>
        {passwordError && (
          <div style={{ padding: '8px 12px', marginBottom: 12, background: 'var(--error-bg)', color: 'var(--error)', fontSize: '0.82rem' }}>
            {passwordError}
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn-secondary" onClick={handleChangePassword} disabled={changingPassword || !newPassword}
            style={{ padding: '10px 24px', fontSize: '0.7rem' }}>
            {changingPassword ? 'Updating...' : 'Update password'}
          </button>
          {passwordSaved && <span style={{ fontSize: '0.82rem', color: 'var(--success)' }}>{'\u2713'} Password updated</span>}
        </div>
      </div>

      {/* Preferences */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="eyebrow" style={{ marginBottom: 16 }}>Preferences</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0' }}>
          <div>
            <div style={{ fontSize: '0.88rem', fontWeight: 400 }}>Dark mode</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300 }}>Use the moon button in the header to toggle</div>
          </div>
        </div>
      </div>

      {/* Account */}
      <div className="card" style={{ borderColor: 'var(--error)' }}>
        <div className="eyebrow" style={{ marginBottom: 16, color: 'var(--error)' }}>Account</div>
        <button onClick={async () => { await supabase.auth.signOut(); navigate('/'); }}
          style={{
            padding: '10px 24px', fontSize: '0.7rem', fontWeight: 500,
            letterSpacing: 2, textTransform: 'uppercase',
            background: 'none', border: '1px solid var(--error)',
            color: 'var(--error)', cursor: 'pointer', fontFamily: 'var(--font-sans)'
          }}>
          Sign out
        </button>
      </div>
    </Layout>
  );
}
