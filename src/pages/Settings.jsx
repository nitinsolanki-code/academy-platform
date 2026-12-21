import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import CoachConfig from '../components/CoachConfig';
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

  useEffect(() => {
    if (profile) setDisplayName(profile.display_name || '');
  }, [profile]);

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

  return (
    <Layout userName={profile?.display_name} backTo="/" backLabel="Home">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Settings</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        Manage your account and preferences.
      </p>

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

      {/* Danger zone */}
      <div className="card" style={{ borderColor: 'var(--error)' }}>
        <div className="eyebrow" style={{ marginBottom: 16, color: 'var(--error)' }}>Account</div>
        {/* Coach Configuration — only for Nitin */}
        {(user?.email === 'nitin@solanki.co' || user?.email === 'nitin.k.solanki@gmail.com') && (
          <div style={{ marginBottom: 40 }}>
            <div style={{ height: 1, background: 'var(--border)', margin: '32px 0' }} />
            <CoachConfig />
          </div>
        )}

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
