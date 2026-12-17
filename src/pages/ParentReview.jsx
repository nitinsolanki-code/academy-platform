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
  const [existingFeedback, setExistingFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedbackSaved, setFeedbackSaved] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null);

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

  // Fetch existing feedback when section changes
  useEffect(() => {
    if (!selectedSection) return;
    const fetchFeedback = async () => {
      const { data: fb } = await supabase
        .from('feedback')
        .select('*, evaluator:evaluator_id(display_name)')
        .eq('section_id', selectedSection)
        .eq('student_id', studentId)
        .order('created_at', { ascending: false });
      setExistingFeedback(fb || []);
      setFeedbackSaved(false);
      setAiResult(null);
    };
    fetchFeedback();
  }, [selectedSection, studentId]);

  const handleSaveFeedback = async () => {
    if (!feedbackText.trim() || !selectedSection) return;
    const { data: { user } } = await supabase.auth.getUser();
    const { data: newFb } = await supabase.from('feedback').insert({
      program_id: programId,
      section_id: selectedSection,
      student_id: studentId,
      evaluator_id: user.id,
      comment: feedbackText,
      feedback_type: 'parent'
    }).select('*, evaluator:evaluator_id(display_name)').single();

    if (newFb) {
      setExistingFeedback(prev => [newFb, ...prev]);
    }
    setFeedbackText('');
    setFeedbackSaved(true);
    setTimeout(() => setFeedbackSaved(false), 3000);
  };

  const handleGetAiFeedback = async () => {
    if (!selectedSection) return;
    const activeSub = submissions.find(s => s.section_id === selectedSection);
    const activeSection = sections.find(s => s.id === selectedSection);
    if (!activeSub || !activeSection) return;

    setAiLoading(true);
    try {
      // Build a prompt from the section context and student answers
      const studentAge = student?.age || 16;
      const ageKey = String(studentAge <= 12 ? 10 : 16);
      const questions = activeSection.age_variants?.[ageKey] || activeSection.questions?.[ageKey] || activeSection.questions || [];

      const qaPairs = Array.isArray(questions)
        ? questions.map(q => `Q: ${q.label}\nA: ${activeSub.answers?.[q.id] || '(no answer)'}`).join('\n\n')
        : '';

      const prompt = `You are a supportive learning coach reviewing a ${studentAge}-year-old student's work for a family learning academy.

Section: ${activeSection.title}
Objective: ${activeSection.description || 'Complete the research questions'}

Student's answers:
${qaPairs}

Please provide brief, encouraging feedback (3-4 sentences) that:
1. Highlights what the student did well
2. Suggests one area for deeper thinking or improvement
3. Asks a follow-up question to extend their learning

Keep the tone warm and age-appropriate. Use the student's name: ${student?.display_name?.split(' ')[0] || 'the student'}.`;

      // Call Supabase Edge Function for AI feedback
      const { data, error } = await supabase.functions.invoke('ai-feedback', {
        body: { prompt, studentId, sectionId: selectedSection, programId }
      });

      if (error) throw error;

      const aiFeedbackText = data?.feedback || 'AI feedback is not available right now. Please check the Edge Function configuration.';

      // Save AI feedback to database
      const { data: { user } } = await supabase.auth.getUser();
      const { data: savedFb } = await supabase.from('feedback').insert({
        program_id: programId,
        section_id: selectedSection,
        student_id: studentId,
        evaluator_id: user.id,
        comment: 'AI-generated feedback',
        ai_feedback: aiFeedbackText,
        feedback_type: 'ai'
      }).select('*, evaluator:evaluator_id(display_name)').single();

      if (savedFb) {
        setExistingFeedback(prev => [savedFb, ...prev]);
      }
      setAiResult(aiFeedbackText);
    } catch (err) {
      console.error('AI feedback error:', err);
      setAiResult('AI feedback is not configured yet. To enable it, set up the ai-feedback Edge Function in Supabase with an AI API key.');
    }
    setAiLoading(false);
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

  const parentFeedback = existingFeedback.filter(f => f.feedback_type !== 'ai');
  const aiFeedbackItems = existingFeedback.filter(f => f.feedback_type === 'ai');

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
              {sub?.status === 'submitted' && ' \u2713'}
            </button>
          );
        })}
      </div>

      {/* Submission content */}
      {activeSection && (
        <div>
          <div className="eyebrow" style={{ marginBottom: 8 }}>
            Section {activeSection.sort_order} &middot; {activeSection.title}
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

              {/* AI Feedback button */}
              {activeSub.status === 'submitted' && (
                <div style={{ marginTop: 20, marginBottom: 16 }}>
                  <div className="eyebrow" style={{ marginBottom: 12 }}>AI Learning Coach</div>
                  {aiFeedbackItems.length > 0 ? (
                    aiFeedbackItems.map((fb, i) => (
                      <div key={fb.id || i} className="card" style={{ padding: '16px 20px', marginBottom: 8, borderLeft: '3px solid var(--text-mid)', background: 'var(--bg)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                          <span style={{ fontSize: 16 }}>&#x1F916;</span>
                          <span style={{ fontWeight: 500, fontSize: '0.82rem' }}>AI Coach</span>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-mid)' }}>
                            {new Date(fb.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </span>
                        </div>
                        <p style={{ fontSize: '0.88rem', fontWeight: 300, lineHeight: 1.7, margin: 0, whiteSpace: 'pre-wrap' }}>
                          {fb.ai_feedback || fb.comment}
                        </p>
                      </div>
                    ))
                  ) : aiResult ? (
                    <div className="card" style={{ padding: '16px 20px', borderLeft: '3px solid var(--text-mid)', background: 'var(--bg)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <span style={{ fontSize: 16 }}>&#x1F916;</span>
                        <span style={{ fontWeight: 500, fontSize: '0.82rem' }}>AI Coach</span>
                      </div>
                      <p style={{ fontSize: '0.88rem', fontWeight: 300, lineHeight: 1.7, margin: 0, whiteSpace: 'pre-wrap' }}>
                        {aiResult}
                      </p>
                    </div>
                  ) : (
                    <button
                      className="btn-secondary"
                      onClick={handleGetAiFeedback}
                      disabled={aiLoading}
                      style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                    >
                      {aiLoading ? (
                        <>
                          <div className="loading-spinner" style={{ width: 16, height: 16 }} />
                          Analyzing responses...
                        </>
                      ) : (
                        <>
                          <span>&#x1F916;</span>
                          Get AI feedback on this section
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="empty-state" style={{ padding: 48 }}>
              <h3>Not yet started</h3>
              <p>This section has not been started.</p>
            </div>
          )}

          {/* Previous feedback history */}
          {parentFeedback.length > 0 && (
            <div style={{ marginTop: 20, marginBottom: 16 }}>
              <div className="eyebrow" style={{ marginBottom: 12 }}>Previous feedback</div>
              {parentFeedback.map((fb, i) => (
                <div key={fb.id || i} className="card" style={{ padding: '16px 20px', marginBottom: 8, borderLeft: '3px solid var(--accent)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontWeight: 500, fontSize: '0.82rem' }}>
                      {fb.evaluator?.display_name || 'You'}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-mid)' }}>
                      {new Date(fb.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} at {new Date(fb.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.88rem', fontWeight: 300, lineHeight: 1.7, margin: 0 }}>{fb.comment}</p>
                </div>
              ))}
            </div>
          )}

          {/* Feedback form */}
          <div className="eyebrow" style={{ marginTop: 24, marginBottom: 12 }}>Add feedback</div>
          <div className="card">
            <div className="form-group">
              <label className="form-label">Section feedback for {student.display_name?.split(' ')[0]}</label>
              <textarea className="form-textarea" value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder={`What did ${student.display_name?.split(' ')[0]} do well? What could be improved?`} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button className="btn-primary" onClick={handleSaveFeedback}>Save feedback</button>
              {feedbackSaved && (
                <span style={{ fontSize: '0.82rem', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)' }} />
                  Feedback saved
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
