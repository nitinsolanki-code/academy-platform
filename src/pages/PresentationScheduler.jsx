import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function PresentationScheduler() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const { profile } = useUser();
  const [program, setProgram] = useState(null);
  const [students, setStudents] = useState([]);
  const [schedules, setSchedules] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data: prog } = await supabase.from('programs').select('*').eq('id', programId).single();
      setProgram(prog);

      const { data: parts } = await supabase.from('participants').select('user_id, roles').eq('program_id', programId);
      const learnerIds = parts?.filter(p => p.roles.includes('learner')).map(p => p.user_id) || [];

      if (learnerIds.length) {
        const { data: users } = await supabase.from('users').select('*').in('id', learnerIds);
        setStudents(users || []);
      }

      // Load existing schedule from program metadata
      if (prog?.schedule?.presentations) {
        setSchedules(prog.schedule.presentations);
      }

      setLoading(false);
    };
    fetch();
  }, [programId]);

  const updateSchedule = (studentId, evaluator, field, value) => {
    setSchedules(prev => ({
      ...prev,
      [`${studentId}_${evaluator}`]: {
        ...(prev[`${studentId}_${evaluator}`] || {}),
        [field]: value,
        studentId,
        evaluator
      }
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase
      .from('programs')
      .update({
        schedule: {
          ...program.schedule,
          presentations: schedules
        }
      })
      .eq('id', programId);

    if (!error) {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
    setSaving(false);
  };

  if (loading || !program) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const evaluators = ['Dad', 'Mom'];
  const presWindow = program.schedule?.presentationWindow;

  return (
    <Layout userName={profile?.display_name} backTo={`/parent/program/${programId}`} backLabel="Back to program">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>Presentation schedule</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        Schedule when each student presents their work to Dad and Mom.
        {presWindow && (
          <span> Window: {new Date(presWindow.start + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – {new Date(presWindow.end + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
        )}
      </p>

      {students.map(student => (
        <div key={student.id} className="card" style={{ marginBottom: 16 }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', fontWeight: 300, marginBottom: 16 }}>
            {student.display_name}'s presentations
          </h3>

          {evaluators.map(evaluator => {
            const key = `${student.id}_${evaluator}`;
            const sched = schedules[key] || {};

            return (
              <div key={evaluator} style={{
                padding: '16px 20px', marginBottom: 8,
                background: 'var(--bg)', border: '1px solid var(--border)'
              }}>
                <div style={{ fontWeight: 500, fontSize: '0.85rem', marginBottom: 12 }}>
                  Presentation to {evaluator}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: 'var(--text-mid)', display: 'block', marginBottom: 4 }}>Date</label>
                    <input type="date" value={sched.date || ''}
                      onChange={e => updateSchedule(student.id, evaluator, 'date', e.target.value)}
                      style={{
                        width: '100%', padding: '8px 10px', fontSize: '0.85rem',
                        border: '1px solid var(--border)', background: 'var(--bg)',
                        fontFamily: 'var(--font-sans)', color: 'var(--text)'
                      }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: 'var(--text-mid)', display: 'block', marginBottom: 4 }}>Time</label>
                    <input type="time" value={sched.time || ''}
                      onChange={e => updateSchedule(student.id, evaluator, 'time', e.target.value)}
                      style={{
                        width: '100%', padding: '8px 10px', fontSize: '0.85rem',
                        border: '1px solid var(--border)', background: 'var(--bg)',
                        fontFamily: 'var(--font-sans)', color: 'var(--text)'
                      }} />
                  </div>
                </div>
                <div style={{ marginTop: 8 }}>
                  <label style={{ fontSize: '0.72rem', color: 'var(--text-mid)', display: 'block', marginBottom: 4 }}>Location / Notes</label>
                  <input type="text" value={sched.notes || ''}
                    onChange={e => updateSchedule(student.id, evaluator, 'notes', e.target.value)}
                    placeholder="e.g., Living room, 15 minutes"
                    style={{
                      width: '100%', padding: '8px 10px', fontSize: '0.85rem',
                      border: '1px solid var(--border)', background: 'var(--bg)',
                      fontFamily: 'var(--font-sans)', color: 'var(--text)'
                    }} />
                </div>
                {sched.date && sched.time && (
                  <div style={{ marginTop: 8, fontSize: '0.78rem', color: 'var(--success)' }}>
                    ✓ Scheduled: {new Date(sched.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} at {sched.time}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 16 }}>
        <button className="btn-primary" onClick={handleSave} disabled={saving}
          style={{ padding: '12px 32px' }}>
          {saving ? 'Saving...' : 'Save schedule'}
        </button>
        {saved && (
          <span style={{ fontSize: '0.82rem', color: 'var(--success)' }}>✓ Schedule saved</span>
        )}
      </div>
    </Layout>
  );
}
