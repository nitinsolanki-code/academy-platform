import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

// Escape HTML to prevent XSS in PDF export
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Validate URL for PDF export — only allow http/https
function safeUrl(url) {
  if (!url) return '#';
  try {
    const u = new URL(url);
    return ['http:', 'https:'].includes(u.protocol) ? escapeHtml(url) : '#';
  } catch { return '#'; }
}

// Per-question inline comment
function QuestionComment({ questionId, sectionId, studentId, programId, existingComments }) {
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);
  const comments = (Array.isArray(existingComments) ? existingComments : []).filter(c => {
    try { const d = JSON.parse(c.comment); return d.questionId === questionId; } catch { return false; }
  });

  const handleSave = async () => {
    if (!text.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('feedback').insert({
      program_id: programId, section_id: sectionId, student_id: studentId,
      evaluator_id: user.id,
      comment: JSON.stringify({ questionId, text: text.trim() }),
      feedback_type: 'inline'
    });
    setText('');
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed var(--border)' }}>
      {comments.map((c, i) => {
        let parsed;
        try { parsed = JSON.parse(c.comment); } catch { return null; }
        return (
          <div key={c.id || i} style={{
            fontSize: '0.82rem', fontWeight: 300, color: 'var(--text-mid)',
            padding: '6px 10px', background: 'rgba(212, 196, 176, 0.15)',
            marginBottom: 4, borderLeft: '2px solid var(--accent)'
          }}>
            <span style={{ fontWeight: 500, fontSize: '0.75rem' }}>
              {c.evaluator?.display_name?.split(' ')[0] || 'Parent'}:
            </span>{' '}
            {parsed.text}
          </div>
        );
      })}
      <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
        <input
          type="text"
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSave()}
          placeholder="Add a note on this answer..."
          style={{
            flex: 1, padding: '6px 10px', fontSize: '0.8rem', border: '1px solid var(--border)',
            background: 'var(--bg)', fontFamily: 'var(--font-sans)', outline: 'none',
            fontWeight: 300, color: 'var(--text)'
          }}
        />
        <button onClick={handleSave} style={{
          padding: '6px 12px', fontSize: '0.72rem', fontWeight: 500,
          background: 'none', border: '1px solid var(--border)', cursor: 'pointer',
          color: 'var(--text)', fontFamily: 'var(--font-sans)', letterSpacing: 1, textTransform: 'uppercase'
        }}>
          {saved ? '✓' : 'Note'}
        </button>
      </div>
    </div>
  );
}

// Renders answers for a section with inline comment support
function AnswerDisplay({ answers, questions, student, sectionId, studentId, programId, inlineComments }) {
  if (!questions || !Array.isArray(questions)) return null;

  return questions.map((q, qi) => {
    if (q.type === 'repeating') {
      const items = Array.from({ length: q.count }, (_, i) => i + 1);
      return (
        <div key={q.id}>
          {items.map(num => {
            const hasAnyAnswer = q.fields.some(f =>
              answers[`${q.id}_${num}_${f.id}`]?.toString().trim()
            );
            if (!hasAnyAnswer) return null;

            return (
              <div key={`${q.id}_${num}`} className="card" style={{
                padding: '16px 20px', marginBottom: 12,
                border: '1px solid var(--border)', background: 'var(--bg)'
              }}>
                <div style={{
                  fontWeight: 600, fontSize: '0.88rem', marginBottom: 12,
                  paddingBottom: 8, borderBottom: '1px solid var(--border)'
                }}>
                  {q.id === 'idea'
                    ? `Business Idea ${num}: ${answers[`${q.id}_${num}_name`] || '(unnamed)'}`
                    : `Business ${num}: ${answers[`research_${num}_name`] || answers[`idea_${num}_name`] || `#${num}`}`
                  }
                </div>
                {q.fields.map(field => {
                  const key = `${q.id}_${num}_${field.id}`;
                  const value = answers[key];
                  if (!value?.toString().trim()) return null;
                  return (
                    <div key={key} style={{ marginBottom: 8 }}>
                      <div style={{ fontWeight: 500, fontSize: '0.78rem', color: 'var(--text-mid)', marginBottom: 2 }}>
                        {field.label}
                      </div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 300, lineHeight: 1.6 }}>
                        {field.type === 'number' ? `$${Number(value).toLocaleString()}` : value}
                      </div>
                    </div>
                  );
                })}
                <QuestionComment questionId={`${q.id}_${num}`} sectionId={sectionId}
                  studentId={studentId} programId={programId} existingComments={inlineComments} />
              </div>
            );
          })}
        </div>
      );
    }

    const value = answers[q.id];
    return (
      <div key={q.id} className="card" style={{ padding: '16px 20px', marginBottom: 8, background: 'var(--bg)' }}>
        <div style={{ fontWeight: 500, fontSize: '0.82rem', marginBottom: 6 }}>
          {qi + 1}. {q.label}
        </div>
        <div style={{ fontSize: '0.85rem', color: value ? 'var(--text)' : 'var(--text-mid)', fontWeight: 300, lineHeight: 1.6 }}>
          {value || '(no answer yet)'}
        </div>
        <QuestionComment questionId={q.id} sectionId={sectionId}
          studentId={studentId} programId={programId} existingComments={inlineComments} />
      </div>
    );
  });
}

export default function ParentReview() {
  const { programId, studentId } = useParams();
  const navigate = useNavigate();
  const { profile } = useUser();
  const [student, setStudent] = useState(null);
  const [program, setProgram] = useState(null);
  const [sections, setSections] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedSection, setSelectedSection] = useState(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [existingFeedback, setExistingFeedback] = useState([]);
  const [inlineComments, setInlineComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedbackSaved, setFeedbackSaved] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null);

  useEffect(() => {
    const fetch = async () => {
      const { data: s } = await supabase.from('users').select('*').eq('id', studentId).single();
      setStudent(s);

      const { data: prog } = await supabase.from('programs').select('*').eq('id', programId).single();
      setProgram(prog);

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

  // Fetch feedback when section changes
  useEffect(() => {
    if (!selectedSection) return;
    const fetchFeedback = async () => {
      const { data: fb } = await supabase
        .from('feedback')
        .select('*, evaluator:evaluator_id(display_name)')
        .eq('section_id', selectedSection)
        .eq('student_id', studentId)
        .order('created_at', { ascending: false });
      const all = fb || [];
      setExistingFeedback(all.filter(f => f.feedback_type !== 'inline'));
      setInlineComments(all.filter(f => f.feedback_type === 'inline'));
      setFeedbackSaved(false);
      setAiResult(null);
    };
    fetchFeedback();
  }, [selectedSection, studentId]);

  // PDF export
  const handleExportPDF = () => {
    const printWindow = window.open('', '_blank');
    const studentName = student?.display_name || 'Student';
    const progTitle = program?.title || 'Program';

    let html = `<!DOCTYPE html><html><head><title>${studentName} - ${progTitle}</title>
    <style>
      body { font-family: Georgia, serif; max-width: 700px; margin: 40px auto; color: #1A1C1E; line-height: 1.7; }
      h1 { font-size: 1.8rem; font-weight: 300; border-bottom: 2px solid #1A1C1E; padding-bottom: 8px; }
      h2 { font-size: 1.2rem; font-weight: 400; margin-top: 32px; color: #555; text-transform: uppercase; letter-spacing: 2px; font-size: 0.7rem; }
      h3 { font-size: 1.1rem; font-weight: 400; margin-top: 24px; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
      .question { font-weight: 600; font-size: 0.9rem; margin-top: 16px; }
      .answer { font-weight: 300; font-size: 0.95rem; margin: 4px 0 12px; }
      .meta { color: #888; font-size: 0.8rem; }
      .sources a { color: #1A1C1E; }
      .comment { font-size: 0.85rem; color: #666; border-left: 2px solid #D4C4B0; padding-left: 10px; margin: 8px 0; }
      @media print { body { margin: 20px; } }
    </style></head><body>`;

    html += `<h1>${escapeHtml(studentName)}</h1>`;
    html += `<p class="meta">${escapeHtml(progTitle)} · ${escapeHtml(program?.program_name || 'Solanki Family Academy')}</p>`;
    html += `<p class="meta">Exported ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>`;

    for (const sec of sections) {
      const sub = submissions.find(s => s.section_id === sec.id);
      html += `<h2>Section ${sec.sort_order}</h2>`;
      html += `<h3>${escapeHtml(sec.title)}</h3>`;

      if (!sub) {
        html += `<p class="meta">Not started</p>`;
        continue;
      }

      const studentAge = student?.age || 16;
      const ageKey = String(studentAge <= 12 ? 10 : 16);
      const questions = sec.questions?.[ageKey] || sec.questions || [];

      if (Array.isArray(questions)) {
        for (const q of questions) {
          if (q.type === 'repeating') {
            for (let n = 1; n <= q.count; n++) {
              const hasAnswer = q.fields.some(f => sub.answers?.[`${q.id}_${n}_${f.id}`]?.toString().trim());
              if (!hasAnswer) continue;
              html += `<div style="margin: 12px 0; padding: 12px; border: 1px solid #eee;">`;
              const name = sub.answers?.[`${q.id}_${n}_name`] || `#${n}`;
              html += `<div style="font-weight: 600; margin-bottom: 8px;">${q.id === 'idea' ? 'Business Idea' : 'Business'} ${n}: ${escapeHtml(name)}</div>`;
              for (const f of q.fields) {
                const val = sub.answers?.[`${q.id}_${n}_${f.id}`];
                if (val?.toString().trim()) {
                  html += `<div class="question">${escapeHtml(f.label)}</div>`;
                  html += `<div class="answer">${f.type === 'number' ? '$' + Number(val).toLocaleString() : escapeHtml(val)}</div>`;
                }
              }
              html += `</div>`;
            }
          } else {
            html += `<div class="question">${escapeHtml(q.label)}</div>`;
            html += `<div class="answer">${escapeHtml(sub.answers?.[q.id] || '(no answer)')}</div>`;
          }
        }
      }

      if (sub.sources?.length) {
        html += `<div class="sources"><strong>Sources:</strong><br/>`;
        sub.sources.forEach((s, i) => { html += `${i + 1}. <a href="${safeUrl(s)}">${escapeHtml(s)}</a><br/>`; });
        html += `</div>`;
      }

      html += `<p class="meta">Status: ${sub.status} · Last saved: ${new Date(sub.saved_at).toLocaleDateString()}</p>`;
    }

    html += `</body></html>`;
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 500);
  };

  const [feedbackError, setFeedbackError] = useState('');

  const handleSaveFeedback = async () => {
    if (!feedbackText.trim() || !selectedSection) return;
    setFeedbackError('');
    const { data: { user } } = await supabase.auth.getUser();
    const { data: newFb, error } = await supabase.from('feedback').insert({
      program_id: programId, section_id: selectedSection, student_id: studentId,
      evaluator_id: user.id, comment: feedbackText, feedback_type: 'parent'
    }).select('*, evaluator:evaluator_id(display_name)').single();

    if (error) {
      console.error('Feedback save error:', error);
      setFeedbackError('Feedback could not be saved. Please try again.');
      return;
    }
    if (newFb) setExistingFeedback(prev => [newFb, ...prev]);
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
      const studentAge = student?.age || 16;
      const ageKey = String(studentAge <= 12 ? 10 : 16);
      const questions = activeSection.questions?.[ageKey] || activeSection.questions || [];
      let qaPairs = '';
      if (Array.isArray(questions)) {
        for (const q of questions) {
          if (q.type === 'repeating') {
            for (let n = 1; n <= q.count; n++) {
              const hasAnswer = q.fields.some(f => activeSub.answers?.[`${q.id}_${n}_${f.id}`]?.toString().trim());
              if (!hasAnswer) continue;
              qaPairs += `\n--- ${q.id === 'idea' ? 'Business Idea' : 'Business'} ${n} ---\n`;
              for (const f of q.fields) {
                const val = activeSub.answers?.[`${q.id}_${n}_${f.id}`] || '(no answer)';
                qaPairs += `${f.label}: ${val}\n`;
              }
            }
          } else {
            qaPairs += `Q: ${q.label}\nA: ${activeSub.answers?.[q.id] || '(no answer)'}\n\n`;
          }
        }
      }

      const prompt = `You are a supportive learning coach reviewing a ${studentAge}-year-old student's work for a family learning academy.\n\nSection: ${activeSection.title}\nObjective: ${activeSection.description || 'Complete the research questions'}\n\nStudent's answers:\n${qaPairs}\n\nPlease provide brief, encouraging feedback (3-4 sentences) that:\n1. Highlights what the student did well\n2. Suggests one area for deeper thinking or improvement\n3. Asks a follow-up question to extend their learning\n\nKeep the tone warm and age-appropriate. Use the student's name: ${student?.display_name?.split(' ')[0] || 'the student'}.`;

      const { data, error } = await supabase.functions.invoke('ai-feedback', {
        body: { prompt, studentId, sectionId: selectedSection, programId }
      });
      if (error) throw error;

      const aiFeedbackText = data?.feedback || 'AI feedback is not available right now.';
      const { data: { user } } = await supabase.auth.getUser();
      const { data: savedFb } = await supabase.from('feedback').insert({
        program_id: programId, section_id: selectedSection, student_id: studentId,
        evaluator_id: user.id, comment: 'AI-generated feedback',
        ai_feedback: aiFeedbackText, feedback_type: 'ai'
      }).select('*, evaluator:evaluator_id(display_name)').single();
      if (savedFb) setExistingFeedback(prev => [savedFb, ...prev]);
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

  const getQuestions = () => {
    if (!activeSection) return [];
    const studentAge = student?.age || 16;
    const ageKey = String(studentAge <= 12 ? 10 : 16);
    return activeSection.questions?.[ageKey] || activeSection.questions || [];
  };

  const parentFeedback = existingFeedback.filter(f => f.feedback_type !== 'ai');
  const aiFeedbackItems = existingFeedback.filter(f => f.feedback_type === 'ai');

  return (
    <Layout userName={profile?.display_name} backTo={`/parent/program/${programId}`} backLabel="Back to program">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <h1 className="page-title" style={{ fontSize: '1.6rem', marginBottom: 0 }}>
          {student.display_name}'s submissions
        </h1>
        <button onClick={handleExportPDF} className="btn-secondary"
          style={{ padding: '8px 16px', fontSize: '0.68rem', whiteSpace: 'nowrap' }}>
          Export PDF
        </button>
      </div>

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

              {/* Version indicator */}
              {activeSub.v1_snapshot && (
                <div style={{ marginBottom: 16, padding: '12px 16px', background: 'rgba(74, 124, 89, 0.06)', borderRadius: 8, fontSize: '0.82rem' }}>
                  <strong>Version 2</strong> — Revised from Version 1.
                  <span style={{ color: 'var(--text-mid)', marginLeft: 8 }}>
                    V1 submitted {activeSub.v1_submitted_at ? new Date(activeSub.v1_submitted_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}
                  </span>
                </div>
              )}

              <AnswerDisplay
                answers={activeSub.answers || {}}
                questions={getQuestions()}
                student={student}
                sectionId={selectedSection}
                studentId={studentId}
                programId={programId}
                inlineComments={inlineComments}
              />

              {/* V1 Comparison */}
              {activeSub.v1_snapshot && (
                <details style={{ marginTop: 20, marginBottom: 16 }}>
                  <summary style={{ cursor: 'pointer', fontSize: '0.82rem', fontWeight: 500, color: 'var(--text-mid)', padding: '8px 0' }}>
                    📋 Show Version 1 answers (for comparison)
                  </summary>
                  <div style={{ marginTop: 12, padding: '16px', background: 'rgba(26, 28, 30, 0.02)', borderRadius: 8, border: '1px dashed var(--border)' }}>
                    <div className="eyebrow" style={{ marginBottom: 12 }}>Version 1 — Original submission</div>
                    <AnswerDisplay
                      answers={activeSub.v1_snapshot || {}}
                      questions={getQuestions()}
                      student={student}
                      sectionId={selectedSection}
                      studentId={studentId}
                      programId={programId}
                      inlineComments={[]}
                    />
                    {activeSub.v1_sources?.length > 0 && (
                      <div style={{ marginTop: 8 }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>V1 Sources</div>
                        {activeSub.v1_sources.map((s, i) => (
                          <div key={i} style={{ fontSize: '0.78rem', color: 'var(--text-mid)', padding: '2px 0' }}>
                            {i + 1}. <a href={s} target="_blank" rel="noopener" style={{ color: 'var(--text-mid)' }}>{s}</a>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </details>
              )}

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

              {/* AI Feedback */}
              {activeSub.status === 'submitted' && (
                <div style={{ marginTop: 20, marginBottom: 16 }}>
                  <div className="eyebrow" style={{ marginBottom: 12 }}>AI Learning Coach</div>
                  {aiFeedbackItems.filter(fb => fb.ai_feedback && !fb.ai_feedback.includes('Unable to generate')).length > 0 ? (
                    aiFeedbackItems.filter(fb => fb.ai_feedback && !fb.ai_feedback.includes('Unable to generate')).map((fb, i) => (
                      <div key={fb.id || i} className="card" style={{ padding: '16px 20px', marginBottom: 8, borderLeft: '3px solid var(--text-mid)', background: 'var(--bg)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                          <span style={{ fontSize: 16 }}>🤖</span>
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
                      <p style={{ fontSize: '0.88rem', fontWeight: 300, lineHeight: 1.7, margin: 0, whiteSpace: 'pre-wrap' }}>{aiResult}</p>
                    </div>
                  ) : (
                    <button className="btn-secondary" onClick={handleGetAiFeedback} disabled={aiLoading}
                      style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {aiLoading ? (<><div className="loading-spinner" style={{ width: 16, height: 16 }} /> Analyzing...</>) : (<>🤖 Get AI feedback</>)}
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

          {/* Previous feedback */}
          {parentFeedback.length > 0 && (
            <div style={{ marginTop: 20, marginBottom: 16 }}>
              <div className="eyebrow" style={{ marginBottom: 12 }}>Previous feedback</div>
              {parentFeedback.map((fb, i) => (
                <div key={fb.id || i} className="card" style={{ padding: '16px 20px', marginBottom: 8, borderLeft: '3px solid var(--accent)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontWeight: 500, fontSize: '0.82rem' }}>{fb.evaluator?.display_name || 'You'}</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-mid)' }}>
                      {new Date(fb.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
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
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              {['Great work on this section!', 'Good start — dig deeper on the research.', 'Try adding more detail to your answers.', 'Check your sources and make sure they support your points.', 'I can see you put real effort into this.', 'Let\'s talk about this section together.'].map(t => (
                <button key={t} onClick={() => setFeedbackText(prev => prev ? prev + ' ' + t : t)}
                  style={{
                    padding: '5px 10px', fontSize: '0.72rem', fontWeight: 300, cursor: 'pointer',
                    background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text-mid)',
                    fontFamily: 'var(--font-sans)', borderRadius: 2
                  }}>{t.substring(0, 30)}{t.length > 30 ? '...' : ''}</button>
              ))}
            </div>
            <div className="form-group">
              <label className="form-label">Section feedback for {student.display_name?.split(' ')[0]}</label>
              <textarea className="form-textarea" value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder={`What did ${student.display_name?.split(' ')[0]} do well? What could be improved?`} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {feedbackError && (
                <div style={{ padding: '10px 14px', marginBottom: 10, background: 'var(--error-bg)', border: '1px solid var(--error)', color: 'var(--error)', fontSize: '0.82rem' }}>{feedbackError}</div>
              )}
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
