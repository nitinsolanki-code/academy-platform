import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function Journal() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const { profile } = useUser();
  const [entries, setEntries] = useState([]);
  const [newEntry, setNewEntry] = useState('');
  const [mood, setMood] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      // Store journal entries in checkins table with a special flag, or use a simple local approach
      // For now, use the checkins table — journal entries have accomplished field starting with [JOURNAL]
      const { data } = await supabase
        .from('checkins')
        .select('*')
        .eq('program_id', programId)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      // Split into journal entries and regular check-ins
      const journalEntries = (data || []).filter(e => e.accomplished?.startsWith('[JOURNAL]'));
      const regularCheckins = (data || []).filter(e => !e.accomplished?.startsWith('[JOURNAL]'));

      // Combine and sort — show all as a timeline
      const all = [
        ...journalEntries.map(e => ({
          ...e,
          type: 'journal',
          text: e.accomplished.replace('[JOURNAL] ', ''),
          mood: e.time_spent // repurpose time_spent for mood
        })),
        ...regularCheckins.map(e => ({
          ...e,
          type: 'checkin',
          text: e.accomplished
        }))
      ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      setEntries(all);
      setLoading(false);
    };
    fetch();
  }, [programId]);

  const handleSave = async () => {
    if (!newEntry.trim()) return;
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase.from('checkins').insert({
      program_id: programId,
      user_id: user.id,
      checkin_date: new Date().toISOString().split('T')[0],
      accomplished: `[JOURNAL] ${newEntry.trim()}`,
      time_spent: mood || null,
      learned: null,
      needs_help: false
    }).select().single();

    if (!error && data) {
      setEntries(prev => [{
        ...data, type: 'journal', text: newEntry.trim(), mood
      }, ...prev]);
      setNewEntry('');
      setMood('');
    }
    setSaving(false);
  };

  if (loading) {
    return <Layout userName={profile?.display_name}><div className="loading"><div className="loading-spinner" /></div></Layout>;
  }

  const moods = [
    { emoji: '😤', label: 'Frustrated' },
    { emoji: '😐', label: 'Okay' },
    { emoji: '🙂', label: 'Good' },
    { emoji: '😊', label: 'Great' },
    { emoji: '🤩', label: 'Amazing' },
  ];

  return (
    <Layout userName={profile?.display_name} backTo={`/program/${programId}`} backLabel="Back to challenge">
      <h1 className="page-title" style={{ fontSize: '1.6rem' }}>My journal</h1>
      <p className="page-subtitle" style={{ marginBottom: 24 }}>
        Reflect on what you're learning, how you're feeling, and what's on your mind.
      </p>

      {/* New entry */}
      <div className="card" style={{ padding: '24px 28px', marginBottom: 24, background: 'var(--bg-card)' }}>
        <textarea
          className="form-textarea"
          style={{ background: 'var(--white)', minHeight: 100 }}
          placeholder="What's on your mind? What did you learn today? What was challenging?"
          value={newEntry}
          onChange={e => setNewEntry(e.target.value)}
        />

        {newEntry.trim() && (
          <div style={{ marginTop: 12 }}>
            <label style={{ fontSize: '0.78rem', fontWeight: 300, color: 'var(--text-mid)', marginBottom: 6, display: 'block' }}>
              How are you feeling?
            </label>
            <div style={{ display: 'flex', gap: 6 }}>
              {moods.map(m => (
                <button key={m.emoji} onClick={() => setMood(m.label)}
                  title={m.label}
                  style={{
                    padding: '8px 12px', fontSize: '1.2rem', cursor: 'pointer',
                    background: mood === m.label ? 'var(--text)' : 'var(--white)',
                    border: '1px solid var(--border)', borderRadius: 2,
                    filter: mood === m.label ? 'none' : 'grayscale(0.5)'
                  }}>
                  {m.emoji}
                </button>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-light)' }}>
            {newEntry.trim() ? `${newEntry.trim().split(/\s+/).length} words` : ''}
          </span>
          <button className="btn-primary" onClick={handleSave} disabled={!newEntry.trim() || saving}
            style={{ padding: '10px 24px', fontSize: '0.7rem' }}>
            {saving ? 'Saving...' : 'Save entry'}
          </button>
        </div>
      </div>

      {/* Timeline */}
      {entries.length === 0 ? (
        <div className="empty-state" style={{ padding: 48 }}>
          <h3>No entries yet</h3>
          <p>Start writing about your learning journey.</p>
        </div>
      ) : (
        <div>
          {entries.map((entry, i) => {
            const date = new Date(entry.created_at);
            const dateStr = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
            const timeStr = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

            return (
              <div key={entry.id || i} style={{
                display: 'flex', gap: 16, marginBottom: 2,
                paddingLeft: 20, borderLeft: `2px solid ${entry.type === 'journal' ? 'var(--accent-warm)' : 'var(--accent)'}`
              }}>
                <div style={{ flex: 1, padding: '12px 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '0.9rem' }}>
                        {entry.type === 'journal' ? '📝' : '📋'}
                      </span>
                      <span style={{ fontSize: '0.72rem', fontWeight: 500, letterSpacing: 1, textTransform: 'uppercase', color: 'var(--text-mid)' }}>
                        {entry.type === 'journal' ? 'Journal' : 'Check-in'}
                      </span>
                      {entry.mood && (
                        <span style={{ fontSize: '0.78rem' }}>
                          {moods.find(m => m.label === entry.mood)?.emoji || ''}
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-light)' }}>
                      {dateStr} · {timeStr}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.88rem', fontWeight: 300, lineHeight: 1.7, margin: 0 }}>
                    {entry.text}
                  </p>
                  {entry.type === 'checkin' && entry.learned && (
                    <p style={{ fontSize: '0.82rem', fontWeight: 300, color: 'var(--text-mid)', marginTop: 4 }}>
                      Learned: {entry.learned}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Layout>
  );
}
