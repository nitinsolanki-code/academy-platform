import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function AdminPreview() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const { profile } = useUser();
  const [program, setProgram] = useState(null);
  const [sections, setSections] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [previewSections, setPreviewSections] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: prog } = await supabase.from('programs').select('*').eq('id', programId).single();
      setProgram(prog);

      const { data: secs } = await supabase.from('sections').select('*').eq('program_id', programId).order('sort_order');
      setSections(secs || []);

      const { data: parts } = await supabase.from('participants').select('user_id, roles').eq('program_id', programId);
      const learnerIds = parts?.filter(p => p.roles.includes('learner')).map(p => p.user_id) || [];
      if (learnerIds.length) {
        const { data: users } = await supabase.from('users').select('*').in('id', learnerIds);
        setStudents(users || []);
      }
      setLoading(false);
    };
    fetch();
  }, [programId]);

  useEffect(() => {
    if (!selectedStudent || !sections.length) {
      setPreviewSections([]);
      return;
    }
    const ageKey = String((selectedStudent.age || 16) <= 12 ? 10 : 16);
    setPreviewSections(sections.map(sec => {
      const questions = sec.questions?.[ageKey] || sec.questions || [];
      return { ...sec, previewQuestions: questions, ageKey };
    }));
  }, [selectedStudent, sections]);

  if (loading || !program) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  return (
    <Layout userName={profile?.display_name} backTo={`/parent/program/${programId}`} backLabel="Back to program">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Preview as learner</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        See exactly what each student sees — their questions, difficulty level, and section layout. Read-only preview — no data is modified.
      </p>

      {/* Student selector */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
        {students.map(s => (
          <button key={s.id} onClick={() => setSelectedStudent(s)}
            style={{
              padding: '12px 20px', fontSize: '0.85rem', fontWeight: 300, cursor: 'pointer',
              fontFamily: 'var(--font-sans)',
              background: selectedStudent?.id === s.id ? 'var(--text)' : 'var(--bg)',
              color: selectedStudent?.id === s.id ? 'var(--bg)' : 'var(--text)',
              border: '1px solid var(--text)'
            }}>
            {s.display_name} {s.age ? `(age ${s.age})` : ''}
          </button>
        ))}
        {/* Custom age preview */}
        <button onClick={() => setSelectedStudent({ id: 'adult', display_name: 'Adult Learner', age: 25 })}
          style={{
            padding: '12px 20px', fontSize: '0.85rem', fontWeight: 300, cursor: 'pointer',
            fontFamily: 'var(--font-sans)',
            background: selectedStudent?.id === 'adult' ? 'var(--text)' : 'var(--bg)',
            color: selectedStudent?.id === 'adult' ? 'var(--bg)' : 'var(--text)',
            border: '1px solid var(--text)'
          }}>
          Adult learner
        </button>
      </div>

      {selectedStudent && (
        <>
          {/* Preview header */}
          <div style={{
            background: 'var(--text)', color: 'var(--bg)', padding: '20px 28px', marginBottom: 20
          }}>
            <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 4 }}>
              Previewing as
            </div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.3rem', fontWeight: 300, color: 'var(--white)' }}>
              {selectedStudent.display_name} · Age {selectedStudent.age || '16+'} · {previewSections[0]?.ageKey === '10' ? 'Simplified' : 'Standard'} questions
            </div>
          </div>

          {/* Section previews */}
          {previewSections.map((sec, si) => (
            <div key={sec.id} className="card" style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div>
                  <div className="eyebrow" style={{ marginBottom: 4 }}>Section {si + 1}</div>
                  <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', fontWeight: 300 }}>{sec.title}</h3>
                </div>
                <span className="badge badge-not-started" style={{ fontSize: '0.55rem' }}>
                  {Array.isArray(sec.previewQuestions) ? sec.previewQuestions.length : '?'} questions
                </span>
              </div>

              {sec.description && (
                <p style={{ fontSize: '0.82rem', color: 'var(--text-mid)', fontWeight: 300, marginBottom: 12, fontStyle: 'italic' }}>
                  Objective: {sec.description}
                </p>
              )}

              {/* Resources */}
              {sec.resources?.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 500, color: 'var(--text-mid)', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 6 }}>
                    Resources ({sec.resources.length})
                  </div>
                  {sec.resources.map((r, i) => (
                    <div key={i} style={{ fontSize: '0.82rem', color: 'var(--text-mid)', padding: '4px 0' }}>
                      • {r.name} {r.description ? `— ${r.description}` : ''}
                    </div>
                  ))}
                </div>
              )}

              {/* Questions */}
              {Array.isArray(sec.previewQuestions) && sec.previewQuestions.map((q, qi) => {
                if (q.type === 'repeating') {
                  return (
                    <div key={q.id} style={{ padding: '8px 12px', marginBottom: 4, background: 'var(--bg)', border: '1px solid var(--border)', fontSize: '0.82rem' }}>
                      <span style={{ color: 'var(--text-mid)', fontWeight: 500 }}>Repeating:</span> {q.count}× — {q.fields?.map(f => f.label || f.id).join(', ')}
                    </div>
                  );
                }
                return (
                  <div key={q.id} style={{ padding: '8px 12px', marginBottom: 4, background: 'var(--bg)', border: '1px solid var(--border)', fontSize: '0.82rem', fontWeight: 300 }}>
                    <span style={{ color: 'var(--text-mid)', fontWeight: 500, marginRight: 6 }}>{qi + 1}.</span>
                    {q.label || q.text}
                  </div>
                );
              })}

              {sec.target_date && (
                <div style={{ fontSize: '0.75rem', color: 'var(--text-mid)', marginTop: 8 }}>
                  Target: {new Date(sec.target_date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                  {sec.estimated_minutes ? ` · ~${sec.estimated_minutes} min` : ''}
                </div>
              )}
            </div>
          ))}

          {/* Rubric preview */}
          {program.rubric?.criteria?.length > 0 && (
            <div className="card" style={{ marginTop: 8 }}>
              <div className="eyebrow" style={{ marginBottom: 12 }}>Grading rubric this student will see</div>
              {program.rubric.criteria.map((c, i) => (
                <div key={c.name} style={{
                  display: 'flex', justifyContent: 'space-between', padding: '8px 0',
                  borderBottom: i < program.rubric.criteria.length - 1 ? '1px solid var(--border)' : 'none',
                  fontSize: '0.85rem', fontWeight: 300
                }}>
                  <span>{c.name}</span>
                  <span style={{ fontWeight: 500 }}>{c.maxPoints} pts</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {!selectedStudent && (
        <div className="empty-state" style={{ padding: 48 }}>
          <h3>Select a student above</h3>
          <p>Choose who you want to preview the experience as.</p>
        </div>
      )}
    </Layout>
  );
}
