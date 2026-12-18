import { useParams } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import LoadingSkeleton from '../components/LoadingSkeleton';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function DataExport() {
  const { programId } = useParams();
  const { profile } = useUser();
  const [program, setProgram] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');

  useEffect(() => {
    const fetch = async () => {
      const { data: prog } = await supabase.from('programs').select('*').eq('id', programId).single();
      setProgram(prog);
      setLoading(false);
    };
    fetch();
  }, [programId]);

  const downloadCSV = (filename, headers, rows) => {
    const escape = (v) => {
      const s = String(v == null ? '' : v).replace(/"/g, '""');
      return s.includes(',') || s.includes('\n') || s.includes('"') ? '"' + s + '"' : s;
    };
    const csv = [headers.join(','), ...rows.map(r => r.map(escape).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportSubmissions = async () => {
    setExporting('submissions');
    const { data: subs } = await supabase.from('submissions').select('*, section:section_id(title), student:user_id(display_name)')
      .eq('program_id', programId);
    const headers = ['Student', 'Section', 'Status', 'Last Saved', 'Answers Count', 'Sources Count', 'Word Count'];
    const rows = (subs || []).map(s => {
      const answers = s.answers || {};
      const wordCount = Object.values(answers).reduce((sum, a) => sum + (typeof a === 'string' ? a.trim().split(/\s+/).length : 0), 0);
      return [
        s.student?.display_name || '', s.section?.title || '', s.status,
        s.saved_at ? new Date(s.saved_at).toLocaleString() : '',
        Object.values(answers).filter(v => v && v.toString().trim()).length,
        (s.sources || []).length, wordCount
      ];
    });
    downloadCSV((program?.title || 'program') + '-submissions.csv', headers, rows);
    setExporting('');
  };

  const exportCheckins = async () => {
    setExporting('checkins');
    const { data: parts } = await supabase.from('participants').select('user_id, roles').eq('program_id', programId);
    const learnerIds = parts?.filter(p => p.roles.includes('learner')).map(p => p.user_id) || [];
    const { data: users } = await supabase.from('users').select('id, display_name').in('id', learnerIds);
    const nameMap = {};
    (users || []).forEach(u => { nameMap[u.id] = u.display_name; });
    const { data: checks } = await supabase.from('checkins').select('*')
      .eq('program_id', programId).in('user_id', learnerIds).order('checkin_date', { ascending: false });
    const headers = ['Student', 'Date', 'Time Spent', 'What They Did', 'What They Learned', 'Needs Help', 'Help Details'];
    const rows = (checks || []).filter(c => !c.accomplished?.startsWith('[JOURNAL]')).map(c => [
      nameMap[c.user_id] || '', c.checkin_date, c.time_spent || '',
      c.accomplished || '', c.learned || '', c.needs_help ? 'Yes' : 'No', c.help_details || ''
    ]);
    downloadCSV((program?.title || 'program') + '-checkins.csv', headers, rows);
    setExporting('');
  };

  const exportEvaluations = async () => {
    setExporting('evaluations');
    const { data: evals } = await supabase.from('evaluations')
      .select('*, student:student_id(display_name), evaluator:evaluator_id(display_name)')
      .eq('program_id', programId);
    const headers = ['Student', 'Evaluator', 'Type', 'Total Score', 'Positives', 'Improvements', 'Date'];
    const rows = (evals || []).map(e => [
      e.student?.display_name || '', e.evaluator?.display_name || '', e.eval_type,
      e.total_score, e.feedback?.positives || '', e.feedback?.improvements || '',
      e.created_at ? new Date(e.created_at).toLocaleString() : ''
    ]);
    downloadCSV((program?.title || 'program') + '-evaluations.csv', headers, rows);
    setExporting('');
  };

  const exportAllAnswers = async () => {
    setExporting('answers');
    const { data: secs } = await supabase.from('sections').select('*').eq('program_id', programId).order('sort_order');
    const { data: subs } = await supabase.from('submissions').select('*, student:user_id(display_name, age)')
      .eq('program_id', programId);
    const headers = ['Student', 'Age', 'Section', 'Question', 'Answer', 'Word Count'];
    const rows = [];
    (subs || []).forEach(sub => {
      const sec = secs?.find(s => s.id === sub.section_id);
      if (!sec) return;
      const ageKey = String((sub.student?.age || 16) <= 12 ? 10 : 16);
      const questions = sec.questions?.[ageKey] || sec.questions || [];
      (Array.isArray(questions) ? questions : []).forEach(q => {
        if (q.type === 'repeating') {
          for (let n = 1; n <= (q.count || 5); n++) {
            (q.fields || []).forEach(f => {
              const key = q.id + '_' + n + '_' + f.id;
              const val = sub.answers?.[key];
              if (val?.toString().trim()) {
                rows.push([
                  sub.student?.display_name || '', sub.student?.age || '',
                  sec.title, q.id + ' #' + n + ': ' + (f.label || f.id), val,
                  typeof val === 'string' ? val.trim().split(/\s+/).length : 0
                ]);
              }
            });
          }
        } else {
          const val = sub.answers?.[q.id];
          if (val?.toString().trim()) {
            rows.push([
              sub.student?.display_name || '', sub.student?.age || '',
              sec.title, q.label || q.text || q.id, val,
              typeof val === 'string' ? val.trim().split(/\s+/).length : 0
            ]);
          }
        }
      });
    });
    downloadCSV((program?.title || 'program') + '-all-answers.csv', headers, rows);
    setExporting('');
  };

  if (loading) {
    return <Layout userName={profile?.display_name}><LoadingSkeleton type="list" /></Layout>;
  }

  const exports = [
    { id: 'submissions', label: 'Submissions summary', desc: 'Status, answer counts, word counts per student per section', action: exportSubmissions },
    { id: 'answers', label: 'All answers (detailed)', desc: 'Every question and answer, with word counts', action: exportAllAnswers },
    { id: 'checkins', label: 'Daily check-ins', desc: 'What students did, learned, time spent, help requests', action: exportCheckins },
    { id: 'evaluations', label: 'Evaluations', desc: 'Parent and AI scores, feedback', action: exportEvaluations },
  ];

  return (
    <Layout userName={profile?.display_name} backTo={'/parent/program/' + programId} backLabel="Back to program">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Export data</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        Download program data as CSV files for backup or analysis.
      </p>

      {exports.map(exp => (
        <div key={exp.id} className="card" style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontWeight: 500, fontSize: '0.88rem', marginBottom: 2 }}>{exp.label}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300 }}>{exp.desc}</div>
          </div>
          <button className="btn-secondary" onClick={exp.action} disabled={exporting === exp.id}
            style={{ padding: '8px 20px', fontSize: '0.68rem', flexShrink: 0 }}>
            {exporting === exp.id ? 'Exporting...' : 'Download'}
          </button>
        </div>
      ))}
    </Layout>
  );
}
