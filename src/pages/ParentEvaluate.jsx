import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

function RewardTier({ score, tiers }) {
  if (!tiers?.length) return null;
  // Support both { min: 90 } and { minScore: 90 } field names
  const getMin = (t) => t.minScore ?? t.min ?? 0;
  const sorted = [...tiers].sort((a, b) => getMin(b) - getMin(a));
  const matched = sorted.find(t => score >= getMin(t));
  const reward = matched ? matched.amount : sorted[sorted.length - 1]?.amount || 0;

  return (
    <div style={{
      background: 'var(--bg)', padding: '20px 24px', marginTop: 20,
      border: '1px solid var(--border)', textAlign: 'center'
    }}>
      <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8 }}>
        Projected reward
      </div>
      <div style={{ fontFamily: 'var(--font-serif)', fontSize: '2rem', fontWeight: 300 }}>
        ${reward}
      </div>
      <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', marginTop: 4 }}>
        Based on composite score of {score}/100
      </div>
    </div>
  );
}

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
  const [existingEval, setExistingEval] = useState(null);
  const [otherParentEval, setOtherParentEval] = useState(null);
  const [aiScore, setAiScore] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: s } = await supabase.from('users').select('*').eq('id', studentId).single();
      setStudent(s);

      const { data: prog } = await supabase.from('programs').select('*').eq('id', programId).single();
      setProgram(prog);

      const { data: { user } } = await supabase.auth.getUser();

      // Check if current parent already evaluated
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
        setExistingEval(existing);
      }

      // Check if OTHER parent has also evaluated (for blind reveal)
      const { data: otherEvals } = await supabase
        .from('evaluations')
        .select('*, evaluator:evaluator_id(display_name)')
        .eq('program_id', programId)
        .eq('student_id', studentId)
        .eq('eval_type', 'parent')
        .neq('evaluator_id', user.id);

      if (otherEvals?.length > 0) {
        setOtherParentEval(otherEvals[0]);
      }

      // Check for AI evaluation
      const { data: aiEval } = await supabase
        .from('evaluations')
        .select('*')
        .eq('program_id', programId)
        .eq('student_id', studentId)
        .eq('eval_type', 'ai')
        .maybeSingle();

      if (aiEval) {
        setAiScore(aiEval.total_score);
      }

      setLoading(false);
    };
    fetch();
  }, [programId, studentId]);

  const handleSubmit = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    const totalScore = Object.values(scores).reduce((sum, s) => sum + (parseInt(s) || 0), 0);

    const { data, error } = await supabase.from('evaluations').insert({
      program_id: programId,
      student_id: studentId,
      evaluator_id: user.id,
      eval_type: 'parent',
      scores,
      feedback: { positives, improvements },
      total_score: totalScore
    }).select().single();

    if (!error) {
      setSubmitted(true);
      setExistingEval(data);
    }
  };

  if (loading || !student || !program) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const criteria = program.rubric?.criteria || [];
  const myTotalScore = Object.values(scores).reduce((sum, s) => sum + (parseInt(s) || 0), 0);
  const bothParentsSubmitted = submitted && otherParentEval;

  // Composite score: 40% AI + 30% Dad + 30% Mom — do NOT round before reward tier check
  const computeComposite = () => {
    if (!bothParentsSubmitted) return null;
    const myScore = existingEval?.total_score || myTotalScore;
    const otherScore = otherParentEval?.total_score || 0;
    if (!aiScore && aiScore !== 0) {
      // AI hasn't scored yet — return parent scores but flag as incomplete
      return { value: (myScore + otherScore) / 2, complete: false, raw: (myScore + otherScore) / 2 };
    }
    const raw = aiScore * 0.4 + myScore * 0.3 + otherScore * 0.3;
    return { value: Math.round(raw), complete: true, raw };
  };

  const compositeResult = computeComposite();
  const composite = compositeResult?.value ?? null;

  return (
    <Layout userName={profile?.display_name} backTo={`/parent/program/${programId}`} backLabel="Back to program">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Presentation evaluation</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        {student.display_name} · Evaluated by {profile?.display_name?.split(' ')[0]}
      </p>

      {submitted ? (
        <>
          <div className="card fade-up" style={{ textAlign: 'center', padding: 48 }}>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', fontWeight: 300, marginBottom: 8 }}>
              Evaluation submitted
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-mid)', fontWeight: 300, marginBottom: 4 }}>
              Your score: {existingEval?.total_score || myTotalScore} / 100
            </p>

            {!bothParentsSubmitted && (
              <p style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300, marginTop: 16 }}>
                ⏳ Waiting for the other parent to submit their evaluation.
                Scores remain private until both parents have submitted.
              </p>
            )}
          </div>

          {/* Blind reveal — only show when BOTH parents have submitted */}
          {bothParentsSubmitted && (
            <div className="card fade-up" style={{ marginTop: 16 }}>
              <div className="eyebrow" style={{ marginBottom: 16 }}>Score comparison</div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
                <div style={{ textAlign: 'center', padding: '20px 16px', background: 'var(--bg)', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8 }}>
                    {profile?.display_name?.split(' ')[0]}
                  </div>
                  <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.8rem', fontWeight: 300 }}>
                    {existingEval?.total_score || myTotalScore}
                  </div>
                </div>
                <div style={{ textAlign: 'center', padding: '20px 16px', background: 'var(--bg)', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8 }}>
                    {otherParentEval?.evaluator?.display_name?.split(' ')[0] || 'Other parent'}
                  </div>
                  <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.8rem', fontWeight: 300 }}>
                    {otherParentEval?.total_score}
                  </div>
                </div>
              </div>

              {/* Per-criteria comparison */}
              <div style={{ marginBottom: 20 }}>
                {criteria.map((c, i) => {
                  const myVal = existingEval?.scores?.[c.name] || scores[c.name] || 0;
                  const otherVal = otherParentEval?.scores?.[c.name] || 0;
                  return (
                    <div key={c.name} style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      padding: '10px 0', borderBottom: i < criteria.length - 1 ? '1px solid var(--border)' : 'none',
                      fontSize: '0.85rem'
                    }}>
                      <span style={{ flex: 1, fontWeight: 300 }}>{c.name}</span>
                      <span style={{ width: 50, textAlign: 'center', fontWeight: 500 }}>{myVal}</span>
                      <span style={{ width: 50, textAlign: 'center', fontWeight: 500 }}>{otherVal}</span>
                      <span style={{ width: 40, textAlign: 'right', color: 'var(--text-mid)', fontSize: '0.78rem' }}>/ {c.maxPoints}</span>
                    </div>
                  );
                })}
              </div>

              {/* Feedback comparison */}
              {otherParentEval?.feedback && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 500, marginBottom: 8 }}>
                    {otherParentEval?.evaluator?.display_name?.split(' ')[0]}'s feedback:
                  </div>
                  {otherParentEval.feedback.positives && (
                    <p style={{ fontSize: '0.85rem', fontWeight: 300, color: 'var(--text-mid)', marginBottom: 8 }}>
                      <strong>Positives:</strong> {otherParentEval.feedback.positives}
                    </p>
                  )}
                  {otherParentEval.feedback.improvements && (
                    <p style={{ fontSize: '0.85rem', fontWeight: 300, color: 'var(--text-mid)' }}>
                      <strong>Improvements:</strong> {otherParentEval.feedback.improvements}
                    </p>
                  )}
                </div>
              )}

              {/* Composite score */}
              {composite !== null && (
                <div style={{
                  borderTop: '2px solid var(--text)', marginTop: 20, paddingTop: 20,
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8 }}>
                    Composite score {compositeResult?.complete ? '(40% AI · 30% Dad · 30% Mom)' : '(Parent average only — AI pending)'}
                  </div>
                  <div style={{ fontFamily: 'var(--font-serif)', fontSize: '2.4rem', fontWeight: 300 }}>
                    {composite}
                  </div>

                  {program.rewards?.enabled && program.rewards?.tiers && (
                    compositeResult?.complete ? (
                      <RewardTier score={compositeResult.raw} tiers={program.rewards.tiers} />
                    ) : (
                      <p style={{ fontSize: '0.78rem', color: 'var(--warning)', marginTop: 12 }}>AI score pending — reward will be calculated after AI assessment (40% AI + 30% Dad + 30% Mom)</p>
                    )
                  )}
                </div>
              )}
            </div>
          )}

          <button className="btn-secondary" style={{ marginTop: 16 }}
            onClick={() => navigate(`/parent/program/${programId}`)}>
            Back to program
          </button>
        </>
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
                {myTotalScore || '—'} / 100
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
            <button className="btn-primary" onClick={handleSubmit} style={{ marginTop: 12 }}
              disabled={criteria.length > 0 && criteria.some(c => !scores[c.name] && scores[c.name] !== 0)}>
              Submit evaluation
            </button>
            {criteria.length > 0 && criteria.some(c => !scores[c.name] && scores[c.name] !== 0) && (
              <p style={{ fontSize: '0.78rem', color: 'var(--warning)', fontWeight: 300, marginTop: 8 }}>
                Please score all {criteria.length} criteria before submitting.
              </p>
            )}
            <p style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300, marginTop: 12 }}>
              🔒 Your scores will remain private until the other parent also submits their evaluation.
            </p>
          </div>
        </>
      )}
    </Layout>
  );
}
