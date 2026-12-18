import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import Layout from '../components/Layout';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function GoalSetting() {
  const { programId } = useParams();
  const { profile } = useUser();
  const [goals, setGoals] = useState([]);
  const [newGoal, setNewGoal] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      // Goals stored in checkins table with [GOAL] prefix convention
      const { data } = await supabase.from('checkins').select('*')
        .eq('program_id', programId).eq('user_id', profile?.id)
        .like('accomplished', '[GOAL]%')
        .order('created_at', { ascending: false });
      setGoals((data || []).map(c => ({
        id: c.id,
        text: c.accomplished.replace('[GOAL] ', ''),
        completed: c.learned === 'completed',
        date: c.checkin_date,
      })));
      setLoading(false);
    };
    if (profile?.id) fetch();
  }, [programId, profile?.id]);

  const addGoal = async () => {
    if (!newGoal.trim()) return;
    const today = new Date().toISOString().split('T')[0];
    const { data, error } = await supabase.from('checkins').insert({
      program_id: programId,
      user_id: profile.id,
      checkin_date: today,
      accomplished: '[GOAL] ' + newGoal.trim(),
      learned: 'pending',
      time_spent: '0',
    }).select().single();

    if (!error && data) {
      setGoals(prev => [{ id: data.id, text: newGoal.trim(), completed: false, date: today }, ...prev]);
      setNewGoal('');
    }
  };

  const toggleGoal = async (goal) => {
    const newStatus = goal.completed ? 'pending' : 'completed';
    await supabase.from('checkins').update({ learned: newStatus }).eq('id', goal.id);
    setGoals(prev => prev.map(g => g.id === goal.id ? { ...g, completed: !g.completed } : g));
  };

  if (loading) {
    return <Layout userName={profile?.display_name}><LoadingSkeleton type="list" /></Layout>;
  }

  const active = goals.filter(g => !g.completed);
  const done = goals.filter(g => g.completed);

  return (
    <Layout userName={profile?.display_name} backTo={'/dashboard/' + programId} backLabel="Dashboard">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>My goals</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        Set personal learning goals and track your progress.
      </p>

      {/* Add goal */}
      <div className="card" style={{ marginBottom: 24, display: 'flex', gap: 8, alignItems: 'center' }}>
        <input type="text" value={newGoal} onChange={e => setNewGoal(e.target.value)}
          placeholder="What do you want to accomplish?"
          onKeyDown={e => e.key === 'Enter' && addGoal()}
          style={{
            flex: 1, padding: '10px 12px', fontSize: '0.88rem',
            border: '1px solid var(--border)', background: 'var(--bg)',
            fontFamily: 'var(--font-sans)', color: 'var(--text)', fontWeight: 300
          }} />
        <button className="btn-primary" onClick={addGoal} disabled={!newGoal.trim()}
          style={{ padding: '10px 20px', flexShrink: 0 }}>
          Add
        </button>
      </div>

      {/* Active goals */}
      {active.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Active ({active.length})</div>
          {active.map(g => (
            <div key={g.id} className="card" style={{ marginBottom: 4, display: 'flex', gap: 12, alignItems: 'center', cursor: 'pointer' }}
              onClick={() => toggleGoal(g)}>
              <div style={{
                width: 20, height: 20, borderRadius: '50%',
                border: '2px solid var(--border)', flexShrink: 0
              }} />
              <div>
                <div style={{ fontSize: '0.88rem', fontWeight: 400 }}>{g.text}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-light)' }}>Set {g.date}</div>
              </div>
            </div>
          ))}
        </>
      )}

      {/* Completed goals */}
      {done.length > 0 && (
        <>
          <div className="eyebrow" style={{ marginTop: 24, marginBottom: 8 }}>Completed ({done.length})</div>
          {done.map(g => (
            <div key={g.id} className="card" style={{ marginBottom: 4, display: 'flex', gap: 12, alignItems: 'center', cursor: 'pointer', opacity: 0.6 }}
              onClick={() => toggleGoal(g)}>
              <div style={{
                width: 20, height: 20, borderRadius: '50%',
                background: 'var(--text)', flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--bg)', fontSize: '0.7rem'
              }}>
                {'\u2713'}
              </div>
              <div>
                <div style={{ fontSize: '0.88rem', fontWeight: 400, textDecoration: 'line-through' }}>{g.text}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-light)' }}>Set {g.date}</div>
              </div>
            </div>
          ))}
        </>
      )}

      {goals.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: '40px 24px' }}>
          <div style={{ fontSize: '2rem', marginBottom: 8 }}>{'\ud83c\udfaf'}</div>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-mid)', fontWeight: 300, marginBottom: 4 }}>
            No goals set yet
          </p>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-light)', fontWeight: 300 }}>
            Set a goal above to start tracking your progress.
          </p>
        </div>
      )}
    </Layout>
  );
}
