import { useEffect, useRef, useState } from 'react';
import { supabase } from '../services/supabase';

/**
 * SimliRenderer — Simli face-to-face video component.
 *
 * Client-side architecture:
 *   1. Get Simli session token from edge function
 *   2. Create SimliClient with video+audio elements
 *   3. Start Simli connection (WebRTC to Simli servers)
 *   4. Start ElevenLabs conversation (the coaching brain)
 *   5. Capture ElevenLabs audio output and pipe to Simli for lip sync
 */
export default function SimliRenderer({
  faceId,
  agentId,
  coachName,
  programName,
  onReady,
  onError,
  onSpeakingChange,
  onTranscriptMessage,
  onSessionActive,
}) {
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const simliClientRef = useRef(null);
  const elConversationRef = useRef(null);
  const [status, setStatus] = useState('initializing');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!faceId || !agentId) return;

    let mounted = true;
    let pipeInterval = null;

    const init = async () => {
      try {
        console.log('SimliRenderer: starting init, faceId:', faceId);

        // Step 1: Get Simli session token
        const { data: simliData, error: simliError } = await supabase.functions.invoke('simli-session', {
          body: { faceId, maxSessionLength: 1800 },
        });

        if (simliError || !simliData?.session_token) {
          throw new Error(simliData?.error || simliError?.message || 'Failed to get Simli session token');
        }
        console.log('SimliRenderer: got session token');

        // Step 2: Import SDK and create client
        const { SimliClient, LogLevel } = await import('simli-client');

        const videoEl = videoRef.current;
        const audioEl = audioRef.current;
        if (!videoEl || !audioEl) throw new Error('Video/audio elements not ready');

        const client = new SimliClient(
          simliData.session_token,
          videoEl,
          audioEl,
          null,          // iceServers — use default
          LogLevel.INFO  // less verbose than DEBUG
        );
        simliClientRef.current = client;

        client.on('error', (err) => {
          console.error('Simli error event:', err);
          if (mounted) setErrorMsg(typeof err === 'string' ? err : 'Avatar error');
        });

        client.on('stop', () => {
          console.log('Simli session stopped');
          if (mounted) setStatus('disconnected');
        });

        // Step 3: Start Simli
        console.log('SimliRenderer: calling client.start()');
        await client.start();
        console.log('SimliRenderer: Simli connected, first frame received');
        if (mounted) { setStatus('ready'); onReady?.(); }

        // Step 4: Start ElevenLabs
        console.log('SimliRenderer: starting ElevenLabs');
        const { Conversation } = await import('@elevenlabs/client');

        const conv = await Conversation.startSession({
          agentId,
          onConnect: (props) => {
            console.log('SimliRenderer: ElevenLabs connected', props?.conversationId || '');
            if (mounted) onSessionActive?.();

            // Step 5: After ElevenLabs connects, find its audio element and pipe to Simli
            // ElevenLabs SDK creates an <audio> element internally.
            // We need to find it and pipe to Simli.
            let attempts = 0;
            pipeInterval = setInterval(() => {
              const audios = document.querySelectorAll('audio');
              for (const el of audios) {
                // Skip our own audio element, find ElevenLabs'
                if (el === audioEl) continue;
                if (el.srcObject && !el._simliPiped) {
                  el._simliPiped = true;
                  console.log('SimliRenderer: found ElevenLabs audio, piping to Simli');
                  try {
                    client.listenToAudioElement(el);
                    console.log('SimliRenderer: lip sync active');
                  } catch (e) {
                    console.error('SimliRenderer: listenToAudioElement failed:', e);
                    // Try track-based approach
                    try {
                      const track = el.srcObject.getAudioTracks()[0];
                      if (track) {
                        client.listenToMediastreamTrack(track);
                        console.log('SimliRenderer: lip sync via track');
                      }
                    } catch (e2) {
                      console.error('SimliRenderer: track approach also failed:', e2);
                    }
                  }
                  clearInterval(pipeInterval);
                  return;
                }
              }
              if (++attempts > 20) {
                clearInterval(pipeInterval);
                console.warn('SimliRenderer: could not find ElevenLabs audio element');
              }
            }, 500);
          },
          onDisconnect: () => {
            console.log('SimliRenderer: ElevenLabs disconnected');
          },
          onError: (err) => console.error('SimliRenderer: ElevenLabs error:', err),
          onMessage: (msg) => {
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

      } catch (err) {
        console.error('SimliRenderer init error:', err);
        if (mounted) {
          setStatus('error');
          setErrorMsg(err.message || 'Failed to initialize');
          onError?.(err.message);
        }
      }
    };

    init();

    return () => {
      mounted = false;
      if (pipeInterval) clearInterval(pipeInterval);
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
        muted
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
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
