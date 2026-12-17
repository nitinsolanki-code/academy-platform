import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef, useCallback } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function Section() {
  const { programId, sectionId } = useParams();
  const navigate = useNavigate();
  const { profile } = useUser();
  const [section, setSection] = useState(null);
  const [answers, setAnswers] = useState({});
  const [sources, setSources] = useState([]);
  const [newSource, setNewSource] = useState('');
  const [status, setStatus] = useState('draft');
  const [saveState, setSaveState] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedbackList, setFeedbackList] = useState([]);
  const saveTimer = useRef(null);
  const submissionId = useRef(null);

  useEffect(() => {
    const fetchData = async () => {
      const { data: sec } = await supabase
        .from('sections')
        .select('*')
        .eq('id', sectionId)
        .single();
      setSection(sec);

      const { data: { user } } = await supabase.auth.getUser();
      const { data: sub } = await supabase
        .from('submissions')
        .select('*')
        .eq('section_id', sectionId)
        .eq('user_id', user.id)
        .eq('version', 1)
        .maybeSingle();

      if (sub) {
        submissionId.current = sub.id;
        setAnswers(sub.answers || {});
        setSources(sub.sources || []);
        setStatus(sub.status);
      }

      // Fetch feedback for this student on this section
      const { data: fb } = await supabase
        .from('feedback')
        .select('*, evaluator:evaluator_id(display_name)')
        .eq('section_id', sectionId)
        .eq('student_id', user.id)
        .order('created_at', { ascending: false });
      setFeedbackList(fb || []);

      setLoading(false);
    };
    fetchData();
  }, [sectionId]);

  const save = useCallback(async (newAnswers, newSources) => {
    const { data: { user } } = await supabase.auth.getUser();
    setSaveState('saving');

    if (submissionId.current) {
      await supabase
        .from('submissions')
        .update({ answers: newAnswers, sources: newSources, saved_at: new Date().toISOString() })
        .eq('id', submissionId.current);
    } else {
      const { data } = await supabase
        .from('submissions')
        .insert({
          program_id: programId,
          section_id: sectionId,
          user_id: user.id,
          version: 1,
          status: 'draft',
          answers: newAnswers,
          sources: newSources
        })
        .select()
        .single();
      if (data) submissionId.current = data.id;
    }
    setSaveState('saved');
    setTimeout(() => setSaveState(''), 3000);
  }, [programId, sectionId]);

  const handleChange = (questionId, value) => {
    const updated = { ...answers, [questionId]: value };
    setAnswers(updated);

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => save(updated, sources), 1500);
  };

  const handleAddSource = () => {
    if (!newSource.trim()) return;
    const updated = [...sources, newSource.trim()];
    setSources(updated);
    setNewSource('');
    save(answers, updated);
  };

  const handleSubmit = async () => {
    if (!submissionId.current) {
      await save(answers, sources);
    }
    await supabase
      .from('submissions')
      .update({ status: 'submitted', submitted_at: new Date().toISOString() })
      .eq('id', submissionId.current);
    setStatus('submitted');
  };

  if (loading || !section) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const age = profile?.age || 16;
  const ageKey = String(age <= 12 ? 10 : 16);
  const questions = section.age_variants?.[ageKey] || section.questions?.[ageKey] || section.questions || [];

  const targetDate = section.target_date
    ? new Date(section.target_date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : null;

  const answeredCount = questions.filter(q => answers[q.id]?.trim()).length;

  const parentFeedback = feedbackList.filter(f => f.feedback_type !== 'ai');
  const aiFeedback = feedbackList.filter(f => f.feedback_type === 'ai');

  return (
    <Layout
      userName={profile?.display_name}
      backTo={`/program/${programId}`}
      backLabel="Back to challenge"
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div className="eyebrow">Section {section.sort_order} of 6</div>
        {saveState && (
          <div style={{ fontSize: '0.78rem', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)' }} />
            {saveState === 'saving' ? 'Saving...' : 'Saved just now'}
          </div>
        )}
      </div>

      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>{section.title}</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        {section.estimated_minutes && `Estimated time: ${section.estimated_minutes} minutes`}
        {targetDate && ` \u00b7 Target: ${targetDate}`}
      </p>

      {/* Feedback from parents - shown prominently when submitted */}
      {status === 'submitted' && parentFeedback.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>Feedback from your evaluator</div>
          {parentFeedback.map((fb, i) => (
            <div key={fb.id || i} className="card" style={{ padding: '16px 20px', marginBottom: 8, borderLeft: '3px solid var(--accent)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontWeight: 500, fontSize: '0.82rem' }}>
                  {fb.evaluator?.display_name || 'Parent'}
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-mid)' }}>
                  {new Date(fb.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
              </div>
              <p style={{ fontSize: '0.88rem', fontWeight: 300, lineHeight: 1.7, margin: 0 }}>{fb.comment}</p>
            </div>
          ))}
        </div>
      )}

      {/* AI Feedback - shown when available */}
      {status === 'submitted' && aiFeedback.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>AI Learning Coach</div>
          {aiFeedback.map((fb, i) => (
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
          ))}
        </div>
      )}

      {/* Objective */}
      {section.description && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Your objective</div>
          <p style={{ fontSize: '0.92rem', fontWeight: 300, lineHeight: 1.7 }}>{section.description}</p>
        </div>
      )}

      {/* Resources */}
      {section.resources?.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginBottom: 12, marginTop: 24 }}>Step 1 &mdash; Learn</div>
          {section.resources.map((res, i) => (
            <a
              key={i}
              href={res.url}
              target="_blank"
              rel="noopener noreferrer"
              className="card"
              style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px', marginBottom: 8, textDecoration: 'none' }}
            >
              <span style={{ fontSize: 20, flexShrink: 0 }}>
                {res.icon === 'video' ? '\u25B6' : res.icon === 'document' ? '\uD83D\uDCC4' : '\uD83C\uDFDB\uFE0F'}
              </span>
              <div>
                <div style={{ fontWeight: 500, fontSize: '0.85rem' }}>{res.name}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300 }}>{res.description}</div>
              </div>
            </a>
          ))}
        </>
      )}

      {/* Questions */}
      <div className="eyebrow" style={{ marginBottom: 12, marginTop: 32 }}>
        {section.resources?.length > 0 ? 'Step 2 \u2014 Complete your research' : 'Your work'}
      </div>
      <div className="card">
        {Array.isArray(questions) && questions.map((q, i) => {
          if (q.type === 'repeating') return null;
          return (
            <div className="form-group" key={q.id}>
              <label className="form-label">{i + 1}. {q.label}</label>
              <textarea
                className="form-textarea"
                placeholder={q.placeholder}
                value={answers[q.id] || ''}
                onChange={(e) => handleChange(q.id, e.target.value)}
                rows={3}
                disabled={status === 'submitted'}
              />
            </div>
          );
        })}

        <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', marginBottom: 20 }}>
          Questions answered: {answeredCount} of {questions.filter(q => q.type !== 'repeating').length}
        </div>

        {/* Sources */}
        <div className="form-group">
          <label className="form-label">Research sources</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="form-input"
              type="url"
              placeholder="Paste a link to where you found your information"
              value={newSource}
              onChange={(e) => setNewSource(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddSource()}
              style={{ flex: 1 }}
              disabled={status === 'submitted'}
            />
            <button className="btn-secondary" onClick={handleAddSource} disabled={status === 'submitted'}
              style={{ padding: '10px 20px' }}>
              Add
            </button>
          </div>
          {sources.length > 0 && (
            <div style={{ marginTop: 8 }}>
              {sources.map((s, i) => (
                <div key={i} style={{ fontSize: '0.82rem', color: 'var(--text-mid)', padding: '4px 0' }}>
                  {i + 1}. {s}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        {status !== 'submitted' ? (
          <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
            <button className="btn-secondary" onClick={() => save(answers, sources)}>
              Save draft
            </button>
            <button className="btn-primary" onClick={handleSubmit}>
              Submit for review
            </button>
          </div>
        ) : (
          <div style={{ marginTop: 24 }}>
            <span className="badge badge-submitted">Submitted</span>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-mid)', marginLeft: 12 }}>
              Your work has been submitted for review.
            </span>
          </div>
        )}
      </div>
    </Layout>
  );
}
