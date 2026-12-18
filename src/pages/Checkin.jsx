import { useParams, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

const timeOptions = ['30 min', '60 min', '90 min', '120+ min'];

export default function Checkin() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const { profile } = useUser();
  const [accomplished, setAccomplished] = useState('');
  const [timeSpent, setTimeSpent] = useState('');
  const [learned, setLearned] = useState('');
  const [needsHelp, setNeedsHelp] = useState(false);
  const [helpDetails, setHelpDetails] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const [submitError, setSubmitError] = useState('');
  const [sectionSummary, setSectionSummary] = useState(null);

  const handleSubmit = async () => {
    setSubmitError('');
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from('checkins').insert({
      program_id: programId,
      user_id: user.id,
      checkin_date: new Date().toISOString().split('T')[0],
      accomplished,
      time_spent: timeSpent,
      learned,
      needs_help: needsHelp,
      help_details: needsHelp ? helpDetails : null
    });
    if (error) {
      console.error('Check-in save error:', error);
      setSubmitError('Your check-in could not be saved. Please try again.');
      return;
    }
    setSubmitted(true);
  };

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
  });

  
  useEffect(() => {
    const fetchSummary = async () => {
      if (!profile?.id || !programId) return;
      const { data: secs } = await supabase.from('sections').select('id').eq('program_id', programId);
      const { data: subs } = await supabase.from('submissions').select('section_id, status')
        .eq('program_id', programId).eq('user_id', profile.id);
      const submitted = (subs || []).filter(s => s.status === 'submitted').length;
      setSectionSummary({ total: secs?.length || 0, submitted });
    };
    fetchSummary();
  }, [profile?.id, programId]);

return (
    <Layout userName={profile?.display_name} backTo={`/program/${programId}`} backLabel="Back to challenge">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Daily check-in</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>{today} · Takes about 2 minutes</p>

      {submitted ? (
        <div className="card fade-up" style={{ textAlign: 'center', padding: 48 }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', fontWeight: 300, marginBottom: 8 }}>
            Check-in complete
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-mid)', fontWeight: 300 }}>
            Great work today. Keep it up tomorrow.
          </p>
          <button className="btn-secondary" style={{ marginTop: 24 }}
            onClick={() => navigate(`/program/${programId}`)}>
            Back to dashboard
          </button>
        </div>
      ) : (
        <div className="card fade-up" style={{ background: 'var(--bg-card)' }}>
          <div className="form-group">
            <label className="form-label">What did you accomplish today?</label>
            <textarea className="form-textarea" style={{ background: 'var(--white)' }}
              placeholder="Today I researched..." value={accomplished}
              onChange={(e) => setAccomplished(e.target.value)} />
          </div>

          <div className="form-group">
            <label className="form-label">How much time did you spend?</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {timeOptions.map(opt => (
                <button key={opt}
                  onClick={() => setTimeSpent(opt)}
                  style={{
                    padding: '10px 20px', fontFamily: 'var(--font-sans)', fontSize: '0.82rem',
                    fontWeight: 500, border: '1px solid var(--text)',
                    background: timeSpent === opt ? 'var(--text)' : 'var(--white)',
                    color: timeSpent === opt ? 'var(--white)' : 'var(--text)',
                    cursor: 'pointer', transition: 'all var(--transition)'
                  }}>
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">What is one new thing you learned?</label>
            <textarea className="form-textarea" style={{ background: 'var(--white)' }}
              placeholder="I learned that..." value={learned}
              onChange={(e) => setLearned(e.target.value)} />
          </div>

          <div className="form-group">
            <label className="form-label">Do you need help with anything?</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setNeedsHelp(false)}
                style={{
                  padding: '10px 20px', fontFamily: 'var(--font-sans)', fontSize: '0.82rem',
                  fontWeight: 500, border: '1px solid var(--text)',
                  background: !needsHelp ? 'var(--text)' : 'var(--white)',
                  color: !needsHelp ? 'var(--white)' : 'var(--text)',
                  cursor: 'pointer', transition: 'all var(--transition)'
                }}>
                No, I'm doing well
              </button>
              <button onClick={() => setNeedsHelp(true)}
                style={{
                  padding: '10px 20px', fontFamily: 'var(--font-sans)', fontSize: '0.82rem',
                  fontWeight: 500, border: '1px solid var(--text)',
                  background: needsHelp ? 'var(--text)' : 'var(--white)',
                  color: needsHelp ? 'var(--white)' : 'var(--text)',
                  cursor: 'pointer', transition: 'all var(--transition)'
                }}>
                Yes, I have questions
              </button>
            </div>
          </div>

          {needsHelp && (
            <div className="form-group">
              <label className="form-label">What do you need help with?</label>
              <textarea className="form-textarea" style={{ background: 'var(--white)' }}
                placeholder="Describe what you need help with..."
                value={helpDetails} onChange={(e) => setHelpDetails(e.target.value)} />
            </div>
          )}

          {submitError && (
            <div style={{
              padding: '12px 16px', marginBottom: 12, background: 'var(--error-bg)',
              border: '1px solid var(--error)', color: 'var(--error)', fontSize: '0.85rem'
            }}>{submitError}</div>
          )}
          <button className="btn-primary" style={{ marginTop: 12 }} onClick={handleSubmit}
            disabled={!accomplished.trim() || !timeSpent}>
            Submit check-in
          </button>
        </div>
      )}
    </Layout>
  );
}
