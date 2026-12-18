import { useParams } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import LoadingSkeleton from '../components/LoadingSkeleton';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function ProgressSnapshot() {
  const { programId } = useParams();
  const { profile } = useUser();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      const { data: prog } = await supabase.from('programs').select('*').eq('id', programId).single();
      const { data: secs } = await supabase.from('sections').select('id, title').eq('program_id', programId).order('sort_order');
      const { data: parts } = await supabase.from('participants').select('user_id, roles').eq('program_id', programId);
      const learnerIds = parts?.filter(p => p.roles.includes('learner')).map(p => p.user_id) || [];
      const { data: users } = await supabase.from('users').select('id, display_name, age').in('id', learnerIds);
      const { data: subs } = await supabase.from('submissions').select('*').eq('program_id', programId).in('user_id', learnerIds);
      const { data: checks } = await supabase.from('checkins').select('user_id, checkin_date').eq('program_id', programId).in('user_id', learnerIds);

      const totalSections = secs?.length || 1;
      const studentStats = (users || []).map(u => {
        const mySubs = (subs || []).filter(s => s.user_id === u.id);
        const submitted = mySubs.filter(s => s.status === 'submitted').length;
        const totalWords = mySubs.reduce((sum, s) =>
          sum + Object.values(s.answers || {}).reduce((w, a) =>
            w + (typeof a === 'string' ? a.trim().split(/\s+/).filter(Boolean).length : 0), 0), 0);
        const myCheckins = new Set((checks || []).filter(c => c.user_id === u.id).map(c => c.checkin_date)).size;
        return { name: u.display_name, age: u.age, submitted, totalSections, pct: Math.round(submitted / totalSections * 100), totalWords, checkinDays: myCheckins };
      });

      setData({ program: prog, sections: secs, students: studentStats });
      setLoading(false);
    };
    fetch();
  }, [programId]);

  const generateText = () => {
    if (!data) return '';
    const lines = [];
    lines.push('SOLANKI FAMILY ACADEMY - PROGRESS REPORT');
    lines.push('Program: ' + (data.program?.title || 'Academy'));
    lines.push('Date: ' + new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }));
    lines.push('');
    data.students.forEach(s => {
      lines.push(s.name + ' (age ' + s.age + ')');
      lines.push('  Sections: ' + s.submitted + '/' + s.totalSections + ' (' + s.pct + '%)');
      lines.push('  Words written: ' + s.totalWords.toLocaleString());
      lines.push('  Check-in days: ' + s.checkinDays);
      lines.push('');
    });
    lines.push('View at: https://academy.solanki.co');
    return lines.join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generateText());
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {}
  };

  if (loading) {
    return <Layout userName={profile?.display_name}><LoadingSkeleton type="list" /></Layout>;
  }

  return (
    <Layout userName={profile?.display_name} backTo={'/parent/program/' + programId} backLabel="Back to program">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Progress snapshot</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        A shareable summary of how everyone is doing.
      </p>

      <div className="card" style={{ marginBottom: 16 }}>
        <pre style={{
          fontFamily: 'var(--font-sans)', fontSize: '0.82rem', fontWeight: 300,
          lineHeight: 1.7, whiteSpace: 'pre-wrap', color: 'var(--text-mid)',
          margin: 0,
        }}>
          {generateText()}
        </pre>
      </div>

      <button className="btn-primary" onClick={handleCopy} style={{ padding: '12px 28px' }}>
        {copied ? 'Copied!' : 'Copy to clipboard'}
      </button>
    </Layout>
  );
}
