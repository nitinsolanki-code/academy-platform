import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useConversation } from '@elevenlabs/react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function VoiceCoaching() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { profile } = useUser();

  const sessionType = searchParams.get('type') || 'discovery';
  const opening = searchParams.get('opening') || '';
  const sessionTitle = searchParams.get('title') || 'Coaching session';
  const duration = searchParams.get('duration') || 'standard';
  const discoveryNum = searchParams.get('discovery') || '1';
  const provider = searchParams.get('provider') || 'elevenlabs';

  const [sessionId] = useState(() => crypto.randomUUID());
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [coachingProfile, setCoachingProfile] = useState(null);
  const timerRef = useRef(null);

  // ElevenLabs conversation hook
  const conversation = useConversation({
    onConnect: () => {
      console.log('ElevenLabs connected');
      setIsSessionActive(true);
    },
    onDisconnect: () => {
      console.log('ElevenLabs disconnected');
      setIsSessionActive(false);
    },
    onError: (error) => {
      console.error('ElevenLabs error:', error);
    },
    onMessage: (message) => {
      console.log('ElevenLabs message:', message);
    },
  });

  // Load coaching profile
  useEffect(() => {
    const loadProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase.from('coaching_profiles').select('*').eq('user_id', user.id).maybeSingle();
        setCoachingProfile(data);
      }
    };
    loadProfile();
  }, []);

  // Timer
  useEffect(() => {
    if (isSessionActive) {
      timerRef.current = setInterval(() => setElapsedTime(t => t + 1), 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [isSessionActive]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  // Build coaching system prompt for overrides
  const buildPrompt = () => {
    let prompt = `You are the Personal Mastery coach in Solanki Academy. Be direct, respectful, warm and constructively skeptical. Lead the interaction. Ask one focused question at a time. Keep responses conversational — speak naturally, no lists or markdown. Use PLAY flexibly: Pause (notice), Look (facts vs story), Act (one next move), Yield (review without judgment).`;

    if (sessionType === 'discovery') {
      const prompts = {
        '1': ` This is Discovery Session 1: Understanding the participant. Ask what transformation would look like in behavior and experience, not just external results.`,
        '2': ` Discovery Session 2: Identity and self-image. Explore self-concept vs observable behavior.`,
        '3': ` Discovery Session 3: Potential and internal interference. Separate event from interpretation.`,
        '4': ` Discovery Session 4: Success and failure. How does the participant evaluate setbacks?`,
        '5': ` Discovery Session 5: Personal power and action. What meaningful action is being avoided?`,
        '6': ` Discovery Session 6: Transformation strategy. Synthesize findings and agree priorities.`,
      };
      prompt += prompts[discoveryNum] || prompts['1'];
    }

    if (duration === 'short') {
      prompt += ` This is a short session (5 minutes). Be concise. One question, one insight, one action.`;
    }

    if (coachingProfile?.vision) {
      prompt += ` Participant context: vision: ${coachingProfile.vision}, values: ${JSON.stringify(coachingProfile.values || [])}`;
    }

    return prompt;
  };

  // Start ElevenLabs session
  const startSession = async () => {
    try {
      // Request microphone permission
      await navigator.mediaDevices.getUserMedia({ audio: true });

      // Get signed URL from our edge function
      const agentResponse = await supabase.functions.invoke('elevenlabs-agent', {
        body: {
          systemPrompt: buildPrompt(),
          firstMessage: opening || "Welcome. I'm your Personal Mastery coach. Let's begin today's session. What's on your mind?",
          sessionType,
          discoveryNum,
        },
      });

      if (agentResponse.error || agentResponse.data?.error) {
        console.error('Agent creation failed:', agentResponse.data?.error);
        // Fallback: try with just the agent ID if we have one
        if (agentResponse.data?.agent_id) {
          await conversation.startSession({
            agentId: agentResponse.data.agent_id,
            overrides: {
              agent: {
                prompt: { prompt: buildPrompt() },
                firstMessage: opening || "Welcome. Let's begin today's session.",
              },
            },
          });
          return;
        }
        throw new Error(agentResponse.data?.error || 'Failed to create agent');
      }

      const { agent_id, signed_url } = agentResponse.data;

      if (signed_url) {
        await conversation.startSession({ signedUrl: signed_url });
      } else if (agent_id) {
        await conversation.startSession({
          agentId: agent_id,
          overrides: {
            agent: {
              prompt: { prompt: buildPrompt() },
              firstMessage: opening || "Welcome. Let's begin today's session.",
            },
          },
        });
      }
    } catch (err) {
      console.error('Start session error:', err);
    }
  };

  // End session and save transcript
  const endSession = async () => {
    await conversation.endSession();
    clearInterval(timerRef.current);
    setIsSessionActive(false);
    navigate('/coaching');
  };

  const isSpeaking = conversation.isSpeaking;
  const status = conversation.status; // 'connected', 'disconnected', 'connecting'

  return (
    <Layout userName={profile?.display_name}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minHeight: '60vh', justifyContent: 'center' }}>

        {/* Session header */}
        <div style={{
          fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
          textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8,
        }}>
          {sessionTitle}
        </div>

        {isSessionActive && (
          <div style={{ fontSize: '0.8rem', color: 'var(--text-mid)', marginBottom: 32 }}>
            {formatTime(elapsedTime)} · ElevenLabs
          </div>
        )}

        {/* Voice visualization */}
        <div style={{
          width: 200, height: 200, borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          marginBottom: 40, transition: 'all 0.3s ease',
          background: isSessionActive
            ? isSpeaking
              ? 'radial-gradient(circle, rgba(26,28,30,0.15) 0%, rgba(26,28,30,0.05) 70%)'
              : 'radial-gradient(circle, rgba(74,124,89,0.15) 0%, rgba(74,124,89,0.05) 70%)'
            : 'radial-gradient(circle, rgba(26,28,30,0.06) 0%, rgba(26,28,30,0.02) 70%)',
          border: `2px solid ${isSpeaking ? 'var(--text)' : isSessionActive ? 'var(--success)' : 'var(--border)'}`,
          animation: isSpeaking ? 'pulse 1.5s ease-in-out infinite' : isSessionActive ? 'pulse 2s ease-in-out infinite' : 'none',
        }}>
          <div style={{ textAlign: 'center' }}>
            {!isSessionActive && status !== 'connecting' && (
              <div style={{ fontSize: '0.9rem', color: 'var(--text-mid)', fontWeight: 300 }}>
                Ready to begin
              </div>
            )}
            {status === 'connecting' && (
              <div style={{ fontSize: '0.9rem', color: 'var(--text-mid)', fontWeight: 300 }}>
                Connecting...
              </div>
            )}
            {isSessionActive && isSpeaking && (
              <div style={{ fontSize: '0.9rem', color: 'var(--text)', fontWeight: 400 }}>
                Coach speaking
              </div>
            )}
            {isSessionActive && !isSpeaking && (
              <div style={{ fontSize: '0.9rem', color: 'var(--success)', fontWeight: 400 }}>
                Listening...
              </div>
            )}
          </div>
        </div>

        {/* Controls */}
        <div style={{ display: 'flex', gap: 16 }}>
          {!isSessionActive ? (
            <button className="btn-primary" onClick={startSession}
              style={{ padding: '14px 40px', fontSize: '0.85rem' }}>
              Start session
            </button>
          ) : (
            <button className="btn-secondary" onClick={endSession}
              style={{ padding: '14px 40px', fontSize: '0.85rem' }}>
              End session
            </button>
          )}

          {!isSessionActive && (
            <button className="btn-secondary" onClick={() => navigate('/coaching')}
              style={{ padding: '14px 24px', fontSize: '0.85rem' }}>
              Back
            </button>
          )}
        </div>
      </div>

      {/* Pulse animation */}
      <style>{`
        @keyframes pulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.05); opacity: 0.85; }
        }
      `}</style>
    </Layout>
  );
}
