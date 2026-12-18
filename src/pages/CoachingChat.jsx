import { useState, useEffect, useRef } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

const SESSION_MODES = [
  { id: 'general', label: 'Open conversation', desc: 'Talk about whatever is on your mind' },
  { id: 'reflection', label: 'Reflect on an event', desc: 'Break down a recent situation using the PLAY loop' },
  { id: 'planning', label: 'Plan an experiment', desc: 'Design a real-world behavioral experiment' },
  { id: 'accountability', label: 'Review commitments', desc: 'Check in on what you said you would do' },
  { id: 'weekly', label: 'Weekly review', desc: 'Structured review of the past week' },
];

export default function CoachingChat() {
  const { profile } = useUser();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [sessionMode, setSessionMode] = useState(null);
  const [showModeSelector, setShowModeSelector] = useState(true);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const startSession = (mode) => {
    const newSessionId = crypto.randomUUID();
    setSessionId(newSessionId);
    setSessionMode(mode);
    setShowModeSelector(false);

    const systemMessage = getSystemPrompt(mode);
    const welcomeMessage = getWelcomeMessage(mode);

    setMessages([
      { role: 'assistant', content: welcomeMessage }
    ]);
  };

  const getSystemPrompt = (mode) => {
    const base = `You are Nitin's personal mastery coach. Be warm, direct, grounded, and respectfully challenging.
Prefer questions over preaching. Don't flatter, diagnose, or pressure.
Use the PLAY loop (Pause, Look, Act, Yield) as a framework when helpful.
North star: "Play to win. Accept that some outcomes will not go my way. Give my best effort without attaching my worth to the outcome. Learn, recover, and play the next point."
Vision: "I feel accomplished, successful, and fulfilled."
Identity aspiration: "I am powerful and confident."`;

    const modeInstructions = {
      general: 'Have an open coaching conversation. Ask what is most useful right now.',
      reflection: 'Help reconstruct a recent event: What happened (facts)? What did you tell yourself (interpretation)? What did you feel? What did you do? What else might be true? What is under your control?',
      planning: 'Help design a small, reversible behavioral experiment. Define the action, when it will happen, what a useful learning result would be.',
      accountability: 'Review recent commitments. What was planned? What happened? What was learned? No shame — honest assessment.',
      weekly: 'Conduct a structured weekly review: What worked? What was difficult? What patterns appeared? What is the focus for next week?',
    };

    return `${base}\n\nSession mode: ${mode}. ${modeInstructions[mode]}`;
  };

  const getWelcomeMessage = (mode) => {
    const welcomes = {
      general: `What's on your mind, ${profile?.display_name?.split(' ')[0] || 'Nitin'}?`,
      reflection: `Let's break down a recent experience. What situation would you like to look at? Tell me what happened — just the facts first, before any interpretation.`,
      planning: `Let's design an experiment. What is one area where you'd like to try responding differently? It could be in business, tennis, a relationship, or any situation where you notice a pattern.`,
      accountability: `Let's check in on your commitments. What did you set out to do this week, and how did it go? No judgment — just honest observation.`,
      weekly: `Let's review the week. Start wherever feels right — what stands out from the past seven days?`,
    };
    return welcomes[mode];
  };

  const sendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMessage = { role: 'user', content: input.trim() };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    // Save user message to DB
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('coaching_messages').insert({
      user_id: user.id,
      session_id: sessionId,
      role: 'user',
      content: userMessage.content,
      session_mode: sessionMode,
    });

    // Call AI edge function
    try {
      const systemPrompt = getSystemPrompt(sessionMode);
      const conversationHistory = newMessages.map(m => ({
        role: m.role, content: m.content
      }));

      const response = await supabase.functions.invoke('ai-coach', {
        body: {
          messages: [
            { role: 'system', content: systemPrompt },
            ...conversationHistory
          ],
          userId: user.id,
        }
      });

      const aiResponse = response.data?.response || response.data?.feedback || "I'm here. Could you tell me more about what you're experiencing?";

      setMessages(prev => [...prev, { role: 'assistant', content: aiResponse }]);

      // Save assistant message
      await supabase.from('coaching_messages').insert({
        user_id: user.id,
        session_id: sessionId,
        role: 'assistant',
        content: aiResponse,
        session_mode: sessionMode,
      });
    } catch (err) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: "I wasn't able to connect right now. Try again in a moment, or write your thoughts here — I'll be able to respond shortly."
      }]);
    }

    setLoading(false);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (showModeSelector) {
    return (
      <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Today">
        <h1 className="page-title" style={{ fontWeight: 300 }}>Coach</h1>
        <p className="page-subtitle" style={{ marginBottom: 32 }}>What would be most useful right now?</p>

        {SESSION_MODES.map(mode => (
          <div key={mode.id} className="card" style={{ cursor: 'pointer', borderLeft: '3px solid var(--text)', marginBottom: 12 }}
            onClick={() => startSession(mode.id)}>
            <h3 style={{ fontSize: '1rem', fontWeight: 500, margin: '0 0 4px' }}>{mode.label}</h3>
            <p style={{ fontSize: '0.82rem', fontWeight: 300, color: 'var(--text-mid)', margin: 0 }}>{mode.desc}</p>
          </div>
        ))}
      </Layout>
    );
  }

  return (
    <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Today">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h1 className="page-title" style={{ fontWeight: 300, fontSize: '1.4rem', margin: 0 }}>Coach</h1>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-mid)', letterSpacing: '1px', textTransform: 'uppercase' }}>
            {SESSION_MODES.find(m => m.id === sessionMode)?.label}
          </div>
        </div>
        <button className="btn-secondary" style={{ fontSize: '0.65rem', padding: '6px 12px' }}
          onClick={() => { setShowModeSelector(true); setMessages([]); setSessionId(null); }}>
          New session
        </button>
      </div>

      {/* Messages */}
      <div style={{ minHeight: 300, marginBottom: 24 }}>
        {messages.map((msg, i) => (
          <div key={i} style={{
            marginBottom: 20,
            paddingLeft: msg.role === 'assistant' ? 0 : 32,
            paddingRight: msg.role === 'assistant' ? 32 : 0,
          }}>
            <div style={{
              fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase',
              color: 'var(--text-mid)', marginBottom: 6,
            }}>
              {msg.role === 'assistant' ? 'Coach' : 'You'}
            </div>
            <div style={{
              fontSize: '0.92rem', fontWeight: 300, lineHeight: 1.7,
              whiteSpace: 'pre-wrap',
              background: msg.role === 'user' ? 'rgba(26, 28, 30, 0.03)' : 'transparent',
              padding: msg.role === 'user' ? '12px 16px' : 0,
              borderRadius: msg.role === 'user' ? 8 : 0,
            }}>
              {msg.content}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 0' }}>
            <div className="loading-spinner" style={{ width: 16, height: 16 }} />
            <span style={{ fontSize: '0.82rem', color: 'var(--text-mid)' }}>Thinking...</span>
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
          <button className="btn-primary" onClick={sendMessage} disabled={loading || !input.trim()}
            style={{ alignSelf: 'flex-end', padding: '12px 24px' }}>
            Send
          </button>
        </div>
        <div style={{ fontSize: '0.7rem', color: 'var(--text-mid)', marginTop: 8, textAlign: 'center' }}>
          Shift+Enter for new line · This is reflection, not therapy
        </div>
      </div>
    </Layout>
  );
}
