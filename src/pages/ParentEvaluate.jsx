import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function ParentEvaluate() {
  const { programId, studentId } = useParams();
  const navigate = useNavigate();
  const { profile } = useUser();
  const [student, setStudent] = useState(null);
  const [program, setProgram] = useState(null);
  const [scores, setScores] = useState({});
  const [positives, setPositives] = useState('');
  const [improvements, setImprovements] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: s } = await supabase.from('users').select('*').eq('id', studentId).single();
      setStudent(s);

      const { data: prog } = await supabase.from('programs').select('*').eq('id', programId).single();
      setProgram(prog);

      // Check if already evaluated
      const { data: { user } } = await supabase.auth.getUser();
      const { data: existing } = await supabase
        .from('evaluations')
        .select('*')
        .eq('program_id', programId)
        .eq('student_id', studentId)
        .eq('evaluator_id', user.id)
        .maybeSingle();
      
      if (existing) {
        setScores(existing.scores || {});
        setPositives(existing.feedback?.positives || '');
        setImprovements(existing.feedback?.improvements || '');
        setSubmitted(true);
      }
      setLoading(false);
    };
    fetch();
  }, [programId, studentId]);

  const handleSubmit = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    const totalScore = Object.values(scores).reduce((sum, s) => sum + (parseInt(s) || 0), 0);

    await supabase.from('evaluations').insert({
      program_id: programId,
      student_id: studentId,
      evaluator_id: user.id,
      eval_type: 'parent',
      scores,
      feedback: { positives, improvements },
      total_score: totalScore
    });
    setSubmitted(true);
  };

  if (loading || !student || !program) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const criteria = program.rubric?.criteria || [];
  const totalScore = Object.values(scores).reduce((sum, s) => sum + (parseInt(s) || 0), 0);

  return (
    <Layout userName={profile?.display_name} backTo={`/parent/program/${programId}`} backLabel="Back to program">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Presentation evaluation</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        {student.display_name} · Evaluated by {profile?.display_name?.split(' ')[0]}
      </p>

      {submitted ? (
        <div className="card fade-up" style={{ textAlign: 'center', padding: 48 }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', fontWeight: 300, marginBottom: 8 }}>
            Evaluation submitted
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-mid)', fontWeight: 300, marginBottom: 16 }}>
            Total score: {totalScore} / 100
          </p>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300 }}>
            Scores will remain private until the other parent also submits their evaluation.
          </p>
          <button className="btn-secondary" style={{ marginTop: 24 }}
            onClick={() => navigate(`/parent/program/${programId}`)}>
            Back to program
          </button>
        </div>
      ) : (
        <>
          <div className="card">
            {criteria.map((c, i) => (
              <div key={c.name} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '14px 0', borderBottom: i < criteria.length - 1 ? '1px solid var(--border)' : 'none'
              }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 300, flex: 1 }}>{c.name}</span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-mid)', marginRight: 16 }}>/ {c.maxPoints}</span>
                <input
                  type="number"
                  min="0"
                  max={c.maxPoints}
                  value={scores[c.name] || ''}
                  onChange={(e) => setScores(prev => ({ ...prev, [c.name]: e.target.value }))}
                  style={{
                    width: 60, padding: 8, fontFamily: 'var(--font-sans)', fontSize: '0.92rem',
                    fontWeight: 500, textAlign: 'center', border: '1px solid var(--border)',
                    background: 'var(--bg)', outline: 'none', color: 'var(--text)'
                  }}
                />
              </div>
            ))}

            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              borderTop: '2px solid var(--text)', marginTop: 8, paddingTop: 16
            }}>
              <span style={{ fontSize: '0.92rem', fontWeight: 500 }}>Total score</span>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 300 }}>
                {totalScore || '—'} / 100
              </span>
            </div>
          </div>

          <div className="card">
            <div className="form-group">
              <label className="form-label">What did {student.display_name?.split(' ')[0]} do particularly well?</label>
              <textarea className="form-textarea" value={positives}
                onChange={(e) => setPositives(e.target.value)}
                placeholder="Brief positive feedback..." />
            </div>
            <div className="form-group">
              <label className="form-label">What could {student.display_name?.split(' ')[0]} improve next time?</label>
              <textarea className="form-textarea" value={improvements}
                onChange={(e) => setImprovements(e.target.value)}
                placeholder="Brief constructive feedback..." />
            </div>
            <button className="btn-primary" onClick={handleSubmit} style={{ marginTop: 12 }}>
              Submit evaluation
            </button>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300, marginTop: 12 }}>
              Your scores will remain private until the other parent also submits their evaluation.
            </p>
          </div>
        </>
      )}
    </Layout>
  );
}
