import { useEffect, useRef, useState } from 'react';
import { supabase } from '../services/supabase';

/**
 * AvatarRenderer — Anam face-to-face video component.
 *
 * Two modes:
 *   "integrated" (default when ELEVENLABS_API_KEY is set server-side):
 *       Anam manages the ElevenLabs connection server-side.
 *       User speech → ElevenLabs STT → LLM → TTS → Anam face rendering.
 *       The avatar's lips sync with the agent's TTS output.
 *       No separate ElevenLabs widget needed.
 *
 *   "passthrough" (fallback when no ELEVENLABS_API_KEY):
 *       Anam renders video only; audio is handled by a separate ElevenLabs widget.
 *       Avatar blinks but does not lip-sync.
 */
export default function AvatarRenderer({
  personaId,
  agentId,
  coachName,
  programName,
  onReady,
  onError,
  onSpeakingChange,
  onModeResolved,        // reports "integrated" or "passthrough"
  onTranscriptMessage,   // receives { role, text } from integrated mode
}) {
  const videoRef = useRef(null);
  const clientRef = useRef(null);
  const [status, setStatus] = useState('initializing');
  const [errorMsg, setErrorMsg] = useState('');
  const [mode, setMode] = useState(null); // "integrated" or "passthrough"

  // Accumulate streaming persona chunks by utteranceId
  const utteranceBufferRef = useRef({});

  const videoId = useRef('anam-video-' + Math.random().toString(36).substring(2, 10)).current;

  useEffect(() => {
    if (!personaId) return;

    let mounted = true;

    const initAvatar = async () => {
      try {
        const { createClient } = await import('@anam-ai/js-sdk');

        // Get session token from edge function
        // Pass agentId so the server can try integrated mode
        const { data, error } = await supabase.functions.invoke('anam-session', {
          body: {
            avatarId: personaId,
            agentId: agentId || undefined,
            mode: 'integrated', // request integrated; server falls back to passthrough
          },
        });

        if (error || (!data?.session_token && !data?.sessionToken)) {
          const msg = data?.error || error?.message || 'Failed to get avatar session token';
          throw new Error(msg);
        }

        const token = data.session_token || data.sessionToken;
        const resolvedMode = data.mode || 'passthrough';

        if (mounted) {
          setMode(resolvedMode);
          onModeResolved?.(resolvedMode);
        }

        // In integrated mode, Anam manages audio → don't disable input audio
        // In passthrough mode, ElevenLabs handles audio separately → disable input audio
        const clientOptions = resolvedMode === 'integrated'
          ? {} // Anam handles everything including microphone
          : { disableInputAudio: true };

        const client = createClient(token, clientOptions);
        clientRef.current = client;

        // Set video element ID
        if (videoRef.current) videoRef.current.id = videoId;

        client.addListener('CONNECTION_ESTABLISHED', () => {
          if (mounted) { setStatus('ready'); onReady?.(); }
        });

        // In integrated mode, transcript messages come from Anam as streaming chunks
        // - User messages: single event with role:"user", full content, endOfSpeech:true
        // - Persona messages: many chunks with role:"persona", small content fragments,
        //   grouped by utteranceId, endOfSpeech:true on the last (empty) chunk
        client.addListener('MESSAGE_STREAM_EVENT_RECEIVED', (msg) => {
          if (!mounted) return;

          if (msg?.role === 'persona') {
            setStatus('speaking');
            onSpeakingChange?.(true);
          }

          // Forward transcript for coaching history
          if (resolvedMode === 'integrated' && msg) {
            if (msg.role === 'user' && msg.endOfSpeech) {
              // User messages come complete in one event
              const text = msg.content || '';
              if (text) {
                console.log('ANAM_USER_MSG:', text.substring(0, 100));
                onTranscriptMessage?.({ role: 'user', text });
              }
            } else if (msg.role === 'persona') {
              // Accumulate persona chunks by utteranceId
              const uid = msg.utteranceId || msg.correlationId || 'default';
              if (!utteranceBufferRef.current[uid]) {
                utteranceBufferRef.current[uid] = '';
              }
              if (msg.content) {
                utteranceBufferRef.current[uid] += msg.content;
              }
              if (msg.endOfSpeech) {
                // Complete utterance — emit it
                const fullText = utteranceBufferRef.current[uid] || '';
                delete utteranceBufferRef.current[uid];
                if (fullText.trim()) {
                  console.log('ANAM_COACH_MSG:', fullText.substring(0, 100));
                  onTranscriptMessage?.({ role: 'assistant', text: fullText });
                }
                onSpeakingChange?.(false);
              }
            }
          }
        });

        client.addListener('CONNECTION_CLOSED', () => {
          if (mounted) setStatus('disconnected');
        });

        await client.streamToVideoElement(videoId);

      } catch (err) {
        console.error('Avatar init error:', err);
        if (mounted) {
          setStatus('error');
          setErrorMsg(err.message || 'Avatar initialization failed');
          onError?.(err.message || 'Avatar initialization failed');
        }
      }
    };

    initAvatar();

    return () => {
      mounted = false;
      if (clientRef.current) {
        try { clientRef.current.stopStreaming(); } catch (e) {}
        clientRef.current = null;
      }
    };
  }, [personaId, agentId]);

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

      {(status === 'ready' || status === 'speaking' || status === 'listening') && (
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
              {mode === 'integrated' && ' · Lip sync'}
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
