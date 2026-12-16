import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function ParentReview() {
  const { programId, studentId } = useParams();
  const navigate = useNavigate();
  const { profile } = useUser();
  const [student, setStudent] = useState(null);
  const [sections, setSections] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedSection, setSelectedSection] = useState(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: s } = await supabase.from('users').select('*').eq('id', studentId).single();
      setStudent(s);

      const { data: secs } = await supabase
        .from('sections').select('*').eq('program_id', programId).order('sort_order');
      setSections(secs || []);

      const { data: subs } = await supabase
        .from('submissions').select('*').eq('program_id', programId).eq('user_id', studentId);
      setSubmissions(subs || []);

      if (secs?.length) setSelectedSection(secs[0].id);
      setLoading(false);
    };
    fetch();
  }, [programId, studentId]);

  const handleSaveFeedback = async () => {
    if (!feedbackText.trim() || !selectedSection) return;
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('feedback').insert({
      program_id: programId,
      section_id: selectedSection,
      student_id: studentId,
      evaluator_id: user.id,
      comment: feedbackText
    });
    setFeedbackText('');
  };

  if (loading || !student) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const activeSub = submissions.find(s => s.section_id === selectedSection);
  const activeSection = sections.find(s => s.id === selectedSection);

  // Build question label map from the section's age-differentiated questions
  const getQuestionLabel = (questionId) => {
    if (!activeSection) return questionId;
    const studentAge = student?.age || 16;
    const ageKey = String(studentAge <= 12 ? 10 : 16);
    const questions = activeSection.age_variants?.[ageKey] || activeSection.questions?.[ageKey] || activeSection.questions || [];
    if (Array.isArray(questions)) {
      const q = questions.find(q => q.id === questionId);
      if (q) return q.label;
    }
    return questionId;
  };

  return (
    <Layout userName={profile?.display_name} backTo={`/parent/program/${programId}`} backLabel="Back to program">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>
        {student.display_name}'s submissions
      </h1>

      {/* Section tabs */}
      <div className="app-tabs" style={{ marginBottom: 24 }}>
        {sections.map(sec => {
          const sub = submissions.find(s => s.section_id === sec.id);
          return (
            <button key={sec.id}
              className={`app-tab ${selectedSection === sec.id ? 'active' : ''}`}
              onClick={() => setSelectedSection(sec.id)}>
              {sec.title.length > 20 ? sec.title.substring(0, 18) + '...' : sec.title}
              {sub?.status === 'submitted' && ' ✓'}
            </button>
          );
        })}
      </div>

      {/* Submission content */}
      {activeSection && (
        <div>
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Section {activeSection.sort_order} · {activeSection.title}
          </div>
          {activeSub ? (
            <>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-mid)', marginBottom: 16 }}>
                <span className={`badge badge-${activeSub.status === 'submitted' ? 'submitted' : 'behind'}`} style={{ marginRight: 8 }}>
                  {activeSub.status === 'submitted' ? 'Submitted' : 'Draft'}
                </span>
                Last saved {new Date(activeSub.saved_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} at {new Date(activeSub.saved_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
              </p>
              {Object.entries(activeSub.answers || {}).map(([key, value], idx) => (
                <div key={key} className="card" style={{ padding: '16px 20px', marginBottom: 8, background: 'var(--bg)' }}>
                  <div style={{ fontWeight: 500, fontSize: '0.82rem', marginBottom: 6 }}>
                    {idx + 1}. {getQuestionLabel(key)}
                  </div>
                  <div style={{ fontSize: '0.85rem', color: value ? 'var(--text)' : 'var(--text-mid)', fontWeight: 300, lineHeight: 1.6 }}>
                    {value || '(no answer yet)'}
                  </div>
                </div>
              ))}

              {activeSub.sources?.length > 0 && (
                <div style={{ marginTop: 12, marginBottom: 16 }}>
                  <div className="eyebrow" style={{ marginBottom: 8 }}>Research sources</div>
                  {activeSub.sources.map((s, i) => (
                    <div key={i} style={{ fontSize: '0.82rem', color: 'var(--text-mid)', padding: '4px 0' }}>
                      {i + 1}. <a href={s} target="_blank" rel="noopener" style={{ color: 'var(--text)' }}>{s}</a>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="empty-state" style={{ padding: 48 }}>
              <h3>Not yet started</h3>
              <p>This section has not been started.</p>
            </div>
          )}

          {/* Feedback form */}
          <div className="eyebrow" style={{ marginTop: 24, marginBottom: 12 }}>Your feedback</div>
          <div className="card">
            <div className="form-group">
              <label className="form-label">Section feedback for {student.display_name?.split(' ')[0]}</label>
              <textarea className="form-textarea" value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder={`What did ${student.display_name?.split(' ')[0]} do well? What could be improved?`} />
            </div>
            <button className="btn-primary" onClick={handleSaveFeedback}>Save feedback</button>
          </div>
        </div>
      )}
    </Layout>
  );
}
