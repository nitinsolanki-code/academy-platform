import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { useUser } from '../hooks/useUser';
import { supabase } from '../services/supabase';

const ROLE_LABELS = {
  platform_owner: 'Platform Owner',
  administrator: 'Administrator',
  parent_guardian: 'Parent',
  evaluator: 'Evaluator',
  learner: 'Learner',
  coaching_participant: 'Coaching Participant',
  sponsor: 'Sponsor',
};

const ROLE_ORDER = [
  'platform_owner',
  'administrator',
  'parent_guardian',
  'evaluator',
  'coaching_participant',
  'learner',
  'sponsor',
];

export default function PeopleAccess() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError(null);

    try {
      // Load members with roles
      const { data: roles, error: rolesErr } = await supabase
        .from('academy_user_roles')
        .select('user_id, role');

      if (rolesErr) throw rolesErr;

      // Load user profiles
      const { data: users, error: usersErr } = await supabase
        .from('users')
        .select('id, email, display_name, created_at')
        .order('created_at');

      if (usersErr) throw usersErr;

      // Merge roles into users
      const rolesByUser = {};
      (roles || []).forEach(r => {
        if (!rolesByUser[r.user_id]) rolesByUser[r.user_id] = [];
        rolesByUser[r.user_id].push(r.role);
      });

      const merged = (users || []).map(u => ({
        ...u,
        roles: (rolesByUser[u.id] || []).sort(
          (a, b) => ROLE_ORDER.indexOf(a) - ROLE_ORDER.indexOf(b)
        ),
      }));

      // Mark duplicate display_name accounts (e.g. two Nitin logins)
      const nameCounts = {};
      merged.forEach(m => {
        const n = m.display_name || '';
        nameCounts[n] = (nameCounts[n] || 0) + 1;
      });
      const nameIdx = {};
      merged.forEach(m => {
        const n = m.display_name || '';
        if (nameCounts[n] > 1) {
          nameIdx[n] = (nameIdx[n] || 0) + 1;
          m._altAccount = nameIdx[n] > 1;
        }
      });

      setMembers(merged);

      // Load pending invitations
      const { data: invites, error: invErr } = await supabase
        .from('academy_invitations')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (!invErr) setInvitations(invites || []);
    } catch (err) {
      console.warn('PeopleAccess: tables may not exist yet', err.message);
      // Fallback: show users without roles
      try {
        const { data: users } = await supabase
          .from('users')
          .select('id, email, display_name, created_at')
          .order('created_at');
        setMembers((users || []).map(u => ({ ...u, roles: [] })));
      } catch {
        setError('Unable to load Academy members.');
      }
    }

    setLoading(false);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const revokeInvitation = async (invId) => {
    const { error: err } = await supabase
      .from('academy_invitations')
      .update({ status: 'revoked' })
      .eq('id', invId);

    if (!err) {
      setInvitations(prev => prev.filter(i => i.id !== invId));
    }
  };

  if (loading) {
    return (
      <Layout userName={profile?.display_name}>
        <div className="loading"><div className="loading-spinner" /></div>
      </Layout>
    );
  }

  return (
    <Layout userName={profile?.display_name}>
      <div
        style={{ cursor: 'pointer', fontSize: '0.7rem', color: 'var(--text-mid)', marginBottom: 24 }}
        onClick={() => navigate('/')}
      >
        &larr; Back to Academy
      </div>

      <h1 className="page-title" style={{ fontWeight: 300 }}>People & Access</h1>
      <p className="page-subtitle" style={{ marginBottom: 32 }}>
        Manage who has access to your Academy and their permissions.
      </p>

      {error && (
        <div className="card" style={{ borderLeft: '3px solid #c0392b', marginBottom: 24 }}>
          <p style={{ color: '#c0392b', margin: 0 }}>{error}</p>
        </div>
      )}

      {/* Academy Members */}
      <div className="eyebrow" style={{ marginBottom: 16 }}>Academy Members</div>
      <div className="card" style={{ padding: 0 }}>
        {members.length === 0 ? (
          <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-mid)' }}>
            <p style={{ margin: '0 0 8px' }}>No members found.</p>
            <p style={{ fontSize: '0.72rem', margin: 0 }}>
              Run the database migration to configure user roles.
            </p>
          </div>
        ) : (
          members.map((member, idx) => (
            <div
              key={member.id}
              style={{
                padding: '20px 32px',
                borderBottom: idx < members.length - 1 ? '1px solid rgba(26, 28, 30, 0.06)' : 'none',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <div style={{ fontSize: '1rem', fontWeight: 500, color: 'var(--text)' }}>
                    {member.display_name || 'Unnamed'}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-mid)', marginTop: 2 }}>
                    {member.email}
                    {member._altAccount && (
                      <span style={{ marginLeft: 8, fontSize: '0.6rem', fontStyle: 'italic', color: 'var(--text-light)' }}>
                        (alternate account)
                      </span>
                    )}
                  </div>
                </div>
                <div style={{ fontSize: '0.65rem', color: 'var(--text-mid)' }}>
                  Joined {formatDate(member.created_at)}
                </div>
              </div>

              {member.roles.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                  {member.roles.map(role => (
                    <span
                      key={role}
                      style={{
                        display: 'inline-block',
                        padding: '3px 10px',
                        fontSize: '0.6rem',
                        fontWeight: 500,
                        letterSpacing: '0.03em',
                        borderRadius: 100,
                        background: role === 'platform_owner'
                          ? member._altAccount ? 'rgba(26, 28, 30, 0.06)' : 'rgba(201, 169, 110, 0.15)'
                          : 'rgba(26, 28, 30, 0.06)',
                        color: role === 'platform_owner'
                          ? member._altAccount ? 'var(--text-light)' : 'var(--accent)'
                          : 'var(--text-mid)',
                      }}
                    >
                      {role === 'platform_owner' && member._altAccount
                        ? 'Owner (alternate)'
                        : (ROLE_LABELS[role] || role)}
                    </span>
                  ))}
                </div>
              )}

              {member.roles.length === 0 && (
                <div style={{ fontSize: '0.7rem', color: 'var(--text-mid)', marginTop: 8, fontStyle: 'italic' }}>
                  No roles assigned
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Pending Invitations */}
      {invitations.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginTop: 40, marginBottom: 16 }}>Pending Invitations</div>
          <div className="card" style={{ padding: 0 }}>
            {invitations.map((inv, idx) => (
              <div
                key={inv.id}
                style={{
                  padding: '16px 32px',
                  borderBottom: idx < invitations.length - 1 ? '1px solid rgba(26, 28, 30, 0.06)' : 'none',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text)' }}>
                    {inv.recipient_email}
                  </div>
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-mid)', marginTop: 2 }}>
                    {inv.programs?.length
                      ? `${inv.programs.length} program${inv.programs.length > 1 ? 's' : ''}`
                      : 'Program access'}
                    {' \u00b7 '}Sent {formatDate(inv.created_at)}
                    {inv.expires_at && ` \u00b7 Expires ${formatDate(inv.expires_at)}`}
                  </div>
                </div>
                <button
                  className="btn-secondary"
                  style={{ padding: '6px 14px', fontSize: '0.6rem' }}
                  onClick={() => revokeInvitation(inv.id)}
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Invite button */}
      <div style={{ marginTop: 32, display: 'flex', gap: 12 }}>
        <button
          className="btn-secondary"
          style={{ padding: '12px 24px', fontSize: '0.75rem' }}
          onClick={() => navigate('/academy/gift')}
        >
          + Invite Someone
        </button>
      </div>
    </Layout>
  );
}
