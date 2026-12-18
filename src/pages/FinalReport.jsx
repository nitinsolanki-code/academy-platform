import { useParams } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function FinalReport() {
  const { programId, studentId } = useParams();
  const { profile } = useUser();
  const [student, setStudent] = useState(null);
  const [program, setProgram] = useState(null);
  const [sections, setSections] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [evaluations, setEvaluations] = useState([]);
  const [checkins, setCheckins] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const sid = studentId || (await supabase.auth.getUser()).data.user?.id;
      const { data: s } = await supabase.from('users').select('*').eq('id', sid).single();
      setStudent(s);

      const { data: prog } = await supabase.from('programs').select('*').eq('id', programId).single();
      setProgram(prog);

      const { data: secs } = await supabase.from('sections').select('*').eq('program_id', programId).order('sort_order');
      setSections(secs || []);

      const { data: subs } = await supabase.from('submissions').select('*').eq('program_id', programId).eq('user_id', sid);
      setSubmissions(subs || []);

      const { data: evals } = await supabase.from('evaluations').select('*, evaluator:evaluator_id(display_name)')
        .eq('program_id', programId).eq('student_id', sid);
      setEvaluations(evals || []);

      const { data: checks } = await supabase.from('checkins').select('*').eq('program_id', programId).eq('user_id', sid);
      setCheckins(checks || []);

      setLoading(false);
    };
    fetch();
  }, [programId, studentId]);

  if (loading || !student || !program) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const submittedCount = submissions.filter(s => s.status === 'submitted' || s.status === 'final' || s.status === 'reviewed').length;
  const totalWords = submissions.reduce((sum, sub) => {
    return sum + Object.values(sub.answers || {}).reduce((ws, a) => ws + (typeof a === 'string' ? a.trim().split(/\s+/).length : 0), 0);
  }, 0);
  const totalSources = submissions.reduce((sum, sub) => sum + (sub.sources?.length || 0), 0);

  const parentEvals = evaluations.filter(e => e.eval_type === 'parent');
  const aiEval = evaluations.find(e => e.eval_type === 'ai');

  const getMin = (t) => t.minScore ?? t.min ?? 0;

  // Composite
  let composite = null;
  let rewardAmount = null;
  if (parentEvals.length >= 2) {
    const p1 = parentEvals[0]?.total_score || 0;
    const p2 = parentEvals[1]?.total_score || 0;
    const ai = aiEval?.total_score || 0;
    composite = aiEval ? (ai * 0.4 + p1 * 0.3 + p2 * 0.3) : (p1 + p2) / 2;

    if (program.rewards?.tiers) {
      const sorted = [...program.rewards.tiers].sort((a, b) => getMin(b) - getMin(a));
      const matched = sorted.find(t => composite >= getMin(t));
      rewardAmount = matched?.amount || sorted[sorted.length - 1]?.amount || 0;
    }
  }

  const handlePrint = () => window.print();

  return (
    <Layout userName={profile?.display_name} backTo={studentId ? `/parent/program/${programId}` : `/program/${programId}`} backLabel="Back">
      <div style={{ maxWidth: 700, margin: '0 auto' }} className="print-report">
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 3, textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8 }}>
            {program.program_name || 'Solanki Family Academy'}
          </div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '2rem', fontWeight: 300, marginBottom: 4 }}>
            Certificate of Achievement
          </h1>
          <p style={{ fontSize: '1.1rem', fontWeight: 300, color: 'var(--text-mid)' }}>
            Awarded to <strong style={{ color: 'var(--text)' }}>{student.display_name}</strong>
          </p>
          <p style={{ fontSize: '0.88rem', fontWeight: 300, color: 'var(--text-mid)', marginTop: 4 }}>
            {program.title}
          </p>
        </div>

        {/* Score summary */}
        {composite !== null && (
          <div className="card" style={{ textAlign: 'center', padding: 32, marginBottom: 24 }}>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: '3rem', fontWeight: 300 }}>
              {Math.round(composite)}
            </div>
            <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 16 }}>
              Final score out of 100
            </div>

            {rewardAmount && (
              <div style={{
                display: 'inline-block', padding: '12px 32px',
                background: 'var(--success-bg)', border: '1px solid var(--success)'
              }}>
                <span style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 300, color: 'var(--success)' }}>
                  ${rewardAmount}
                </span>
                <span style={{ fontSize: '0.78rem', color: 'var(--success)', marginLeft: 8 }}>reward earned</span>
              </div>
            )}

            {/* Score breakdown */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 20 }}>
              {parentEvals.map((e, i) => (
                <div key={i} style={{ padding: '12px 8px', background: 'var(--bg)', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>
                    {e.evaluator?.display_name?.split(' ')[0] || `Parent ${i + 1}`}
                  </div>
                  <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.3rem', fontWeight: 300 }}>{e.total_score}</div>
                </div>
              ))}
              <div style={{ padding: '12px 8px', background: 'var(--bg)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>
                  AI
                </div>
                <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.3rem', fontWeight: 300 }}>
                  {aiEval?.total_score ?? '—'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 24 }}>
          {[
            { label: 'Sections', value: `${submittedCount}/${sections.length}` },
            { label: 'Words', value: totalWords.toLocaleString() },
            { label: 'Sources', value: totalSources },
            { label: 'Check-ins', value: checkins.length },
          ].map(s => (
            <div key={s.label} className="card" style={{ textAlign: 'center', padding: '14px 8px' }}>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.3rem', fontWeight: 300 }}>{s.value}</div>
              <div style={{ fontSize: '0.6rem', fontWeight: 500, letterSpacing: 1.5, textTransform: 'uppercase', color: 'var(--text-mid)' }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Parent feedback */}
        {parentEvals.length > 0 && (
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="eyebrow" style={{ marginBottom: 12 }}>Parent feedback</div>
            {parentEvals.map((e, i) => (
              <div key={i} style={{ marginBottom: i < parentEvals.length - 1 ? 16 : 0 }}>
                <div style={{ fontWeight: 500, fontSize: '0.85rem', marginBottom: 4 }}>
                  {e.evaluator?.display_name || `Parent ${i + 1}`}
                </div>
                {e.feedback?.positives && (
                  <p style={{ fontSize: '0.85rem', fontWeight: 300, lineHeight: 1.6, marginBottom: 4 }}>
                    <strong>Strengths:</strong> {e.feedback.positives}
                  </p>
                )}
                {e.feedback?.improvements && (
                  <p style={{ fontSize: '0.85rem', fontWeight: 300, lineHeight: 1.6 }}>
                    <strong>To improve:</strong> {e.feedback.improvements}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Print button */}
        <div style={{ textAlign: 'center', marginTop: 24 }}>
          <button className="btn-primary" onClick={handlePrint} style={{ padding: '14px 40px' }}>
            🖨️ Print certificate
          </button>
        </div>
      </div>
    </Layout>
  );
}
