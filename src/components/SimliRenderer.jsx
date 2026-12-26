import { useEffect, useRef, useState } from 'react';
import { supabase } from '../services/supabase';

/**
 * SimliRenderer — Simli face-to-face video component.
 *
 * Architecture: Client-side lip sync.
 *   1. Browser connects to ElevenLabs agent (via signed URL) — handles STT/LLM/TTS
 *   2. Browser connects to Simli (via session token) — handles avatar video
 *   3. ElevenLabs audio element is piped to Simli via listenToAudioElement()
 *   4. Simli lip-syncs the avatar to the ElevenLabs TTS output
 *
 * The coaching brain is the same ElevenLabs agent used in voice-only mode.
 */
export default function SimliRenderer({
  faceId,
  agentId,
  coachName,
  programName,
  opening,
  onReady,
  onError,
  onSpeakingChange,
  onTranscriptMessage,
  onSessionActive,       // notify parent that ElevenLabs connected
}) {
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const simliClientRef = useRef(null);
  const elConversationRef = useRef(null);
  const [status, setStatus] = useState('initializing');
  const [errorMsg, setErrorMsg] = useState('');

  // Accumulate ElevenLabs transcript
  const transcriptRef = useRef([]);

  useEffect(() => {
    if (!faceId || !agentId) return;

    let mounted = true;

    const init = async () => {
      try {
        // Step 1: Get Simli session token
        const { data: simliData, error: simliError } = await supabase.functions.invoke('simli-session', {
          body: { faceId, maxSessionLength: 1800 },
        });

        if (simliError || !simliData?.session_token) {
          throw new Error(simliData?.error || simliError?.message || 'Failed to get Simli session token');
        }

        // Step 2: Import Simli SDK and create client
        const { SimliClient } = await import('simli-client');

        const videoEl = videoRef.current;
        const audioEl = audioRef.current;
        if (!videoEl || !audioEl) throw new Error('Video/audio elements not ready');

        const simliClient = new SimliClient(simliData.session_token, videoEl, audioEl);
        simliClientRef.current = simliClient;

        simliClient.on('error', (err) => {
          console.error('Simli error:', err);
          if (mounted) {
            setErrorMsg(typeof err === 'string' ? err : 'Avatar connection error');
          }
        });

        simliClient.on('stop', () => {
          console.log('Simli session ended');
          if (mounted) setStatus('disconnected');
        });

        // Step 3: Start Simli (connects WebRTC, waits for first frame)
        await simliClient.start();
        console.log('Simli avatar connected');
        if (mounted) { setStatus('ready'); onReady?.(); }

        // Step 4: Connect to ElevenLabs agent
        // ElevenLabs Conversation SDK — same as voice-only mode
        const { Conversation } = await import('@elevenlabs/client');

        const conv = await Conversation.startSession({
          agentId,
          onConnect: (props) => {
            console.log('ElevenLabs CONNECTED via Simli flow', props?.conversationId || '');
            if (mounted) onSessionActive?.();
          },
          onDisconnect: () => {
            console.log('ElevenLabs DISCONNECTED via Simli flow');
          },
          onError: (err) => console.error('ElevenLabs error:', err),
          onMessage: (msg) => {
            // Capture transcript from ElevenLabs (same as voice-only mode)
            if (msg?.source === 'ai' && msg?.message) {
              if (mounted) {
                onSpeakingChange?.(true);
                onTranscriptMessage?.({ role: 'assistant', text: msg.message });
              }
            } else if (msg?.source === 'user' && msg?.message) {
              if (mounted) {
                onTranscriptMessage?.({ role: 'user', text: msg.message });
              }
            }
          },
          onModeChange: (mode) => {
            const m = mode?.mode || mode;
            if (mounted) {
              onSpeakingChange?.(m === 'speaking');
              setStatus(m === 'speaking' ? 'speaking' : 'ready');
            }
          },
        });

        elConversationRef.current = conv;

        // Step 5: Pipe ElevenLabs audio to Simli for lip sync
        // ElevenLabs SDK creates its own audio elements internally.
        // We intercept any new <audio> element that gets a MediaStream srcObject
        // and pipe it to Simli for lip sync.
        const pipeAudioToSimli = () => {
          // Check for any audio elements with a MediaStream
          const allAudios = document.querySelectorAll('audio');
          for (const el of allAudios) {
            if (el.srcObject && el !== audioEl && !el._simliPiped) {
              el._simliPiped = true;
              console.log('Found ElevenLabs audio element, piping to Simli');
              if (simliClient.listenToAudioElement) {
                simliClient.listenToAudioElement(el);
                console.log('Simli now listening to ElevenLabs audio element');
              } else if (simliClient.listenToMediastreamTrack && el.srcObject?.getAudioTracks?.()[0]) {
                simliClient.listenToMediastreamTrack(el.srcObject.getAudioTracks()[0]);
                console.log('Simli now listening to ElevenLabs audio track');
              }
              return true;
            }
          }
          return false;
        };

        // Poll for the ElevenLabs audio element (it's created async by the SDK)
        let pipeAttempts = 0;
        const pipeInterval = setInterval(() => {
          if (pipeAudioToSimli() || ++pipeAttempts > 30) {
            clearInterval(pipeInterval);
            if (pipeAttempts > 30) console.warn('Could not find ElevenLabs audio element for lip sync');
          }
        }, 500);

      } catch (err) {
        console.error('SimliRenderer init error:', err);
        if (mounted) {
          setStatus('error');
          setErrorMsg(err.message || 'Failed to initialize avatar');
          onError?.(err.message || 'Failed to initialize avatar');
        }
      }
    };

    init();

    return () => {
      mounted = false;
      if (elConversationRef.current) {
        try { elConversationRef.current.endSession(); } catch (e) {}
        elConversationRef.current = null;
      }
      if (simliClientRef.current) {
        try { simliClientRef.current.stop(); } catch (e) {}
        simliClientRef.current = null;
      }
    };
  }, [faceId, agentId]);

  return (
    <div style={{
      position: 'relative', width: '100%', maxWidth: 640,
      aspectRatio: '16/9', borderRadius: 16, overflow: 'hidden',
      background: '#1a1c1e', marginBottom: 24,
    }}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
      {/* Hidden audio element for ElevenLabs TTS output — Simli taps into this */}
      <audio ref={audioRef} autoPlay style={{ display: 'none' }} />

      {status === 'initializing' && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 12,
        }}>
          <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem' }}>
            Connecting to your coach...
          </div>
        </div>
      )}

      {status === 'error' && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24,
        }}>
          <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem', textAlign: 'center' }}>
            Video unavailable — voice coaching active
          </div>
          {errorMsg && (
            <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.7rem', textAlign: 'center', maxWidth: 400 }}>
              {errorMsg}
            </div>
          )}
        </div>
      )}

      {(status === 'ready' || status === 'speaking') && (
        <div style={{
          position: 'absolute', bottom: 0, left: 0, right: 0,
          background: 'linear-gradient(transparent, rgba(0,0,0,0.6))',
          padding: '24px 20px 16px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end',
        }}>
          <div>
            <div style={{ color: 'white', fontSize: '0.9rem', fontWeight: 500 }}>
              {coachName || 'Coach'}
            </div>
            <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.7rem' }}>
              {programName || 'Face-to-face'} · {status === 'speaking' ? 'Speaking' : 'Connected'}
              {' · Simli'}
            </div>
          </div>
          <div style={{
            width: 10, height: 10, borderRadius: '50%',
            background: status === 'speaking' ? '#fff' : '#4ade80',
          }} />
        </div>
      )}
    </div>
  );
}
