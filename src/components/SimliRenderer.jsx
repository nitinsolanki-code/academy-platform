import { useEffect, useRef, useState } from 'react';
import { supabase } from '../services/supabase';

/**
 * SimliRenderer — Simli face-to-face video component.
 *
 * Architecture (v2 — no lip sync for now):
 *   1. Simli provides the face/video only (muted audio)
 *   2. ElevenLabs provides the voice + coaching brain
 *   3. No audio piping between them — avoids double voice issue
 *
 * Lip sync requires a tighter integration (e.g. Simli's server-side
 * audio API or ElevenLabs WebSocket API instead of Conversation SDK).
 * For now, the face displays and the voice works — one voice, no echo.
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
          null,
          LogLevel.INFO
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

        // Step 3: Start Simli (face/video only)
        console.log('SimliRenderer: calling client.start()');
        await client.start();
        console.log('SimliRenderer: Simli connected, first frame received');

        // Mute Simli's audio output after connection
        if (audioEl) {
          audioEl.muted = true;
          audioEl.volume = 0;
        }

        if (mounted) { setStatus('ready'); onReady?.(); }

        // Step 4: Start ElevenLabs (voice + coaching brain)
        console.log('SimliRenderer: starting ElevenLabs');
        const { Conversation } = await import('@elevenlabs/client');

        const conv = await Conversation.startSession({
          agentId,
          onConnect: (props) => {
            console.log('SimliRenderer: ElevenLabs connected', props?.conversationId || '');
            if (mounted) onSessionActive?.();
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
      {/* Simli audio muted — voice comes from ElevenLabs only */}
      <audio ref={audioRef} muted style={{ display: 'none' }} />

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
