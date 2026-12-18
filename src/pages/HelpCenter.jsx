import { useState } from 'react';
import Layout from '../components/Layout';
import { useUser } from '../hooks/useUser';

const FAQ = [
  { q: 'How do I save my work?', a: 'Your answers save automatically every few seconds as you type. You can also click Save Draft or press Ctrl+S (Cmd+S on Mac) to save immediately. Look for the Saved just now indicator at the top of the section.' },
  { q: 'What happens when I submit a section?', a: 'When you click Submit for Review, your answers are locked and sent to your parents for feedback. If you need to make changes after submitting, click Unlock for revision to edit your answers again.' },
  { q: 'What is the daily check-in?', a: 'The daily check-in is a quick 2-minute form where you share what you worked on, how much time you spent, and what you learned. It builds your streak. Try to check in every day!' },
  { q: 'How is my score calculated?', a: 'Your final score comes from three sources: 40% from AI analysis of your written work, 30% from Dad evaluation, and 30% from Mom evaluation. Both parents score independently. They cannot see each other scores until both have submitted.' },
  { q: 'How much can I earn?', a: 'Your reward depends on your final composite score. Check the How you will be graded section on your dashboard to see the reward tiers and what score you need for each level.' },
  { q: 'What are achievement badges?', a: 'Badges are milestones you unlock as you work. Things like completing your first check-in, maintaining a streak, writing 500+ words, or submitting all sections. Check your Achievements section on the dashboard to see which ones you have earned and which are still locked.' },
  { q: 'What is the Business Calculator?', a: 'It is an interactive tool that helps you understand business finances. Adjust sliders for selling price, cost, sales volume, and expenses to see how they affect revenue, profit, and break-even. Use it to analyze your business ideas!' },
  { q: 'How do I use the journal?', a: 'The journal is your personal space to reflect on what you are learning. Write about challenges, breakthroughs, or just how you are feeling. You can also select a mood emoji. Your parents can see your journal entries in the activity feed.' },
  { q: 'What if I need help?', a: 'In your daily check-in, select Yes, I have questions and describe what you need help with. Your parents will see your help request in their daily briefing. You can also ask questions directly. This is about learning, not struggling alone.' },
  { q: 'Can I add research sources?', a: 'Yes! At the bottom of each section, paste links to websites, videos, or articles you used for your research. Adding sources shows thoroughness and helps your parents verify your work.' },
  { q: 'What is Version 1 vs Version 2?', a: 'Version 1 is your first submission. Do your best work by the V1 deadline. After parents review and give feedback, you may have the chance to improve your answers for Version 2. The revision workflow lets you unlock submitted sections to make improvements.' },
];

const PARENT_FAQ = [
  { q: 'How do I review my child work?', a: 'Go to the parent program view and click Review work on a student card. You will see their answers for each section, with tabs to switch between sections. Leave per-question notes or section-level feedback.' },
  { q: 'How does blind scoring work?', a: 'When you evaluate a student, your scores are hidden from the other parent until both of you have submitted. This prevents one parent scores from influencing the other. After both submit, you will see a side-by-side comparison.' },
  { q: 'What is the daily briefing?', a: 'The daily briefing shows what needs your attention today: pending section reviews, help requests from students, and each student check-in details. Access it from the Daily briefing link on your home page.' },
  { q: 'How do I create a new assignment?', a: 'Go to Create and manage assignments in the admin section. Click New Program, choose a template or start from scratch, add sections with age-appropriate questions, assign students, and set deadlines.' },
  { q: 'How do I export data?', a: 'Go to the Data Export page (linked from the program view) to download CSV files of submissions, answers, check-ins, and evaluations for backup or analysis.' },
  { q: 'How do I preview what my child sees?', a: 'Click Preview as learner on the program view. Select a student to see their exact questions, resources, and difficulty level. This is read-only. No data is modified.' },
];

export default function HelpCenter() {
  const { profile } = useUser();
  const [openIdx, setOpenIdx] = useState(null);
  const [tab, setTab] = useState('student');

  const isParent = profile?.role === 'admin' || profile?.role === 'evaluator';
  const faqs = tab === 'parent' ? PARENT_FAQ : FAQ;

  return (
    <Layout userName={profile?.display_name} backTo="/" backLabel="Home">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Help center</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        Frequently asked questions about the Academy.
      </p>

      {isParent && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
          <button onClick={() => { setTab('student'); setOpenIdx(null); }}
            className={tab === 'student' ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '8px 20px', fontSize: '0.7rem' }}>
            Student FAQ
          </button>
          <button onClick={() => { setTab('parent'); setOpenIdx(null); }}
            className={tab === 'parent' ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '8px 20px', fontSize: '0.7rem' }}>
            Parent FAQ
          </button>
        </div>
      )}

      {faqs.map((faq, i) => (
        <div key={i} className="card" style={{ marginBottom: 4, padding: 0, cursor: 'pointer' }}
          onClick={() => setOpenIdx(openIdx === i ? null : i)}>
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '16px 24px'
          }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 400 }}>{faq.q}</span>
            <span style={{ fontSize: '0.88rem', color: 'var(--text-mid)', transform: openIdx === i ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
              {'\u25be'}
            </span>
          </div>
          {openIdx === i && (
            <div style={{
              padding: '0 24px 16px', fontSize: '0.85rem', fontWeight: 300,
              lineHeight: 1.7, color: 'var(--text-mid)',
              borderTop: '1px solid var(--border)', paddingTop: 12
            }}>
              {faq.a}
            </div>
          )}
        </div>
      ))}

      <div style={{ marginTop: 32, textAlign: 'center', padding: '24px 0' }}>
        <p style={{ fontSize: '0.82rem', color: 'var(--text-mid)', fontWeight: 300 }}>
          Still have questions? Ask Dad or Mom. They are here to help you learn.
        </p>
      </div>
    </Layout>
  );
}
