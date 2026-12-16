import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { useUser } from '../hooks/useUser';
import { supabase } from '../services/supabase';

export default function AdminUsers() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const [users, setUsers] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [inviteForm, setInviteForm] = useState({
    email: '',
    displayName: '',
    role: 'learner',
    programId: '',
    age: '',
  });
  const [inviteStatus, setInviteStatus] = useState('');

  // Check admin access
  const isAdmin = profile?.global_roles?.includes('deployment_admin');

  useEffect(() => {
    if (!isAdmin) return;
    fetchData();
  }, [isAdmin]);

  const fetchData = async () => {
    const [usersRes, partsRes, progsRes] = await Promise.all([
      supabase.from('users').select('*').order('created_at'),
      supabase.from('participants').select('*'),
      supabase.from('programs').select('id, title'),
    ]);
    setUsers(usersRes.data || []);
    setParticipants(partsRes.data || []);
    setPrograms(progsRes.data || []);
    if (progsRes.data?.length && !inviteForm.programId) {
      setInviteForm(f => ({ ...f, programId: progsRes.data[0].id }));
    }
    setLoading(false);
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    setInviteStatus('Sending invitation...');

    try {
      // 1. Create auth user via Supabase admin invite
      const { data: authData, error: authError } = await supabase.auth.admin.createUser
        ? await supabase.auth.signUp({
            email: inviteForm.email,
            password: generateTempPassword(),
            options: { data: { display_name: inviteForm.displayName } }
          })
        : { error: { message: 'Admin API not available from client' } };

      // For client-side, we create the user profile and participation directly
      // The auth account can be created separately or the user signs in with Google

      // 2. Create user profile
      const userId = authData?.user?.id || crypto.randomUUID();
      const { error: profileError } = await supabase
        .from('users')
        .insert({
          id: userId,
          email: inviteForm.email,
          display_name: inviteForm.displayName,
          age: inviteForm.age ? parseInt(inviteForm.age) : null,
          deployment_id: profile.deployment_id,
          global_roles: [],
        });

      if (profileError) {
        // If user profile already exists, that's okay — just add program access
        if (!profileError.message.includes('duplicate')) {
          setInviteStatus(`Error: ${profileError.message}`);
          return;
        }
      }

      // 3. Add program participation
      if (inviteForm.programId) {
        const { error: partError } = await supabase
          .from('participants')
          .insert({
            user_id: userId,
            program_id: inviteForm.programId,
            roles: [inviteForm.role],
          });

        if (partError && !partError.message.includes('duplicate')) {
          setInviteStatus(`Profile created but program access failed: ${partError.message}`);
          return;
        }
      }

      setInviteStatus('User added successfully');
      setShowInvite(false);
      setInviteForm({ email: '', displayName: '', role: 'learner', programId: programs[0]?.id || '', age: '' });
      fetchData();
    } catch (err) {
      setInviteStatus(`Error: ${err.message}`);
    }
  };

  const generateTempPassword = () => {
    return 'Temp' + Math.random().toString(36).slice(2, 10) + '!1';
  };

  const getUserParticipation = (userId) => {
    return participants.filter(p => p.user_id === userId);
  };

  const handleDelete = async (user) => {
    if (user.id === profile?.id) {
      alert('You cannot remove yourself.');
      return;
    }
    if (!confirm(`Remove ${user.display_name} (${user.email}) from this Academy? This cannot be undone.`)) {
      return;
    }
    await supabase.from('participants').delete().eq('user_id', user.id);
    await supabase.from('users').delete().eq('id', user.id);
    fetchData();
  };

  const startEdit = (user) => {
    const parts = getUserParticipation(user.id);
    const roles = parts.flatMap(p => p.roles || []);
    setEditingUser({
      ...user,
      currentRole: roles.includes('admin') ? 'admin' : roles.includes('evaluator') ? 'evaluator' : 'learner',
      participantId: parts[0]?.program_id,
    });
  };

  const handleEditSave = async () => {
    if (!editingUser) return;
    // Update user profile
    await supabase
      .from('users')
      .update({
        display_name: editingUser.display_name,
        email: editingUser.email,
        age: editingUser.age || null,
      })
      .eq('id', editingUser.id);

    // Update participant role
    if (editingUser.participantId) {
      await supabase
        .from('participants')
        .update({ roles: [editingUser.currentRole] })
        .eq('user_id', editingUser.id)
        .eq('program_id', editingUser.participantId);
    }

    setEditingUser(null);
    fetchData();
  };

  if (!isAdmin) {
    return (
      <Layout userName={profile?.display_name}>
        <h1 className="page-title" style={{ fontWeight: 300 }}>Access Denied</h1>
        <p>You need administrator access to manage users.</p>
      </Layout>
    );
  }

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const inputStyle = {
    width: '100%',
    padding: '12px 0',
    fontFamily: 'var(--font-sans)',
    fontSize: '0.88rem',
    fontWeight: 300,
    color: 'var(--text)',
    background: 'transparent',
    border: 'none',
    borderBottom: '1px solid rgba(26, 28, 30, 0.15)',
    outline: 'none',
    letterSpacing: '0.3px',
  };

  const selectStyle = {
    ...inputStyle,
    appearance: 'none',
    cursor: 'pointer',
    paddingRight: 20,
  };

  return (
    <Layout userName={profile?.display_name}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }}>
        <div>
          <button
            onClick={() => navigate('/parent')}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              fontSize: '0.75rem', color: 'var(--text-mid)',
              letterSpacing: '1.5px', textTransform: 'uppercase',
              fontFamily: 'var(--font-sans)', padding: 0, marginBottom: 8,
            }}
          >
            ← Back
          </button>
          <h1 className="page-title" style={{ fontWeight: 300, margin: 0 }}>Manage Users</h1>
        </div>
        <button
          onClick={() => setShowInvite(!showInvite)}
          style={{
            padding: '12px 32px',
            fontFamily: 'var(--font-sans)',
            fontSize: '0.72rem',
            fontWeight: 500,
            letterSpacing: '2px',
            textTransform: 'uppercase',
            color: showInvite ? 'var(--text)' : 'var(--white)',
            background: showInvite ? 'transparent' : 'var(--text)',
            border: '1px solid var(--text)',
            cursor: 'pointer',
          }}
        >
          {showInvite ? 'Cancel' : 'Add User'}
        </button>
      </div>

      {/* Invite Form */}
      {showInvite && (
        <div className="card" style={{ marginBottom: 32, borderLeft: '3px solid var(--text)' }}>
          <div className="eyebrow" style={{ marginBottom: 16 }}>New User</div>
          <form onSubmit={handleInvite}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 32px' }}>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-mid)', letterSpacing: '1px', textTransform: 'uppercase' }}>
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="name@example.com"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-mid)', letterSpacing: '1px', textTransform: 'uppercase' }}>
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={inviteForm.displayName}
                  onChange={(e) => setInviteForm(f => ({ ...f, displayName: e.target.value }))}
                  placeholder="First Last"
                  style={inputStyle}
                />
              </div>
              <div style={{ marginTop: 16 }}>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-mid)', letterSpacing: '1px', textTransform: 'uppercase' }}>
                  Role
                </label>
                <select
                  value={inviteForm.role}
                  onChange={(e) => setInviteForm(f => ({ ...f, role: e.target.value }))}
                  style={selectStyle}
                >
                  <option value="learner">Learner (Student)</option>
                  <option value="evaluator">Evaluator (Parent / Coach)</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>
              <div style={{ marginTop: 16 }}>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-mid)', letterSpacing: '1px', textTransform: 'uppercase' }}>
                  Age (for learners)
                </label>
                <input
                  type="number"
                  value={inviteForm.age}
                  onChange={(e) => setInviteForm(f => ({ ...f, age: e.target.value }))}
                  placeholder="Optional — determines question difficulty"
                  style={inputStyle}
                  min="5"
                  max="18"
                />
              </div>
            </div>

            {programs.length > 1 && (
              <div style={{ marginTop: 16 }}>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-mid)', letterSpacing: '1px', textTransform: 'uppercase' }}>
                  Program
                </label>
                <select
                  value={inviteForm.programId}
                  onChange={(e) => setInviteForm(f => ({ ...f, programId: e.target.value }))}
                  style={selectStyle}
                >
                  {programs.map(p => (
                    <option key={p.id} value={p.id}>{p.title}</option>
                  ))}
                </select>
              </div>
            )}

            <div style={{ display: 'flex', gap: 16, marginTop: 24, alignItems: 'center' }}>
              <button
                type="submit"
                style={{
                  padding: '12px 32px',
                  fontFamily: 'var(--font-sans)',
                  fontSize: '0.72rem',
                  fontWeight: 500,
                  letterSpacing: '2px',
                  textTransform: 'uppercase',
                  color: 'var(--white)',
                  background: 'var(--text)',
                  border: '1px solid var(--text)',
                  cursor: 'pointer',
                }}
              >
                Add User
              </button>
              {inviteStatus && (
                <span style={{
                  fontSize: '0.82rem',
                  color: inviteStatus.includes('Error') ? 'var(--error)' : 'var(--success)',
                }}>
                  {inviteStatus}
                </span>
              )}
            </div>

            <p style={{
              fontSize: '0.78rem', color: 'var(--text-mid)', marginTop: 16, lineHeight: 1.5,
            }}>
              The user can sign in with Google using this email, or with email/password
              if you create an auth account in Supabase. Any Google, iCloud, school, or
              personal email works.
            </p>
          </form>
        </div>
      )}

      {/* Users List */}
      <div className="eyebrow" style={{ marginBottom: 16 }}>
        {users.length} {users.length === 1 ? 'User' : 'Users'}
      </div>

      <div className="card" style={{ padding: 0 }}>
        {users.map((u, i) => {
          const parts = getUserParticipation(u.id);
          const roles = parts.flatMap(p => p.roles || []);
          const isCurrentUser = u.id === profile?.id;
          const isEditing = editingUser?.id === u.id;

          if (isEditing) {
            return (
              <div key={u.id} style={{
                padding: '20px 32px',
                borderBottom: i < users.length - 1 ? '1px solid rgba(26, 28, 30, 0.06)' : 'none',
                background: 'rgba(26, 28, 30, 0.02)',
              }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '8px 16px', alignItems: 'end' }}>
                  <div>
                    <label style={{ fontSize: '0.65rem', color: 'var(--text-mid)', letterSpacing: '1px', textTransform: 'uppercase' }}>Name</label>
                    <input
                      value={editingUser.display_name}
                      onChange={(e) => setEditingUser(eu => ({ ...eu, display_name: e.target.value }))}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.65rem', color: 'var(--text-mid)', letterSpacing: '1px', textTransform: 'uppercase' }}>Email</label>
                    <input
                      value={editingUser.email}
                      onChange={(e) => setEditingUser(eu => ({ ...eu, email: e.target.value }))}
                      style={inputStyle}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ fontSize: '0.65rem', color: 'var(--text-mid)', letterSpacing: '1px', textTransform: 'uppercase' }}>Role</label>
                      <select
                        value={editingUser.currentRole}
                        onChange={(e) => setEditingUser(eu => ({ ...eu, currentRole: e.target.value }))}
                        style={{ ...selectStyle, fontSize: '0.82rem' }}
                      >
                        <option value="learner">Learner</option>
                        <option value="evaluator">Evaluator</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>
                    <div style={{ width: 60 }}>
                      <label style={{ fontSize: '0.65rem', color: 'var(--text-mid)', letterSpacing: '1px', textTransform: 'uppercase' }}>Age</label>
                      <input
                        type="number"
                        value={editingUser.age || ''}
                        onChange={(e) => setEditingUser(eu => ({ ...eu, age: e.target.value ? parseInt(e.target.value) : null }))}
                        style={{ ...inputStyle, fontSize: '0.82rem' }}
                        min="5" max="99"
                      />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, paddingBottom: 8 }}>
                    <button onClick={handleEditSave} style={{
                      padding: '8px 20px', fontSize: '0.68rem', fontWeight: 500,
                      letterSpacing: '1.5px', textTransform: 'uppercase',
                      color: 'var(--white)', background: 'var(--text)',
                      border: '1px solid var(--text)', cursor: 'pointer',
                      fontFamily: 'var(--font-sans)',
                    }}>Save</button>
                    <button onClick={() => setEditingUser(null)} style={{
                      padding: '8px 16px', fontSize: '0.68rem', fontWeight: 500,
                      letterSpacing: '1.5px', textTransform: 'uppercase',
                      color: 'var(--text)', background: 'transparent',
                      border: '1px solid rgba(26,28,30,0.15)', cursor: 'pointer',
                      fontFamily: 'var(--font-sans)',
                    }}>Cancel</button>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div
              key={u.id}
              className="doc-item"
              style={{
                padding: '20px 32px',
                borderBottom: i < users.length - 1 ? '1px solid rgba(26, 28, 30, 0.06)' : 'none',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                cursor: 'pointer',
              }}
              onClick={() => !isCurrentUser && startEdit(u)}
            >
              <div>
                <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', fontWeight: 300 }}>
                  {u.display_name}
                  {isCurrentUser && (
                    <span style={{
                      fontSize: '0.65rem', color: 'var(--text-mid)',
                      marginLeft: 8, letterSpacing: '1px', textTransform: 'uppercase',
                    }}>You</span>
                  )}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-mid)', marginTop: 4 }}>
                  {u.email}
                  {u.age && <span> · Age {u.age}</span>}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {roles.map(role => (
                  <span
                    key={role}
                    className={`badge ${role === 'admin' ? 'badge-active' : ''}`}
                    style={{
                      fontSize: '0.6rem',
                      letterSpacing: '1.5px',
                      textTransform: 'uppercase',
                      padding: '4px 12px',
                    }}
                  >
                    {role}
                  </span>
                ))}
                {u.global_roles?.includes('deployment_admin') && (
                  <span className="badge badge-active" style={{
                    fontSize: '0.6rem', letterSpacing: '1.5px',
                    textTransform: 'uppercase', padding: '4px 12px',
                  }}>
                    Admin
                  </span>
                )}
                {!isCurrentUser && (
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDelete(u); }}
                    style={{
                      background: 'none', border: 'none', cursor: 'pointer',
                      fontSize: '0.72rem', color: 'var(--text-mid)',
                      padding: '4px 8px', marginLeft: 8,
                      transition: 'color 0.2s',
                    }}
                    onMouseOver={(e) => e.currentTarget.style.color = 'var(--error)'}
                    onMouseOut={(e) => e.currentTarget.style.color = 'var(--text-mid)'}
                    title={`Remove ${u.display_name}`}
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Layout>
  );
}
