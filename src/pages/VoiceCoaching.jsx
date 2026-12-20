import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

// Voice coaching page — supports ElevenLabs and OpenAI Realtime
export default function VoiceCoaching() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { profile } = useUser();

  const sessionType = searchParams.get('type') || 'discovery';
  const opening = searchParams.get('opening') || '';
  const sessionTitle = searchParams.get('title') || 'Coaching session';
  const duration = searchParams.get('duration') || 'standard';
  const discoveryNum = searchParams.get('discovery') || '1';
  const provider = searchParams.get('provider') || 'openai'; // 'openai' or 'elevenlabs'

  const [status, setStatus] = useState('idle'); // idle, connecting, connected, error
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState([]);
  const [error, setError] = useState(null);
  const [sessionId] = useState(() => crypto.randomUUID());
  const [coachingProfile, setCoachingProfile] = useState(null);
  const [elapsedTime, setElapsedTime] = useState(0);

  const peerConnectionRef = useRef(null);
  const audioElementRef = useRef(null);
  const timerRef = useRef(null);
  const dataChannelRef = useRef(null);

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
    if (status === 'connected') {
      timerRef.current = setInterval(() => setElapsedTime(t => t + 1), 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [status]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  // ============================================
  // OpenAI Realtime WebRTC Connection
  // ============================================
  const connectOpenAI = useCallback(async () => {
    setStatus('connecting');
    setError(null);

    try {
      // Get ephemeral token from our edge function
      const { data: { session } } = await supabase.auth.getSession();
      const tokenResponse = await supabase.functions.invoke('realtime-token', {
        body: {
          sessionType,
          discoveryNum,
          duration,
          profile: coachingProfile ? {
            vision: coachingProfile.vision,
            identity: coachingProfile.identity_statement,
            northStar: coachingProfile.north_star,
            values: coachingProfile.values,
          } : null,
        },
      });

      if (tokenResponse.error || tokenResponse.data?.error) {
        throw new Error(tokenResponse.data?.error || 'Failed to get session token');
      }

      const { client_secret } = tokenResponse.data;

      // Create WebRTC peer connection
      const pc = new RTCPeerConnection();
      peerConnectionRef.current = pc;

      // Set up audio element for playback
      const audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      audioElementRef.current = audioEl;

      pc.ontrack = (event) => {
        audioEl.srcObject = event.streams[0];
        setIsSpeaking(true);
      };

      // Add local audio track (microphone)
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => pc.addTrack(track, stream));

      // Set up data channel for events
      const dc = pc.createDataChannel('oai-events');
      dataChannelRef.current = dc;

      dc.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'response.audio_transcript.done') {
            setTranscript(prev => [...prev, { role: 'assistant', text: msg.transcript }]);
            setIsSpeaking(false);
          }
          if (msg.type === 'conversation.item.input_audio_transcription.completed') {
            setTranscript(prev => [...prev, { role: 'user', text: msg.transcript }]);
            setIsListening(false);
          }
          if (msg.type === 'input_audio_buffer.speech_started') {
            setIsListening(true);
          }
          if (msg.type === 'input_audio_buffer.speech_stopped') {
            setIsListening(false);
          }
          if (msg.type === 'response.audio.started') {
            setIsSpeaking(true);
          }
          if (msg.type === 'response.audio.done' || msg.type === 'response.done') {
            setIsSpeaking(false);
          }
        } catch {}
      };

      dc.onopen = () => {
        setStatus('connected');
        // Send initial greeting prompt
        if (opening) {
          dc.send(JSON.stringify({
            type: 'response.create',
            response: {
              modalities: ['text', 'audio'],
              instructions: `Start the coaching session by saying this opening question naturally, as if beginning a conversation: "${opening}"`,
            }
          }));
        }
      };

      // Create and set local offer
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      // Send offer to OpenAI Realtime API
      const sdpResponse = await fetch('https://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${client_secret.value}`,
          'Content-Type': 'application/sdp',
        },
        body: offer.sdp,
      });

      if (!sdpResponse.ok) {
        throw new Error('Failed to connect to OpenAI Realtime');
      }

      const answer = { type: 'answer', sdp: await sdpResponse.text() };
      await pc.setRemoteDescription(answer);

    } catch (err) {
      console.error('OpenAI connection error:', err);
      setError(err.message || 'Failed to connect');
      setStatus('error');
    }
  }, [sessionType, discoveryNum, duration, coachingProfile, opening]);

  // ============================================
  // ElevenLabs Connection (via SDK loaded from CDN)
  // ============================================
  const elevenLabsConversationRef = useRef(null);

  const connectElevenLabs = useCallback(async () => {
    setStatus('connecting');
    setError(null);

    try {
      // Request microphone access
      await navigator.mediaDevices.getUserMedia({ audio: true });

      // Build system prompt with coaching context
      let systemPrompt = `You are the Personal Mastery coach in Solanki Academy. Be direct, respectful, warm and constructively skeptical. Lead the interaction. Ask one focused question at a time. Keep responses conversational. Use PLAY flexibly: Pause, Look, Act, Yield.`;

      if (sessionType === 'discovery') {
        const discoveryPrompts = {
          '1': `This is Discovery Session 1: Understanding the participant. Ask what transformation would look like in behavior and experience.`,
          '2': `Discovery Session 2: Identity and self-image.`,
          '3': `Discovery Session 3: Potential and internal interference.`,
          '4': `Discovery Session 4: Success and failure.`,
          '5': `Discovery Session 5: Personal power and action.`,
          '6': `Discovery Session 6: Transformation strategy.`,
        };
        systemPrompt += ' ' + (discoveryPrompts[discoveryNum] || discoveryPrompts['1']);
      }

      if (coachingProfile?.vision) {
        systemPrompt += ` Participant context: vision: ${coachingProfile.vision}, values: ${JSON.stringify(coachingProfile.values || [])}`;
      }

      // Use ElevenLabs Conversational AI via their WebSocket API
      // We'll use the signed URL approach through our edge function
      const { data: { session } } = await supabase.auth.getSession();

      const agentResponse = await supabase.functions.invoke('elevenlabs-agent', {
        body: {
          systemPrompt,
          firstMessage: opening || "Welcome. I'm your Personal Mastery coach. Let's begin today's session. What's on your mind?",
          sessionType,
          discoveryNum,
        },
      });

      if (agentResponse.error || agentResponse.data?.error) {
        throw new Error(agentResponse.data?.error || 'Failed to create ElevenLabs agent');
      }

      const { signed_url, agent_id } = agentResponse.data;

      // Connect via WebSocket
      const ws = new WebSocket(signed_url || `wss://api.elevenlabs.io/v1/convai/conversation?agent_id=${agent_id}`);
      elevenLabsConversationRef.current = ws;

      const audioContext = new AudioContext({ sampleRate: 16000 });
      let mediaStream = null;
      let sourceNode = null;
      let processorNode = null;

      ws.onopen = () => {
        setStatus('connected');
      };

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'audio') {
            // Decode and play audio
            setIsSpeaking(true);
            const audioData = Uint8Array.from(atob(msg.audio.chunk), c => c.charCodeAt(0));
            const audioBuffer = await audioContext.decodeAudioData(audioData.buffer.slice(0));
            const source = audioContext.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(audioContext.destination);
            source.onended = () => setIsSpeaking(false);
            source.start();
          }

          if (msg.type === 'agent_response') {
            setTranscript(prev => [...prev, { role: 'assistant', text: msg.agent_response }]);
          }

          if (msg.type === 'user_transcript') {
            setTranscript(prev => [...prev, { role: 'user', text: msg.user_transcript }]);
          }

          if (msg.type === 'conversation_initiation_metadata') {
            // Start capturing microphone audio
            mediaStream = await navigator.mediaDevices.getUserMedia({ audio: { sampleRate: 16000 } });
            sourceNode = audioContext.createMediaStreamSource(mediaStream);
            processorNode = audioContext.createScriptProcessor(4096, 1, 1);

            processorNode.onaudioprocess = (e) => {
              if (ws.readyState === WebSocket.OPEN) {
                const inputData = e.inputBuffer.getChannelData(0);
                const pcm16 = new Int16Array(inputData.length);
                for (let i = 0; i < inputData.length; i++) {
                  pcm16[i] = Math.max(-32768, Math.min(32767, inputData[i] * 32768));
                }
                const base64 = btoa(String.fromCharCode(...new Uint8Array(pcm16.buffer)));
                ws.send(JSON.stringify({
                  user_audio_chunk: base64,
                }));
              }
            };

            sourceNode.connect(processorNode);
            processorNode.connect(audioContext.destination);
          }
        } catch (err) {
          console.error('ElevenLabs message error:', err);
        }
      };

      ws.onerror = (err) => {
        console.error('ElevenLabs WebSocket error:', err);
        setError('Connection lost');
        setStatus('error');
      };

      ws.onclose = () => {
        if (status === 'connected') {
          setStatus('idle');
        }
        if (mediaStream) mediaStream.getTracks().forEach(t => t.stop());
      };

    } catch (err) {
      console.error('ElevenLabs connection error:', err);
      setError(err.message || 'Failed to connect');
      setStatus('error');
    }
  }, [sessionType, discoveryNum, coachingProfile, opening, status]);

  // ============================================
  // Start session
  // ============================================
  const startSession = useCallback(() => {
    if (provider === 'openai') {
      connectOpenAI();
    } else {
      connectElevenLabs();
    }
  }, [provider, connectOpenAI, connectElevenLabs]);

  // ============================================
  // End session
  // ============================================
  const endSession = useCallback(async () => {
    // Close connections
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    if (elevenLabsConversationRef.current) {
      elevenLabsConversationRef.current.close();
      elevenLabsConversationRef.current = null;
    }
    if (audioElementRef.current) {
      audioElementRef.current.srcObject = null;
    }
    clearInterval(timerRef.current);

    // Save transcript to database
    if (transcript.length > 0) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        for (const entry of transcript) {
          await supabase.from('coaching_messages').insert({
            user_id: user.id,
            session_id: sessionId,
            role: entry.role,
            content: entry.text,
            session_mode: sessionType,
          });
        }
      }
    }

    setStatus('idle');
    navigate('/coaching');
  }, [transcript, sessionId, sessionType, navigate]);

  // ============================================
  // Render
  // ============================================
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

        {status === 'connected' && (
          <div style={{ fontSize: '0.8rem', color: 'var(--text-mid)', marginBottom: 32 }}>
            {formatTime(elapsedTime)} · {provider === 'openai' ? 'OpenAI Realtime' : 'ElevenLabs'}
          </div>
        )}

        {/* Voice visualization */}
        <div style={{
          width: 200, height: 200, borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          marginBottom: 40, transition: 'all 0.3s ease',
          background: status === 'connected'
            ? isSpeaking
              ? 'radial-gradient(circle, rgba(26,28,30,0.15) 0%, rgba(26,28,30,0.05) 70%)'
              : isListening
                ? 'radial-gradient(circle, rgba(74,124,89,0.15) 0%, rgba(74,124,89,0.05) 70%)'
                : 'radial-gradient(circle, rgba(26,28,30,0.08) 0%, rgba(26,28,30,0.02) 70%)'
            : 'radial-gradient(circle, rgba(26,28,30,0.06) 0%, rgba(26,28,30,0.02) 70%)',
          border: `2px solid ${
            isSpeaking ? 'var(--text)' : isListening ? 'var(--success)' : 'var(--border)'
          }`,
          animation: isSpeaking ? 'pulse 1.5s ease-in-out infinite' : isListening ? 'pulse 2s ease-in-out infinite' : 'none',
        }}>
          <div style={{ textAlign: 'center' }}>
            {status === 'idle' && (
              <div style={{ fontSize: '0.9rem', color: 'var(--text-mid)', fontWeight: 300 }}>
                Ready to begin
              </div>
            )}
            {status === 'connecting' && (
              <div style={{ fontSize: '0.9rem', color: 'var(--text-mid)', fontWeight: 300 }}>
                Connecting...
              </div>
            )}
            {status === 'connected' && isSpeaking && (
              <div style={{ fontSize: '0.9rem', color: 'var(--text)', fontWeight: 400 }}>
                Coach speaking
              </div>
            )}
            {status === 'connected' && isListening && (
              <div style={{ fontSize: '0.9rem', color: 'var(--success)', fontWeight: 400 }}>
                Listening...
              </div>
            )}
            {status === 'connected' && !isSpeaking && !isListening && (
              <div style={{ fontSize: '0.9rem', color: 'var(--text-mid)', fontWeight: 300 }}>
                Speak when ready
              </div>
            )}
            {status === 'error' && (
              <div style={{ fontSize: '0.85rem', color: '#c44', fontWeight: 400 }}>
                {error || 'Connection failed'}
              </div>
            )}
          </div>
        </div>

        {/* Controls */}
        <div style={{ display: 'flex', gap: 16 }}>
          {status === 'idle' || status === 'error' ? (
            <button className="btn-primary" onClick={startSession}
              style={{ padding: '14px 40px', fontSize: '0.85rem' }}>
              {status === 'error' ? 'Try again' : 'Start session'}
            </button>
          ) : status === 'connecting' ? (
            <button className="btn-secondary" disabled style={{ padding: '14px 40px', fontSize: '0.85rem' }}>
              Connecting...
            </button>
          ) : (
            <button className="btn-secondary" onClick={endSession}
              style={{ padding: '14px 40px', fontSize: '0.85rem' }}>
              End session
            </button>
          )}

          {status !== 'connected' && (
            <button className="btn-secondary" onClick={() => navigate('/coaching')}
              style={{ padding: '14px 24px', fontSize: '0.85rem' }}>
              Back
            </button>
          )}
        </div>

        {/* Live transcript (collapsible) */}
        {transcript.length > 0 && (
          <details style={{ marginTop: 48, width: '100%', maxWidth: 600 }}>
            <summary style={{
              fontSize: '0.75rem', color: 'var(--text-mid)', cursor: 'pointer',
              textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 600,
            }}>
              Session transcript ({transcript.length} exchanges)
            </summary>
            <div style={{ marginTop: 16 }}>
              {transcript.map((entry, i) => (
                <div key={i} style={{
                  padding: '8px 12px', marginBottom: 8, borderRadius: 8,
                  fontSize: '0.85rem', fontWeight: 300, lineHeight: 1.6,
                  background: entry.role === 'user' ? 'rgba(26,28,30,0.04)' : 'transparent',
                  borderLeft: entry.role === 'assistant' ? '2px solid var(--text)' : 'none',
                }}>
                  <span style={{
                    fontSize: '0.6rem', textTransform: 'uppercase', letterSpacing: '1px',
                    color: 'var(--text-mid)', fontWeight: 600,
                  }}>
                    {entry.role === 'user' ? 'You' : 'Coach'}
                  </span>
                  <div style={{ marginTop: 4 }}>{entry.text}</div>
                </div>
              ))}
            </div>
          </details>
        )}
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
