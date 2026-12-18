import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef, useCallback } from 'react';

// Celebration confetti
function Confetti() {
  const [particles] = useState(() => Array.from({ length: 40 }, (_, i) => ({
    id: i, x: Math.random() * 100, delay: Math.random() * 0.5,
    color: ['#C9A96E', '#4A7C59', '#D4C4B0', '#1A1C1E', '#8B3A3A'][Math.floor(Math.random() * 5)],
    size: 4 + Math.random() * 6, duration: 1.5 + Math.random()
  })));
  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none', zIndex: 9999, overflow: 'hidden' }}>
      {particles.map(p => (
        <div key={p.id} style={{
          position: 'absolute', left: `${p.x}%`, top: -10, width: p.size, height: p.size,
          background: p.color, borderRadius: Math.random() > 0.5 ? '50%' : 0,
          animation: `confettiFall ${p.duration}s ease-in ${p.delay}s forwards`
        }} />
      ))}
      <style>{`@keyframes confettiFall { to { transform: translateY(110vh) rotate(720deg); opacity: 0; } }`}</style>
    </div>
  );
}
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

// Repeating field group component (e.g., 5 business ideas)
function RepeatingFieldGroup({ question, answers, onFieldChange, disabled, ideaNames }) {
  const { id: groupId, count, fields } = question;
  const items = Array.from({ length: count }, (_, i) => i + 1);

  return (
    <div>
      {items.map(num => {
        const ideaLabel = ideaNames?.[num - 1];
        return (
          <div key={`${groupId}_${num}`} className="card" style={{
            padding: '20px 24px', marginBottom: 16,
            border: '1px solid var(--border)', background: 'var(--bg)'
          }}>
            <div style={{
              fontWeight: 600, fontSize: '0.92rem', marginBottom: 16,
              paddingBottom: 12, borderBottom: '1px solid var(--border)'
            }}>
              {groupId === 'research' && ideaLabel
                ? `Business ${num}: ${ideaLabel}`
                : `Business Idea ${num}`
              }
            </div>
            {fields.map(field => {
              const key = `${groupId}_${num}_${field.id}`;
              return (
                <div className="form-group" key={key} style={{ marginBottom: 12 }}>
                  <label className="form-label" style={{ fontSize: '0.82rem' }}>{field.label}</label>
                  {field.type === 'number' ? (
                    <input
                      className="form-input"
                      type="number"
                      placeholder={field.placeholder || ''}
                      value={answers[key] || ''}
                      onChange={(e) => onFieldChange(key, e.target.value)}
                      disabled={disabled}
                      style={{ maxWidth: 200 }}
                    />
                  ) : (
                    <textarea
                      className="form-textarea"
                      placeholder={field.placeholder || ''}
                      value={answers[key] || ''}
                      onChange={(e) => onFieldChange(key, e.target.value)}
                      rows={2}
                      disabled={disabled}
                    />
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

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
  const [saveError, setSaveError] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedbackList, setFeedbackList] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [confidence, setConfidence] = useState('');
  const [ideaNames, setIdeaNames] = useState([]);
  const [allSections, setAllSections] = useState([]);
  const [showConfetti, setShowConfetti] = useState(false);
  const [sessionStart] = useState(() => Date.now());
  const saveTimer = useRef(null);
  const submissionId = useRef(null);
  const pendingSave = useRef(null);

  useEffect(() => {
    const fetchData = async () => {
      const { data: sec } = await supabase
        .from('sections')
        .select('*')
        .eq('id', sectionId)
        .single();
      setSection(sec);

      // Fetch all sections for navigation
      if (sec) {
        const { data: allSecs } = await supabase
          .from('sections').select('id, title, sort_order')
          .eq('program_id', sec.program_id).order('sort_order');
        setAllSections(allSecs || []);
      }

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

      // Fetch feedback
      const { data: fb } = await supabase
        .from('feedback')
        .select('*, evaluator:evaluator_id(display_name)')
        .eq('section_id', sectionId)
        .eq('student_id', user.id)
        .order('created_at', { ascending: false });
      setFeedbackList(fb || []);

      // For Section 3 (research), fetch business names from Section 2
      if (sec?.sort_order === 3) {
        const { data: sec2 } = await supabase
          .from('sections')
          .select('id')
          .eq('program_id', sec.program_id)
          .eq('sort_order', 2)
          .single();
        if (sec2) {
          const { data: ideaSub } = await supabase
            .from('submissions')
            .select('answers')
            .eq('section_id', sec2.id)
            .eq('user_id', user.id)
            .eq('version', 1)
            .maybeSingle();
          if (ideaSub?.answers) {
            const names = [];
            for (let i = 1; i <= 5; i++) {
              names.push(ideaSub.answers[`idea_${i}_name`] || `Idea ${i}`);
            }
            setIdeaNames(names);
          }
        }
      }

      setLoading(false);
    };
    fetchData();
  }, [sectionId]);

  // Keyboard shortcuts: Ctrl+S to save, Ctrl+Enter to submit
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (status !== 'submitted') save(answers, sources);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const save = useCallback(async (newAnswers, newSources) => {
    const { data: { user } } = await supabase.auth.getUser();
    setSaveState('saving');
    setSaveError('');

    try {
      if (submissionId.current) {
        const { error } = await supabase
          .from('submissions')
          .update({ answers: newAnswers, sources: newSources, saved_at: new Date().toISOString() })
          .eq('id', submissionId.current);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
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
        if (error) throw error;
        if (data) submissionId.current = data.id;
      }
      setSaveState('saved');
      pendingSave.current = null;
      setTimeout(() => setSaveState(''), 3000);
    } catch (err) {
      console.error('Save failed:', err);
      setSaveState('');
      setSaveError('Your work could not be saved. Please check your connection and try again.');
      pendingSave.current = { answers: newAnswers, sources: newSources };
    }
  }, [programId, sectionId]);

  const handleChange = (questionId, value) => {
    const updated = { ...answers, [questionId]: value };
    setAnswers(updated);
    setSaveError('');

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

  const handleRemoveSource = (index) => {
    const updated = sources.filter((_, i) => i !== index);
    setSources(updated);
    save(answers, updated);
  };

  const handleRetry = () => {
    if (pendingSave.current) {
      save(pendingSave.current.answers, pendingSave.current.sources);
    } else {
      save(answers, sources);
    }
  };

  const handleSubmit = async () => {
    if (submitting) return;

    // Flush pending autosave
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }

    // Count answered fields
    const ageVal = profile?.age || 16;
    const ak = String(ageVal <= 12 ? 10 : 16);
    const qs = section.age_variants?.[ak] || section.questions?.[ak] || section.questions || [];

    let totalRequired = 0;
    let totalAnswered = 0;
    for (const q of (Array.isArray(qs) ? qs : [])) {
      if (q.type === 'repeating') {
        const reqFields = q.fields; // All fields count toward submission completeness
        totalRequired += reqFields.length * q.count;
        for (let n = 1; n <= q.count; n++) {
          for (const f of reqFields) {
            if (answers[`${q.id}_${n}_${f.id}`]?.trim()) totalAnswered++;
          }
        }
      } else {
        totalRequired++;
        if (answers[q.id]?.trim()) totalAnswered++;
      }
    }

    if (totalAnswered === 0) {
      setSaveError('Please answer at least some questions before submitting.');
      return;
    }

    if (totalAnswered < Math.ceil(totalRequired * 0.5)) {
      const proceed = window.confirm(
        `You have answered ${totalAnswered} of ${totalRequired} questions. Are you sure you want to submit?`
      );
      if (!proceed) return;
    }

    setSubmitting(true);
    setSaveError('');

    try {
      // Save latest answers first
      if (!submissionId.current) {
        await save(answers, sources);
      } else {
        const { error: saveErr } = await supabase
          .from('submissions')
          .update({ answers, sources, saved_at: new Date().toISOString() })
          .eq('id', submissionId.current);
        if (saveErr) throw saveErr;
      }

      const { error: submitErr } = await supabase
        .from('submissions')
        .update({ status: 'submitted', submitted_at: new Date().toISOString() })
        .eq('id', submissionId.current);
      if (submitErr) throw submitErr;

      setStatus('submitted');
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 3000);
    } catch (err) {
      console.error('Submit failed:', err);
      setSaveError('Submission failed. Your answers are saved but could not be marked as submitted. Please try again.');
    }
    setSubmitting(false);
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

  // Count answered questions (including repeating fields)
  let answeredCount = 0;
  let totalCount = 0;
  for (const q of (Array.isArray(questions) ? questions : [])) {
    if (q.type === 'repeating') {
      for (let n = 1; n <= q.count; n++) {
        for (const f of q.fields) {
          totalCount++;
          if (answers[`${q.id}_${n}_${f.id}`]?.toString().trim()) answeredCount++;
        }
      }
    } else {
      totalCount++;
      if (answers[q.id]?.trim()) answeredCount++;
    }
  }

  const parentFeedback = feedbackList.filter(f => f.feedback_type !== 'ai');
  const aiFeedback = feedbackList.filter(f => f.feedback_type === 'ai');

  return (
    <Layout
      userName={profile?.display_name}
      backTo={`/program/${programId}`}
      backLabel="Back to challenge"
    >
      {showConfetti && <Confetti />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div className="eyebrow">Section {section.sort_order} of {allSections.length || '?'}</div>
        {saveState === 'saving' && (
          <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <div className="loading-spinner" style={{ width: 12, height: 12 }} />
            Saving...
          </div>
        )}
        {saveState === 'saved' && (
          <div style={{ fontSize: '0.78rem', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)' }} />
            Saved just now
          </div>
        )}
      </div>

      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>{section.title}</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        {section.estimated_minutes && `Estimated time: ${section.estimated_minutes} minutes`}
        {targetDate && ` \u00b7 Target: ${targetDate}`}
      </p>

      {/* Save error banner */}
      {saveError && (
        <div style={{
          padding: '12px 16px', marginBottom: 16, borderRadius: 8,
          background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b',
          fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
        }}>
          <span>{saveError}</span>
          <button onClick={handleRetry} style={{
            background: '#991b1b', color: 'white', border: 'none', borderRadius: 6,
            padding: '6px 14px', fontSize: '0.82rem', cursor: 'pointer'
          }}>
            Retry
          </button>
        </div>
      )}

      {/* Parent feedback */}
      {status === 'submitted' && parentFeedback.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>Feedback from your evaluator</div>
          {parentFeedback.map((fb, i) => (
            <div key={fb.id || i} className="card" style={{ padding: '16px 20px', marginBottom: 8, borderLeft: '3px solid var(--accent)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontWeight: 500, fontSize: '0.82rem' }}>{fb.evaluator?.display_name || 'Parent'}</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-mid)' }}>
                  {new Date(fb.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
              </div>
              <p style={{ fontSize: '0.88rem', fontWeight: 300, lineHeight: 1.7, margin: 0 }}>{fb.comment}</p>
            </div>
          ))}
        </div>
      )}

      {/* AI Feedback */}
      {status === 'submitted' && aiFeedback.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>AI Learning Coach</div>
          {aiFeedback.map((fb, i) => (
            <div key={fb.id || i} className="card" style={{ padding: '16px 20px', marginBottom: 8, borderLeft: '3px solid var(--text-mid)', background: 'var(--bg)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span style={{ fontSize: 16 }}>&#x1F916;</span>
                <span style={{ fontWeight: 500, fontSize: '0.82rem' }}>AI Coach</span>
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
            <a key={i} href={res.url} target="_blank" rel="noopener noreferrer" className="card"
              style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px', marginBottom: 8, textDecoration: 'none' }}>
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

      {Array.isArray(questions) && questions.map((q, i) => {
        if (q.type === 'repeating') {
          return (
            <RepeatingFieldGroup
              key={q.id}
              question={q}
              answers={answers}
              onFieldChange={handleChange}
              disabled={status === 'submitted'}
              ideaNames={ideaNames}
            />
          );
        }
        return (
          <div className="card" key={q.id} style={{ marginBottom: 8 }}>
            <div className="form-group">
              <label className="form-label">{i + 1}. {q.label || q.text}</label>
              <textarea
                className="form-textarea"
                placeholder={q.placeholder}
                value={answers[q.id] || ''}
                onChange={(e) => handleChange(q.id, e.target.value)}
                rows={3}
                disabled={status === 'submitted'}
              />
              {answers[q.id]?.trim() && (() => {
                const wc = answers[q.id].trim().split(/\s+/).length;
                const quality = wc >= 40 ? { label: 'Thorough', color: 'var(--success)' } : wc >= 15 ? { label: 'Good', color: 'var(--text-mid)' } : { label: 'Too short', color: 'var(--warning)' };
                return (
                  <div style={{ fontSize: '0.72rem', color: quality.color, marginTop: 4, textAlign: 'right' }}>
                    {wc} words · {quality.label}
                  </div>
                );
              })()}
            </div>
          </div>
        );
      })}

      {/* Completion checklist */}
      {status !== 'submitted' && totalCount > 0 && (
        <div className="card" style={{ marginTop: 16, padding: '16px 20px', background: 'var(--bg-card)' }}>
          <div className="eyebrow" style={{ marginBottom: 10 }}>Ready to submit?</div>
          {[
            { label: 'Answer all questions', done: answeredCount === totalCount, detail: `${answeredCount}/${totalCount} answered` },
            { label: 'Add at least one research source', done: sources.length > 0, detail: `${sources.length} source${sources.length !== 1 ? 's' : ''}` },
            { label: 'Review your answers for quality', done: answeredCount > 0, detail: answeredCount > 0 ? 'Check for complete sentences' : '' },
          ].map((item, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', fontSize: '0.85rem', fontWeight: 300 }}>
              <span style={{ width: 18, height: 18, borderRadius: 2, border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', background: item.done ? 'var(--success-bg)' : 'transparent', color: item.done ? 'var(--success)' : 'var(--text-light)' }}>
                {item.done ? '✓' : ''}
              </span>
              <span style={{ flex: 1, color: item.done ? 'var(--text)' : 'var(--text-mid)' }}>{item.label}</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-light)' }}>{item.detail}</span>
            </div>
          ))}
        </div>
      )}

      {/* Print section */}
      {status === 'submitted' && (
        <div style={{ marginTop: 16, textAlign: 'right' }}>
          <button className="btn-secondary" style={{ padding: '8px 16px', fontSize: '0.65rem' }}
            onClick={() => window.print()}>
            🖨️ Print this section
          </button>
        </div>
      )}

      {/* Progress and sources */}
      <div className="card" style={{ marginTop: 16 }}>
        <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', marginBottom: 20 }}>
          Questions answered: {answeredCount} of {totalCount}
          {totalCount > 0 && (
            <div style={{ marginTop: 8, height: 4, borderRadius: 2, background: 'var(--border)', overflow: 'hidden' }}>
              <div style={{
                width: `${Math.round((answeredCount / totalCount) * 100)}%`,
                height: '100%', borderRadius: 2,
                background: answeredCount === totalCount ? 'var(--success)' : 'var(--accent)',
                transition: 'width 0.3s ease'
              }} />
            </div>
          )}
        </div>

        <div className="form-group">
          <label className="form-label">Research sources</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="form-input" type="url"
              placeholder="Paste a link to where you found your information"
              value={newSource} onChange={(e) => setNewSource(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddSource()}
              style={{ flex: 1 }} disabled={status === 'submitted'} />
            <button className="btn-secondary" onClick={handleAddSource}
              disabled={status === 'submitted'} style={{ padding: '10px 20px' }}>Add</button>
          </div>
          {sources.length > 0 && (
            <div style={{ marginTop: 8 }}>
              {sources.map((s, i) => (
                <div key={i} style={{ fontSize: '0.82rem', color: 'var(--text-mid)', padding: '4px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span>{i + 1}. <a href={s} target="_blank" rel="noopener" style={{ color: 'var(--text)' }}>
                    {s.length > 60 ? s.substring(0, 57) + '...' : s}
                  </a></span>
                  {status !== 'submitted' && (
                    <button onClick={() => handleRemoveSource(i)} style={{
                      background: 'none', border: 'none', color: 'var(--text-mid)',
                      cursor: 'pointer', fontSize: '0.75rem', padding: '2px 6px'
                    }}>&times;</button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Self-assessment */}
        {status !== 'submitted' && answeredCount > 0 && (
          <div style={{ marginTop: 20, marginBottom: 8 }}>
            <label className="form-label">How confident are you in your answers?</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {['Not sure yet', 'Somewhat confident', 'Confident', 'Very confident'].map(opt => (
                <button key={opt} onClick={() => setConfidence(opt)}
                  style={{
                    padding: '8px 14px', fontSize: '0.78rem', fontWeight: 300, cursor: 'pointer',
                    fontFamily: 'var(--font-sans)',
                    background: confidence === opt ? 'var(--text)' : 'var(--bg)',
                    color: confidence === opt ? 'var(--bg)' : 'var(--text)',
                    border: '1px solid var(--text)', transition: 'all 0.2s'
                  }}>{opt}</button>
              ))}
            </div>
          </div>
        )}

        {status !== 'submitted' ? (
          <div style={{ display: 'flex', gap: 12, marginTop: 24, alignItems: 'center' }}>
            <button className="btn-secondary" onClick={() => save(answers, sources)}
              disabled={saveState === 'saving'}>Save draft</button>
            <button className="btn-primary" onClick={handleSubmit}
              disabled={submitting || saveState === 'saving'}>
              {submitting ? 'Submitting...' : 'Submit for review'}
            </button>
          </div>
        ) : (
          <div style={{ marginTop: 24 }}>
            <span className="badge badge-submitted">Submitted</span>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-mid)', marginLeft: 12 }}>
              Your work has been submitted for review.
            </span>
            {section?.v1_snapshot && (
              <span style={{ fontSize: '0.72rem', color: 'var(--success)', marginLeft: 8 }}>
                (Version 2 — Version 1 preserved)
              </span>
            )}
            <div style={{ marginTop: 16 }}>
              <button className="btn-secondary" style={{ fontSize: '0.7rem', padding: '8px 16px' }}
                onClick={async () => {
                  if (!window.confirm('Unlock this section for Version 2? Your Version 1 answers will be preserved for comparison.')) return;
                  const { error } = await supabase
                    .from('submissions')
                    .update({
                      status: 'draft',
                      v1_snapshot: answers,
                      v1_sources: sources,
                      v1_submitted_at: new Date().toISOString(),
                      current_version: 2,
                    })
                    .eq('id', submissionId.current);
                  if (!error) setStatus('draft');
                }}>
                Unlock for Version 2
              </button>
            </div>
          </div>
        )}
      </div>
      {/* Session timer */}
      <div style={{ textAlign: 'center', padding: '12px 0', marginTop: 16, fontSize: '0.75rem', color: 'var(--text-light)' }}>
        Session time: {Math.floor((Date.now() - sessionStart) / 60000)} min
      </div>

      {/* Section navigation */}
      {allSections.length > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, marginBottom: 16 }}>
          {(() => {
            const currentIdx = allSections.findIndex(s => s.id === sectionId);
            const prev = currentIdx > 0 ? allSections[currentIdx - 1] : null;
            const next = currentIdx < allSections.length - 1 ? allSections[currentIdx + 1] : null;
            return (
              <>
                {prev ? (
                  <button className="btn-secondary" style={{ padding: '10px 16px', fontSize: '0.7rem' }}
                    onClick={() => navigate(`/program/${programId}/section/${prev.id}`)}>
                    ← {prev.title}
                  </button>
                ) : <div />}
                {next ? (
                  <button className="btn-secondary" style={{ padding: '10px 16px', fontSize: '0.7rem' }}
                    onClick={() => navigate(`/program/${programId}/section/${next.id}`)}>
                    {next.title} →
                  </button>
                ) : <div />}
              </>
            );
          })()}
        </div>
      )}
    </Layout>
  );
}
