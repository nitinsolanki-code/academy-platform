import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

const DEFAULT_RUBRIC = {
  criteria: [
    { name: 'Research depth', maxPoints: 25 },
    { name: 'Critical thinking', maxPoints: 25 },
    { name: 'Presentation clarity', maxPoints: 20 },
    { name: 'Creativity', maxPoints: 15 },
    { name: 'Effort and completeness', maxPoints: 15 }
  ]
};

const DEFAULT_REWARDS = {
  enabled: true,
  tiers: [
    { minScore: 90, amount: 200, label: 'Outstanding' },
    { minScore: 80, amount: 150, label: 'Excellent' },
    { minScore: 70, amount: 100, label: 'Good' },
    { minScore: 60, amount: 75, label: 'Satisfactory' },
    { minScore: 0, amount: 20, label: 'Participation' }
  ]
};


const TEMPLATES = [
  {
    title: 'Introduction to Investing',
    description: 'Learn about stocks, bonds, mutual funds and how money grows over time.',
    sections: [
      { title: 'What is investing?', q16: 'What is the difference between saving and investing?\nWhat is a stock? What is a bond?\nWhat is a mutual fund?\nWhat is compound interest and why does it matter?\nWhat is risk and how does it relate to reward?', q10: 'What does it mean to invest money?\nWhat is a stock?\nWhat is compound interest?\nWhy is investing important?' },
      { title: 'Types of investments', q16: 'Compare stocks vs bonds \u2014 pros and cons?\nWhat is an index fund?\nWhat is real estate investing?\nWhat are the risks of cryptocurrency?\nHow do you decide where to put your money?', q10: 'Name three ways people can invest money\nWhat is a safer investment \u2014 stocks or savings?\nWhat is real estate investing?' },
      { title: 'Building a portfolio', q16: 'What is diversification and why is it important?\nIf you had $1,000 to invest, how would you split it up?\nWhat is a 401(k)?\nActive vs passive investing?\nWhat would you tell someone your age about investing?', q10: 'What does it mean to not put all your eggs in one basket?\nIf you had $100 to invest, what would you do?\nWhat would you tell a friend about investing?' },
    ]
  },
  {
    title: 'Understanding Credit and Debt',
    description: 'Learn how credit scores work, the true cost of debt, and how to manage money responsibly.',
    sections: [
      { title: 'What is credit?', q16: 'What is a credit score and what affects it?\nCredit card vs debit card?\nWhat does APR mean?\nWhy do lenders check your credit score?\nHow do you build credit for the first time?', q10: 'What is credit?\nWhat is a credit card?\nWhy is it important to pay back money you borrow?' },
      { title: 'Good debt vs bad debt', q16: 'What is the difference between good debt and bad debt?\nIs a student loan good or bad debt?\nWhat happens if you only pay the minimum on a credit card?\nWhat is a mortgage?', q10: 'Is borrowing money always bad?\nWhat happens if you do not pay back money you owe?\nWhat is a mortgage?' },
      { title: 'Managing money wisely', q16: 'What is a budget and how do you make one?\nWhat is the 50/30/20 rule?\nWhat is an emergency fund?\nThree habits of financially responsible people?', q10: 'What is a budget?\nWhy should you save some of your money?\nIf you earned $20 a week, how would you use it?' },
    ]
  },
  {
    title: 'How Taxes Work',
    description: 'Understand income tax, deductions, and why we pay taxes.',
    sections: [
      { title: 'Tax basics', q16: 'What is income tax and who pays it?\nGross pay vs net pay?\nWhat is a W-2 form?\nWhat are tax brackets?\nFederal vs state taxes?', q10: 'What are taxes?\nWhy do people pay taxes?\nWhat does the government use tax money for?' },
      { title: 'Deductions and filing', q16: 'What is a tax deduction? Give two examples.\nWhat is the standard deduction?\nWhat is a tax refund?\nWhen is Tax Day and what happens if you miss it?', q10: 'What is a tax deduction?\nWhat is a tax refund?\nWhen do people have to file their taxes?' },
    ]
  },
  {
    title: 'Plan a Family Vacation on a Budget',
    description: 'Research, plan and budget a real family trip.',
    sections: [
      { title: 'Pick a destination', q16: 'Research three possible destinations and explain why\nWhat time of year is best?\nWhat is the weather like?\nAny safety or travel advisories?\nWhy did you pick your final destination?', q10: 'Where would you like to go on a family vacation?\nWhy did you pick this place?\nWhat is the weather like there?' },
      { title: 'Budget the trip', q16: 'Research round-trip flights for 4 people\nResearch 3 hotel options at different price points\nEstimate daily food costs\nList 5 activities with their costs\nWhat is the total budget?', q10: 'How much do you think airplane tickets would cost?\nHow much would a hotel cost per night?\nWhat fun things would you do and how much would they cost?' },
      { title: 'Build the itinerary', q16: 'Create a day-by-day plan (at least 4 days)\nHow will you get from the airport to the hotel?\nBackup plan if weather is bad?\nWhat would you pack?\nPresent your final trip plan with total cost', q10: 'What would you do on Day 1?\nWhat would you do on Day 2?\nWhat is one thing you would definitely want to see or do?' },
    ]
  }
];


export default function AdminPrograms() {
  const navigate = useNavigate();
  const { profile } = useUser();
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editingProgram, setEditingProgram] = useState(null);

  // Create form state
  const [form, setForm] = useState({
    title: '',
    description: '',
    program_name: 'Solanki Family Academy',
    status: 'active',
    v1Deadline: '',
    v2Deadline: '',
    presStart: '',
    presEnd: '',
    maxReward: 200,
    students: [], // user IDs to assign
    sections: [{ title: '', targetDate: '', estimatedMinutes: 60, questions16: '', questions10: '' }]
  });

  const [allUsers, setAllUsers] = useState([]);

  useEffect(() => {
    const fetch = async () => {
      const { data: progs } = await supabase
        .from('programs').select('*').order('created_at', { ascending: false });
      setPrograms(progs || []);

      const { data: users } = await supabase
        .from('users').select('id, display_name, email, role, age');
      setAllUsers(users || []);

      setLoading(false);
    };
    fetch();
  }, []);

  const learners = allUsers.filter(u => u.role === 'learner' || u.role === 'student' || (u.age && u.age < 18));
  const parents = allUsers.filter(u => u.role === 'admin' || u.role === 'evaluator');

  const addSection = () => {
    setForm(prev => ({
      ...prev,
      sections: [...prev.sections, { title: '', targetDate: '', estimatedMinutes: 60, questions16: '', questions10: '' }]
    }));
  };

  const updateSection = (idx, field, value) => {
    setForm(prev => {
      const updated = [...prev.sections];
      updated[idx] = { ...updated[idx], [field]: value };
      return { ...prev, sections: updated };
    });
  };

  const removeSection = (idx) => {
    setForm(prev => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== idx)
    }));
  };

  const toggleStudent = (userId) => {
    setForm(prev => ({
      ...prev,
      students: prev.students.includes(userId)
        ? prev.students.filter(id => id !== userId)
        : [...prev.students, userId]
    }));
  };

  const handleCreate = async () => {
    if (!form.title.trim()) return alert('Title is required');
    if (form.sections.some(s => !s.title.trim())) return alert('All sections need a title');

    setCreating(true);
    try {
      // 1. Create the program
      const programId = crypto.randomUUID();
      const { error: progError } = await supabase.from('programs').insert({
        id: programId,
        title: form.title,
        description: form.description,
        program_name: form.program_name,
        status: form.status,
        schedule: {
          v1Deadline: form.v1Deadline || null,
          v2Deadline: form.v2Deadline || null,
          presentationWindow: form.presStart ? { start: form.presStart, end: form.presEnd || form.presStart } : null
        },
        rewards: DEFAULT_REWARDS,
        rubric: DEFAULT_RUBRIC,
        features: { dailyCheckins: true, presentations: true, aiGrading: true }
      });
      if (progError) throw progError;

      // 2. Create sections
      for (let i = 0; i < form.sections.length; i++) {
        const sec = form.sections[i];
        // Parse questions from text (one per line)
        const parse16 = sec.questions16.trim().split('\n').filter(q => q.trim()).map((q, qi) => ({
          id: `q${qi + 1}`,
          label: q.trim(),
          type: 'text',
          placeholder: 'Explain in your own words...'
        }));
        const parse10 = sec.questions10.trim() ? sec.questions10.trim().split('\n').filter(q => q.trim()).map((q, qi) => ({
          id: `q${qi + 1}`,
          label: q.trim(),
          type: 'text',
          placeholder: 'Explain in your own words...'
        })) : parse16; // If no age-10 questions, use same as 16

        const { error: secError } = await supabase.from('sections').insert({
          id: crypto.randomUUID(),
          program_id: programId,
          title: sec.title,
          sort_order: i + 1,
          target_date: sec.targetDate || null,
          estimated_minutes: parseInt(sec.estimatedMinutes) || 60,
          questions: { '16': parse16, '10': parse10 },
          resources: []
        });
        if (secError) throw secError;
      }

      // 3. Add participants
      const participants = [];
      // Add selected students as learners
      for (const uid of form.students) {
        participants.push({ program_id: programId, user_id: uid, roles: ['learner'] });
      }
      // Add all parents/admins as evaluators
      for (const p of parents) {
        if (!form.students.includes(p.id)) {
          participants.push({ program_id: programId, user_id: p.id, roles: ['admin', 'evaluator'] });
        }
      }
      if (participants.length) {
        const { error: partError } = await supabase.from('participants').insert(participants);
        if (partError) throw partError;
      }

      // Refresh
      const { data: progs } = await supabase.from('programs').select('*').order('created_at', { ascending: false });
      setPrograms(progs || []);
      setShowCreate(false);
      setForm({
        title: '', description: '', program_name: 'Solanki Family Academy', status: 'active',
        v1Deadline: '', v2Deadline: '', presStart: '', presEnd: '', maxReward: 200,
        students: [], sections: [{ title: '', targetDate: '', estimatedMinutes: 60, questions16: '', questions10: '' }]
      });
    } catch (err) {
      console.error('Create program error:', err);
      alert('Error creating program: ' + err.message);
    }
    setCreating(false);
  };

  const handleDelete = async (programId) => {
    if (!confirm('Delete this program? This will also remove all sections, submissions, and participant assignments.')) return;
    // Delete in order: evaluations, feedback, checkins, submissions, participants, sections, program
    await supabase.from('evaluations').delete().eq('program_id', programId);
    await supabase.from('feedback').delete().eq('program_id', programId);
    await supabase.from('checkins').delete().eq('program_id', programId);
    await supabase.from('submissions').delete().eq('program_id', programId);
    await supabase.from('participants').delete().eq('program_id', programId);
    await supabase.from('sections').delete().eq('program_id', programId);
    await supabase.from('programs').delete().eq('id', programId);
    setPrograms(prev => prev.filter(p => p.id !== programId));
  };

  const handleDuplicate = async (prog) => {
    // Fetch sections
    const { data: secs } = await supabase.from('sections').select('*').eq('program_id', prog.id).order('sort_order');

    const newId = crypto.randomUUID();
    await supabase.from('programs').insert({
      id: newId,
      title: prog.title + ' (Copy)',
      description: prog.description,
      program_name: prog.program_name,
      status: 'draft',
      schedule: prog.schedule,
      rewards: prog.rewards,
      rubric: prog.rubric,
      features: prog.features
    });

    for (const sec of (secs || [])) {
      await supabase.from('sections').insert({
        id: crypto.randomUUID(),
        program_id: newId,
        title: sec.title,
        sort_order: sec.sort_order,
        target_date: sec.target_date,
        estimated_minutes: sec.estimated_minutes,
        questions: sec.questions,
        resources: sec.resources
      });
    }

    // Copy participants
    const { data: parts } = await supabase.from('participants').select('*').eq('program_id', prog.id);
    for (const p of (parts || [])) {
      await supabase.from('participants').insert({
        program_id: newId, user_id: p.user_id, roles: p.roles
      });
    }

    const { data: progs } = await supabase.from('programs').select('*').order('created_at', { ascending: false });
    setPrograms(progs || []);
  };

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const inputStyle = {
    width: '100%', padding: '10px 12px', fontFamily: 'var(--font-sans)',
    fontSize: '0.88rem', border: '1px solid var(--border)', background: 'var(--bg)',
    outline: 'none', color: 'var(--text)', fontWeight: 300
  };

  return (
    <Layout userName={profile?.display_name} backTo="/" backLabel="Home">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 className="page-title" style={{ marginBottom: 0 }}>Programs</h1>
        <button className="btn-primary" onClick={() => setShowCreate(!showCreate)}
          style={{ padding: '10px 24px', fontSize: '0.75rem' }}>
          {showCreate ? 'Cancel' : '+ New Program'}
        </button>
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="card fade-up" style={{ padding: 32, marginBottom: 24 }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.3rem', fontWeight: 300, marginBottom: 16 }}>
            Create new assignment
          </h2>

          {/* Template picker */}
          <div style={{ marginBottom: 20 }}>
            <label className="form-label" style={{ marginBottom: 8 }}>Start from a template</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {TEMPLATES.map((t, i) => (
                <button key={i} onClick={() => setForm(prev => ({
                  ...prev,
                  title: t.title,
                  description: t.description,
                  sections: t.sections.map((s, si) => ({
                    title: s.title, targetDate: '', estimatedMinutes: 60,
                    questions16: s.q16, questions10: s.q10
                  }))
                }))} style={{
                  padding: '8px 14px', fontSize: '0.8rem', fontWeight: 300,
                  background: form.title === t.title ? 'var(--accent)' : 'var(--bg)',
                  border: form.title === t.title ? '2px solid var(--text)' : '1px solid var(--border)',
                  cursor: 'pointer', color: 'var(--text)', fontFamily: 'var(--font-sans)'
                }}>
                  {t.title}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Program title *</label>
            <input style={inputStyle} value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
              placeholder="e.g., Introduction to Investing" />
          </div>

          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-textarea" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
              placeholder="What will students learn?" rows={2} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
            <div className="form-group">
              <label className="form-label">V1 deadline</label>
              <input type="date" style={inputStyle} value={form.v1Deadline} onChange={e => setForm(p => ({ ...p, v1Deadline: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">V2 deadline (optional)</label>
              <input type="date" style={inputStyle} value={form.v2Deadline} onChange={e => setForm(p => ({ ...p, v2Deadline: e.target.value }))} />
            </div>
          </div>

          {/* Assign students */}
          <div className="form-group">
            <label className="form-label">Assign students</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {learners.map(l => (
                <label key={l.id} style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
                  border: form.students.includes(l.id) ? '2px solid var(--text)' : '1px solid var(--border)',
                  background: form.students.includes(l.id) ? 'var(--accent)' : 'var(--bg)',
                  cursor: 'pointer', fontSize: '0.85rem', fontWeight: 300
                }}>
                  <input type="checkbox" checked={form.students.includes(l.id)} onChange={() => toggleStudent(l.id)}
                    style={{ display: 'none' }} />
                  {l.display_name} {l.age ? `(${l.age})` : ''}
                </label>
              ))}
            </div>
          </div>

          {/* Sections */}
          <div style={{ marginTop: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <label className="form-label" style={{ marginBottom: 0 }}>Sections</label>
              <button onClick={addSection} style={{
                background: 'none', border: '1px solid var(--border)', padding: '6px 14px',
                fontSize: '0.75rem', cursor: 'pointer', color: 'var(--text)', fontWeight: 300
              }}>+ Add section</button>
            </div>

            {form.sections.map((sec, i) => (
              <div key={i} style={{
                padding: 20, marginBottom: 12, border: '1px solid var(--border)', background: 'var(--bg)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--text-mid)' }}>Section {i + 1}</span>
                  {form.sections.length > 1 && (
                    <button onClick={() => removeSection(i)} style={{
                      background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer', fontSize: '0.78rem'
                    }}>Remove</button>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, marginBottom: 12 }}>
                  <input style={inputStyle} value={sec.title} onChange={e => updateSection(i, 'title', e.target.value)}
                    placeholder="Section title *" />
                  <input type="date" style={inputStyle} value={sec.targetDate} onChange={e => updateSection(i, 'targetDate', e.target.value)} />
                </div>

                <div className="form-group" style={{ marginBottom: 8 }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-mid)', marginBottom: 4, display: 'block' }}>
                    Questions for age 16 (one per line)
                  </label>
                  <textarea className="form-textarea" value={sec.questions16}
                    onChange={e => updateSection(i, 'questions16', e.target.value)}
                    placeholder="What is a business?\nWhat is an LLC?\nWhy do people start businesses?" rows={3} />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-mid)', marginBottom: 4, display: 'block' }}>
                    Questions for age 10 (one per line, leave blank to use same as 16)
                  </label>
                  <textarea className="form-textarea" value={sec.questions10}
                    onChange={e => updateSection(i, 'questions10', e.target.value)}
                    placeholder="Leave empty to use the same questions" rows={2} />
                </div>
              </div>
            ))}
          </div>

          <button className="btn-primary" onClick={handleCreate} disabled={creating}
            style={{ width: '100%', marginTop: 16, padding: '14px 32px' }}>
            {creating ? 'Creating...' : 'Create program'}
          </button>
        </div>
      )}

      {/* Existing programs list */}
      {programs.map(prog => {
        const statusColor = prog.status === 'active' ? 'var(--success)' : prog.status === 'draft' ? 'var(--warning)' : 'var(--text-mid)';
        return (
          <div key={prog.id} className="card" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div className="eyebrow" style={{ marginBottom: 4 }}>{prog.program_name}</div>
                <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', fontWeight: 300, marginBottom: 4 }}>
                  {prog.title}
                </h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-mid)', fontWeight: 300 }}>{prog.description}</p>
              </div>
              <span className="badge" style={{
                borderColor: statusColor, color: statusColor,
                fontSize: '0.6rem', letterSpacing: 1.5, textTransform: 'uppercase',
                padding: '4px 10px', border: `1px solid ${statusColor}`
              }}>{prog.status}</span>
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button className="btn-secondary" style={{ padding: '8px 16px', fontSize: '0.7rem' }}
                onClick={() => navigate(`/parent/program/${prog.id}`)}>
                View
              </button>
              <button className="btn-secondary" style={{ padding: '8px 16px', fontSize: '0.7rem' }}
                onClick={() => handleDuplicate(prog)}>
                Duplicate
              </button>
              <button style={{
                padding: '8px 16px', fontSize: '0.7rem', background: 'none',
                border: '1px solid var(--error)', color: 'var(--error)', cursor: 'pointer',
                fontFamily: 'var(--font-sans)', fontWeight: 500, letterSpacing: 1.5, textTransform: 'uppercase'
              }}
                onClick={() => handleDelete(prog.id)}>
                Delete
              </button>
            </div>
          </div>
        );
      })}

      {programs.length === 0 && !showCreate && (
        <div className="empty-state">
          <h3>No programs yet</h3>
          <p>Click "New Program" to create your first assignment.</p>
        </div>
      )}
    </Layout>
  );
}
