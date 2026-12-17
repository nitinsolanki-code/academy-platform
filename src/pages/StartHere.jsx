import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function StartHere() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const { profile } = useUser();
  const [program, setProgram] = useState(null);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: prog } = await supabase.from('programs').select('*').eq('id', programId).single();
      setProgram(prog);
      const { data: secs } = await supabase.from('sections').select('id, title, sort_order, target_date').eq('program_id', programId).order('sort_order');
      setSections(secs || []);
      setLoading(false);
    };
    fetch();
  }, [programId]);

  if (loading || !program) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const firstName = profile?.display_name?.split(' ')[0];
  const v1Date = program.schedule?.v1Deadline
    ? new Date(program.schedule.v1Deadline).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
    : null;

  return (
    <Layout userName={profile?.display_name} backTo={`/program/${programId}`} backLabel="Back to Challenge">
      <div style={{ maxWidth: 680, margin: '0 auto' }}>
        <h1 style={{
          fontFamily: 'var(--font-serif)', fontSize: '2rem', fontWeight: 300,
          marginBottom: 8, lineHeight: 1.3
        }}>
          Welcome to your challenge, {firstName}.
        </h1>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-mid)', fontWeight: 300, marginBottom: 32, lineHeight: 1.7 }}>
          A message from Dad
        </p>

        <div className="card" style={{ padding: '32px 36px', lineHeight: 1.8, fontSize: '0.92rem', fontWeight: 300 }}>
          <p style={{ marginBottom: 20 }}>
            {firstName}, this is your first real introduction to entrepreneurship — the art of building something from nothing.
            Over the next few days, you're going to research what it actually takes to start a business in Florida,
            come up with your own ideas, and present your best one to Mom and me.
          </p>

          <p style={{ marginBottom: 20 }}>
            This isn't a test. There are no wrong answers. What matters is the <strong>effort you put in</strong>,
            the <strong>quality of your research</strong>, and how well you can <strong>explain your thinking</strong>.
          </p>

          <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', fontWeight: 400, marginBottom: 12, marginTop: 28 }}>
            How it works
          </h3>
          <ol style={{ paddingLeft: 20, marginBottom: 24 }}>
            <li style={{ marginBottom: 10 }}>Work through each section in order — there are {sections.length} total</li>
            <li style={{ marginBottom: 10 }}>Use the research links provided, but also do your own digging</li>
            <li style={{ marginBottom: 10 }}>Save your work as you go — it autosaves, but you can also click "Save Draft"</li>
            <li style={{ marginBottom: 10 }}>When you're done with a section, click "Submit for Review"</li>
            <li style={{ marginBottom: 10 }}>Do your Daily Check-in every day — it only takes 2 minutes</li>
            <li style={{ marginBottom: 10 }}>At the end, you'll present your best business idea to us</li>
          </ol>

          <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', fontWeight: 400, marginBottom: 12, marginTop: 28 }}>
            The timeline
          </h3>
          <div style={{ marginBottom: 24 }}>
            {sections.map((sec, i) => {
              const targetDate = sec.target_date
                ? new Date(sec.target_date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
                : null;
              return (
                <div key={sec.id} style={{
                  display: 'flex', gap: 12, alignItems: 'baseline',
                  padding: '8px 0', borderBottom: i < sections.length - 1 ? '1px solid var(--border)' : 'none'
                }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 500, width: 24 }}>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span style={{ flex: 1, fontSize: '0.88rem' }}>{sec.title}</span>
                  {targetDate && <span style={{ fontSize: '0.78rem', color: 'var(--text-mid)' }}>{targetDate}</span>}
                </div>
              );
            })}
          </div>

          <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', fontWeight: 400, marginBottom: 12, marginTop: 28 }}>
            How you'll be graded
          </h3>
          <p style={{ marginBottom: 12 }}>
            Your final score comes from three places:
          </p>
          <ul style={{ paddingLeft: 20, marginBottom: 24 }}>
            <li style={{ marginBottom: 8 }}><strong>40%</strong> — AI analysis of your written answers (depth, accuracy, originality)</li>
            <li style={{ marginBottom: 8 }}><strong>30%</strong> — Dad's evaluation of your presentation and work</li>
            <li style={{ marginBottom: 8 }}><strong>30%</strong> — Mom's evaluation of your presentation and work</li>
          </ul>
          <p style={{ marginBottom: 20 }}>
            Mom and Dad score independently — we don't see each other's scores until we've both finished.
            Your reward (up to ${program.rewards?.tiers?.[0]?.amount || 200}) is based on your final composite score.
          </p>

          <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', fontWeight: 400, marginBottom: 12, marginTop: 28 }}>
            A few rules
          </h3>
          <ul style={{ paddingLeft: 20, marginBottom: 24 }}>
            <li style={{ marginBottom: 8 }}>Do your own work. You can use the internet for research, but the answers should be in <em>your</em> words.</li>
            <li style={{ marginBottom: 8 }}>If you use a source, paste the link in the "Research sources" field.</li>
            <li style={{ marginBottom: 8 }}>Ask questions if you're stuck — this is about learning, not struggling in silence.</li>
            <li style={{ marginBottom: 8 }}>Quality over speed. A thoughtful answer is worth more than a rushed one.</li>
          </ul>

          <div style={{
            background: 'var(--bg)', padding: '20px 24px', marginTop: 28,
            border: '1px solid var(--border)'
          }}>
            <p style={{ fontSize: '0.88rem', fontWeight: 400, marginBottom: 0 }}>
              I'm proud of you for taking this on. Business is hard, and thinking about it seriously at your age
              puts you ahead of most adults. Give it your best shot.
            </p>
            <p style={{ fontSize: '0.88rem', fontWeight: 300, color: 'var(--text-mid)', marginTop: 12, marginBottom: 0 }}>
              — Dad
            </p>
          </div>
        </div>

        <button
          className="btn-primary"
          onClick={() => navigate(`/program/${programId}`)}
          style={{ width: '100%', marginTop: 24, padding: '16px 32px' }}
        >
          Let's get started
        </button>
      </div>
    </Layout>
  );
}
