import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function CoachingChat() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { profile } = useUser();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId] = useState(() => crypto.randomUUID());
  const [drafts, setDrafts] = useState([]);
  const [showReview, setShowReview] = useState(false);
  const [savingDrafts, setSavingDrafts] = useState(false);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const [coachingProfile, setCoachingProfile] = useState(null);

  const sessionType = searchParams.get('type') || 'open';
  const opening = searchParams.get('opening') || '';
  const sessionTitle = searchParams.get('title') || 'Coaching session';
  const duration = searchParams.get('duration') || 'standard';
  const discoveryNum = searchParams.get('discovery');

  useEffect(() => {
    // Load coaching profile for context
    const loadProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      const { data } = await supabase.from('coaching_profiles').select('*').eq('user_id', user.id).maybeSingle();
      setCoachingProfile(data);
    };
    loadProfile();

    // Coach opens with the recommended question
    if (opening) {
      setMessages([{ role: 'assistant', content: opening }]);
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const buildSystemPrompt = () => {
    let prompt = `You are the Personal Mastery coach in Solanki Academy. Be direct, respectful, warm and constructively skeptical. Lead the interaction rather than asking the participant to choose a tool.

Use PLAY flexibly: Pause (notice), Look (facts vs story, alternatives, control), Act (one proportionate next move), Yield to learning (review without identity judgment).

The participant is experienced with self-development (Singer, Ghiyam, Atomic Habits). Skip basic theory. Seek specific real-world examples, counterexamples and objective constraints. Ask one focused question at a time. Keep responses conversational — no long lectures or lists.

When a belief/pattern appears: quote what the participant said, label it as hypothesis, ask if it fits, look for evidence both ways, propose a manageable experiment. Never diagnose, infer childhood causes, or label skepticism as resistance.

Do not promise healing, manifestation, money, or a partner. For legal/financial/medical matters, separate reflection from professional support. If distress arises, pause coaching and encourage appropriate help.`;

    if (sessionType === 'discovery') {
      const discoveryInstructions = {
        '1': `This is Discovery Session 1: Understanding the participant. Ask what transformation would look like in behavior and experience, not just external results. Explore: where capability exceeds current behavior, where they already show up well, what prior practices helped and where application breaks down. End with one observable next action.`,
        '2': `Discovery Session 2: Identity and self-image. Explore the distinction between self-concept, external status and observable behavior. When is confidence natural? When does self-evaluation differ from evidence? Does worth change with status or approval?`,
        '3': `Discovery Session 3: Potential and internal interference. Use a concrete example (like tennis). Separate event from interpretation. What happens to attention after a mistake? Find counterexamples of good recovery. Optional sensory grounding.`,
        '4': `Discovery Session 4: Success and failure. How does the participant evaluate setbacks? Distinguish fact, emotion, responsibility, constraint, lesson, and next action. What would they say to their child in the same situation?`,
        '5': `Discovery Session 5: Personal power and action. What meaningful action is being avoided? Assess real risks vs imagined ones. Create a confidence ladder. One considered, manageable step.`,
        '6': `Discovery Session 6: Transformation strategy. Synthesize findings, obtain consent for hypotheses, agree priorities and first week's practice. Show what you've learned about them and ask what you got wrong.`,
      };
      prompt += `\n\n${discoveryInstructions[discoveryNum] || discoveryInstructions['1']}`;
    }

    if (duration === 'short') {
      prompt += `\n\nThis is a short session (5 minutes). Be concise. One question, one insight, one action. Wrap up naturally after 3-4 exchanges.`;
    }

    if (sessionType === 'weekly_review') {
      prompt += `\n\nConduct a weekly review. Ask: What did you respect yourself for this week? Where did a familiar pattern appear? What did you handle differently? What needs a practical next step? Is this process helping?`;
    }

    if (sessionType === 'follow_up') {
      prompt += `\n\nFollow up on a previous commitment. Ask what happened, what was learned, and whether the experiment should be repeated, revised, or replaced.`;
    }

    prompt += `\n\nAt session close, draft at most three useful records for approval. Return them in a structured format. If none are needed, return none.`;

    if (coachingProfile) {
      const ctx = {
        vision: coachingProfile.vision,
        identity: coachingProfile.identity_statement,
        northStar: coachingProfile.north_star,
        values: coachingProfile.values,
        priorities: coachingProfile.transformation_objectives,
      };
      prompt += `\n\nParticipant context (approved): ${JSON.stringify(ctx)}`;
    }

    return prompt;
  };

  const sendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMessage = { role: 'user', content: input.trim() };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();

    // Save user message
    await supabase.from('coaching_messages').insert({
      user_id: user.id, session_id: sessionId,
      role: 'user', content: userMessage.content,
      session_mode: sessionType,
    });

    try {
      const response = await supabase.functions.invoke('ai-coach', {
        body: {
          messages: [
            { role: 'system', content: buildSystemPrompt() },
            ...newMessages.map(m => ({ role: m.role, content: m.content }))
          ],
          userId: user.id,
          sessionMode: sessionType,
          profile: coachingProfile ? {
            vision: coachingProfile.vision,
            identity: coachingProfile.identity_statement,
            northStar: coachingProfile.north_star,
          } : null,
        }
      });

      const aiResponse = response.data?.response || "I'm here. Tell me more.";
      const aiDrafts = response.data?.drafts || [];

      setMessages(prev => [...prev, { role: 'assistant', content: aiResponse }]);
      if (aiDrafts.length) setDrafts(prev => [...prev, ...aiDrafts]);

      await supabase.from('coaching_messages').insert({
        user_id: user.id, session_id: sessionId,
        role: 'assistant', content: aiResponse,
        session_mode: sessionType,
      });
    } catch {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: "I wasn't able to connect. Try again in a moment."
      }]);
    }

    setLoading(false);
    textareaRef.current?.focus();
  };

  const finishSession = () => {
    // Generate simple drafts from conversation if AI didn't provide structured ones
    if (drafts.length === 0 && messages.length > 3) {
      setDrafts([{
        type: 'insight',
        content: 'Session insight — review and edit before saving.',
        status: 'pending',
      }]);
    }
    setShowReview(true);
  };

  const approveDraft = async (draft, index) => {
    setSavingDrafts(true);
    const { data: { user } } = await supabase.auth.getUser();

    if (draft.type === 'commitment' && draft.fields) {
      await supabase.from('commitments').insert({
        user_id: user.id,
        title: draft.fields.action || draft.content,
        description: draft.fields.desired_learning || '',
        due_date: null,
        status: 'planned',
        life_area: draft.fields.life_area || '',
      });
    } else if (draft.type === 'belief' && draft.fields) {
      await supabase.from('belief_register').insert({
        user_id: user.id,
        limiting_belief: draft.fields.exact_words || draft.content,
        alternative_belief: draft.fields.alternative || '',
        category: 'exploring',
        notes: draft.fields.context || '',
      });
    } else if (draft.type === 'profile_update' && draft.fields) {
      const updates = {};
      Object.entries(draft.fields).forEach(([key, val]) => {
        if (val !== null && val !== undefined) updates[key] = val;
      });
      if (Object.keys(updates).length) {
        if (coachingProfile) {
          await supabase.from('coaching_profiles').update(updates).eq('id', coachingProfile.id);
        } else {
          await supabase.from('coaching_profiles').insert({ user_id: user.id, ...updates });
        }
      }
    }

    // Mark as approved
    const updated = [...drafts];
    updated[index] = { ...draft, status: 'approved' };
    setDrafts(updated);
    setSavingDrafts(false);
  };

  const discardDraft = (index) => {
    const updated = [...drafts];
    updated[index] = { ...updated[index], status: 'discarded' };
    setDrafts(updated);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // End-of-session review screen
  if (showReview) {
    const pendingDrafts = drafts.filter(d => d.status === 'pending');
    const processedDrafts = drafts.filter(d => d.status !== 'pending');

    return (
      <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Today">
        <h1 style={{ fontFamily: 'var(--font-serif)', fontWeight: 300, fontSize: '1.4rem', margin: '0 0 8px' }}>
          Session complete
        </h1>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-mid)', margin: '0 0 24px' }}>
          Review what came out of this conversation. Save what's useful, discard what doesn't fit.
        </p>

        {pendingDrafts.length === 0 && processedDrafts.length === 0 && (
          <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-mid)', fontSize: '0.9rem' }}>
            No records to save from this session. That's fine — not every conversation needs a deliverable.
          </div>
        )}

        {drafts.map((draft, i) => (
          <div key={i} style={{
            padding: '20px 24px', marginBottom: 12, borderRadius: 8,
            border: `1px solid ${draft.status === 'approved' ? 'var(--success)' : draft.status === 'discarded' ? 'var(--border)' : 'var(--text)'}`,
            opacity: draft.status === 'discarded' ? 0.4 : 1,
            background: draft.status === 'approved' ? 'rgba(74, 124, 89, 0.04)' : 'var(--bg)',
          }}>
            <div style={{
              fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
              textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8,
            }}>
              {draft.type === 'commitment' ? 'Your next experiment' :
               draft.type === 'belief' ? 'Possible recurring belief' :
               draft.type === 'profile_update' ? 'Profile update' : 'What I heard'}
            </div>

            <p style={{ fontSize: '0.92rem', fontWeight: 300, lineHeight: 1.6, margin: '0 0 16px' }}>
              {draft.fields?.action || draft.fields?.exact_words || draft.content || ''}
            </p>

            {draft.fields?.desired_learning && (
              <p style={{ fontSize: '0.82rem', color: 'var(--text-mid)', margin: '0 0 12px', fontStyle: 'italic' }}>
                Learning: {draft.fields.desired_learning}
              </p>
            )}

            {draft.fields?.alternative && (
              <p style={{ fontSize: '0.82rem', color: 'var(--text-mid)', margin: '0 0 12px' }}>
                Alternative: {draft.fields.alternative}
              </p>
            )}

            {draft.status === 'pending' && (
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn-primary" style={{ fontSize: '0.7rem', padding: '8px 16px' }}
                  onClick={() => approveDraft(draft, i)} disabled={savingDrafts}>
                  {draft.type === 'commitment' ? 'Accept commitment' :
                   draft.type === 'belief' ? 'Explore this' : 'Save'}
                </button>
                <button className="btn-secondary" style={{ fontSize: '0.7rem', padding: '8px 16px' }}
                  onClick={() => discardDraft(i)}>
                  Discard
                </button>
              </div>
            )}

            {draft.status === 'approved' && (
              <span style={{ fontSize: '0.75rem', color: 'var(--success)' }}>✓ Saved</span>
            )}
            {draft.status === 'discarded' && (
              <span style={{ fontSize: '0.75rem', color: 'var(--text-mid)' }}>Discarded</span>
            )}
          </div>
        ))}

        <button className="btn-primary" style={{ width: '100%', marginTop: 24, padding: '14px' }}
          onClick={() => navigate('/coaching')}>
          Return to Today
        </button>
      </Layout>
    );
  }

  // Main conversation view
  return (
    <Layout userName={profile?.display_name}>
      {/* Header */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid var(--border)',
      }}>
        <div>
          <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)' }}>
            {sessionTitle}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-secondary" style={{ fontSize: '0.65rem', padding: '6px 12px' }}
            onClick={finishSession}>
            Finish session
          </button>
          <button className="btn-secondary" style={{ fontSize: '0.65rem', padding: '6px 12px' }}
            onClick={() => navigate('/coaching')}>
            Pause
          </button>
        </div>
      </div>

      {/* Messages */}
      <div style={{ minHeight: 300, marginBottom: 24 }}>
        {messages.map((msg, i) => (
          <div key={i} style={{ marginBottom: 20 }}>
            {msg.role === 'assistant' ? (
              <div style={{
                fontSize: '0.95rem', fontWeight: 300, lineHeight: 1.8,
                whiteSpace: 'pre-wrap', maxWidth: '85%',
              }}>
                {msg.content}
              </div>
            ) : (
              <div style={{
                fontSize: '0.92rem', fontWeight: 300, lineHeight: 1.7,
                whiteSpace: 'pre-wrap', maxWidth: '85%', marginLeft: 'auto',
                background: 'rgba(26, 28, 30, 0.04)', padding: '12px 16px',
                borderRadius: 12,
              }}>
                {msg.content}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 0' }}>
            <div className="loading-spinner" style={{ width: 16, height: 16 }} />
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div style={{
        position: 'sticky', bottom: 0, background: 'var(--bg)',
        padding: '16px 0', borderTop: '1px solid var(--border)',
      }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <textarea
            ref={textareaRef}
            className="form-textarea"
            rows={2}
            placeholder="What's happening? What are you noticing?"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            style={{ flex: 1, resize: 'none' }}
          />
          <button className="btn-primary" onClick={sendMessage}
            disabled={loading || !input.trim()}
            style={{ alignSelf: 'flex-end', padding: '12px 24px' }}>
            Send
          </button>
        </div>
      </div>
    </Layout>
  );
}
