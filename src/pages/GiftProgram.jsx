import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { useUser } from '../hooks/useUser';
import { supabase } from '../services/supabase';

const COACHING_PROGRAMS = [
  { slug: 'personal-mastery', name: 'Personal Mastery' },
  { slug: 'executive-business', name: 'Executive & Business Mastery' },
  { slug: 'dating-relationships', name: 'Dating & Relationship Mastery' },
  { slug: 'spiritual-mastery', name: 'Spiritual Mastery' },
  { slug: 'mental-performance', name: 'Mental Performance' },
  { slug: 'physical-mastery', name: 'Physical Mastery' },
  { slug: 'health-longevity', name: 'Health & Longevity' },
  { slug: 'financial-mastery', name: 'Financial Mastery' },
  { slug: 'social-mastery', name: 'Social Mastery' },
];

const DURATION_OPTIONS = [
  { value: '4_weeks', label: '4 weeks' },
  { value: '8_weeks', label: '8 weeks' },
  { value: '12_weeks', label: '12 weeks' },
  { value: '6_months', label: '6 months' },
  { value: '1_year', label: '1 year' },
  { value: 'unlimited', label: 'Unlimited' },
];

const inputStyle = {
  border: '1px solid var(--border)',
  padding: '12px 16px',
  borderRadius: 8,
  width: '100%',
  fontSize: '0.85rem',
  fontFamily: 'var(--font-sans)',
  background: 'transparent',
  color: 'var(--text)',
  boxSizing: 'border-box',
};

const labelStyle = {
  fontSize: '0.7rem',
  fontWeight: 500,
  color: 'var(--text-mid)',
  marginBottom: 6,
  display: 'block',
  letterSpacing: '0.02em',
};

export default function GiftProgram() {
  const navigate = useNavigate();
  const { profile } = useUser();

  const [recipientEmail, setRecipientEmail] = useState('');
  const [personalMessage, setPersonalMessage] = useState('');
  const [selectedPrograms, setSelectedPrograms] = useState([]);
  const [duration, setDuration] = useState('12_weeks');
  const [monthlyLimit, setMonthlyLimit] = useState('25.00');
  const [sessionsPerMonth, setSessionsPerMonth] = useState('12');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState(null);

  const toggleProgram = (slug) => {
    setSelectedPrograms(prev =>
      prev.includes(slug) ? prev.filter(s => s !== slug) : [...prev, slug]
    );
  };

  const computeExpiresAt = () => {
    const now = new Date();
    switch (duration) {
      case '4_weeks': return new Date(now.getTime() + 28 * 86400000).toISOString();
      case '8_weeks': return new Date(now.getTime() + 56 * 86400000).toISOString();
      case '12_weeks': return new Date(now.getTime() + 84 * 86400000).toISOString();
      case '6_months': return new Date(now.setMonth(now.getMonth() + 6)).toISOString();
      case '1_year': return new Date(now.setFullYear(now.getFullYear() + 1)).toISOString();
      default: return null;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!recipientEmail.trim()) {
      setStatus({ type: 'error', message: 'Please enter an email address.' });
      return;
    }
    if (selectedPrograms.length === 0) {
      setStatus({ type: 'error', message: 'Please select at least one program.' });
      return;
    }

    setSending(true);
    setStatus(null);

    try {
      const { error } = await supabase.from('academy_invitations').insert({
        recipient_email: recipientEmail.trim().toLowerCase(),
        personal_message: personalMessage.trim() || null,
        programs: selectedPrograms,
        duration,
        monthly_spending_limit: parseFloat(monthlyLimit) || null,
        sessions_per_month: parseInt(sessionsPerMonth, 10) || null,
        expires_at: computeExpiresAt(),
        sponsor_id: profile?.id,
        status: 'pending',
      });

      if (error) throw error;

      setStatus({
        type: 'success',
        message: `Invitation sent to ${recipientEmail.trim()}`,
      });
      // Reset form
      setRecipientEmail('');
      setPersonalMessage('');
      setSelectedPrograms([]);
      setDuration('12_weeks');
      setMonthlyLimit('25.00');
      setSessionsPerMonth('12');
    } catch (err) {
      console.error('Gift invitation error:', err);
      setStatus({
        type: 'error',
        message: err.message?.includes('does not exist')
          ? 'The invitation system is being set up. Please try again shortly.'
          : `Failed to send invitation: ${err.message}`,
      });
    }

    setSending(false);
  };

  return (
    <Layout userName={profile?.display_name}>
      <div
        style={{ cursor: 'pointer', fontSize: '0.7rem', color: 'var(--text-mid)', marginBottom: 24 }}
        onClick={() => navigate('/')}
      >
        &larr; Back to Academy
      </div>

      <h1 className="page-title" style={{ fontWeight: 300 }}>Gift a Program</h1>
      <p className="page-subtitle" style={{ marginBottom: 32 }}>
        Give someone access to your coaching platform.
      </p>

      {status && (
        <div
          className="card"
          style={{
            borderLeft: `3px solid ${status.type === 'success' ? 'var(--accent)' : '#c0392b'}`,
            marginBottom: 24,
          }}
        >
          <p style={{
            color: status.type === 'success' ? 'var(--accent)' : '#c0392b',
            margin: 0,
            fontSize: '0.85rem',
          }}>
            {status.message}
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {/* Recipient */}
        <div className="eyebrow" style={{ marginBottom: 16 }}>Recipient</div>
        <div className="card" style={{ marginBottom: 24 }}>
          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>Email address</label>
            <input
              type="email"
              value={recipientEmail}
              onChange={e => setRecipientEmail(e.target.value)}
              placeholder="name@example.com"
              style={inputStyle}
              required
            />
          </div>
          <div>
            <label style={labelStyle}>Personal message (optional)</label>
            <textarea
              value={personalMessage}
              onChange={e => setPersonalMessage(e.target.value)}
              placeholder="Add a personal note to your invitation..."
              rows={3}
              style={{ ...inputStyle, resize: 'vertical' }}
            />
          </div>
        </div>

        {/* Program Access */}
        <div className="eyebrow" style={{ marginBottom: 16 }}>Program Access</div>
        <div className="card" style={{ padding: 0, marginBottom: 24 }}>
          {COACHING_PROGRAMS.map((prog, idx) => (
            <label
              key={prog.slug}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                padding: '14px 32px',
                cursor: 'pointer',
                borderBottom: idx < COACHING_PROGRAMS.length - 1
                  ? '1px solid rgba(26, 28, 30, 0.06)'
                  : 'none',
                transition: 'background 0.15s',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(26, 28, 30, 0.02)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              <span
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 4,
                  border: selectedPrograms.includes(prog.slug)
                    ? '2px solid var(--accent)'
                    : '2px solid var(--border)',
                  background: selectedPrograms.includes(prog.slug)
                    ? 'var(--accent)'
                    : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  transition: 'all 0.15s',
                }}
              >
                {selectedPrograms.includes(prog.slug) && (
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path d="M2.5 6L5 8.5L9.5 3.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              <input
                type="checkbox"
                checked={selectedPrograms.includes(prog.slug)}
                onChange={() => toggleProgram(prog.slug)}
                style={{ display: 'none' }}
              />
              <span style={{ fontSize: '0.85rem', color: 'var(--text)' }}>
                {prog.name}
              </span>
            </label>
          ))}
        </div>

        {/* Access Terms */}
        <div className="eyebrow" style={{ marginBottom: 16 }}>Access Terms</div>
        <div className="card" style={{ marginBottom: 24 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20 }}>
            <div>
              <label style={labelStyle}>Duration</label>
              <select
                value={duration}
                onChange={e => setDuration(e.target.value)}
                style={{ ...inputStyle, cursor: 'pointer' }}
              >
                {DURATION_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={labelStyle}>Monthly spending limit</label>
              <div style={{ position: 'relative' }}>
                <span style={{
                  position: 'absolute',
                  left: 16,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-mid)',
                  fontSize: '0.85rem',
                }}>$</span>
                <input
                  type="number"
                  value={monthlyLimit}
                  onChange={e => setMonthlyLimit(e.target.value)}
                  min="0"
                  step="0.01"
                  style={{ ...inputStyle, paddingLeft: 30 }}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Sessions per month</label>
              <input
                type="number"
                value={sessionsPerMonth}
                onChange={e => setSessionsPerMonth(e.target.value)}
                min="1"
                max="100"
                style={inputStyle}
              />
            </div>
          </div>
        </div>

        {/* Privacy Notice */}
        <div className="card" style={{
          background: 'rgba(201, 169, 110, 0.04)',
          borderLeft: '3px solid var(--accent)',
          marginBottom: 32,
        }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 500, color: 'var(--accent)', marginBottom: 8, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
            Private coaching experience
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-mid)', margin: 0, lineHeight: 1.6 }}>
            The recipient controls their coaching data. As sponsor, you can view their usage and spending,
            but not their private coaching content including transcripts, beliefs, or operating model.
          </p>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={sending}
          style={{
            width: '100%',
            padding: '14px 24px',
            fontSize: '0.85rem',
            fontWeight: 500,
            fontFamily: 'var(--font-sans)',
            background: 'var(--text)',
            color: 'var(--bg)',
            border: 'none',
            borderRadius: 8,
            cursor: sending ? 'not-allowed' : 'pointer',
            opacity: sending ? 0.6 : 1,
            transition: 'opacity 0.15s',
          }}
        >
          {sending ? 'Sending...' : 'Send Invitation'}
        </button>
      </form>
    </Layout>
  );
}
