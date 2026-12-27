import { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import { supabase } from '../services/supabase';

/**
 * SimliRenderer — Simli + ElevenLabs face-to-face coaching.
 *
 * Uses the OFFICIAL integration pattern from simliai/create-simli-app-elevenlabs:
 *   1. Simli provides face video + audio playback (sole audio output)
 *   2. ElevenLabs connected via RAW WebSocket (NOT Conversation SDK)
 *   3. Mic audio → base64 PCM → ElevenLabs WebSocket as user_audio_chunk
 *   4. Agent audio events → decode base64 → simli.sendAudioData()
 *   5. No double voice: ElevenLabs never plays audio itself
 *
 * Parent can call ref.current.cleanup() to end session imperatively.
 */
const SimliRendererInner = forwardRef(function SimliRenderer({
  faceId,
  agentId,
  coachName,
  programName,
  onReady,
  onError,
  onSpeakingChange,
  onTranscriptMessage,
  onSessionActive,
  onConversationId,
}, ref) {
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const simliClientRef = useRef(null);
  const wsRef = useRef(null);
  const micStreamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const processorRef = useRef(null);
  const [status, setStatus] = useState('initializing');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!faceId || !agentId) return;

    let mounted = true;
    let conversationId = null;

    const init = async () => {
      try {
        console.log('SimliRenderer: starting init, faceId:', faceId);

        // ── Step 1: Start Simli ──
        const { data: simliData, error: simliError } = await supabase.functions.invoke('simli-session', {
          body: { faceId, maxSessionLength: 1800, handleSilence: true },
        });

        if (simliError || !simliData?.session_token) {
          throw new Error(simliData?.error || simliError?.message || 'Failed to get Simli session token');
        }
        console.log('SimliRenderer: got Simli session token');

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
          console.error('Simli error:', err);
          if (mounted) setErrorMsg(typeof err === 'string' ? err : 'Avatar error');
        });

        client.on('stop', () => {
          console.log('Simli stopped');
          if (mounted) setStatus('disconnected');
          cleanup();
        });

        console.log('SimliRenderer: calling client.start()');
        await client.start();
        console.log('SimliRenderer: Simli connected');
        if (mounted) { setStatus('ready'); onReady?.(); }

        // ── Step 2: Get ElevenLabs signed URL ──
        const { data: elData, error: elError } = await supabase.functions.invoke('elevenlabs-signed-url', {
          body: { agentId },
        });

        if (elError || !elData?.signed_url) {
          throw new Error(elData?.error || elError?.message || 'Failed to get ElevenLabs signed URL');
        }
        console.log('SimliRenderer: got ElevenLabs signed URL');

        // ── Step 3: Connect ElevenLabs WebSocket ──
        const ws = new WebSocket(elData.signed_url);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('SimliRenderer: ElevenLabs WebSocket connected');

          // Send minimal init — no config overrides
          // The agent's settings (prompt, voice, etc.) are configured on ElevenLabs dashboard
          ws.send(JSON.stringify({
            type: 'conversation_initiation_client_data',
          }));
        };

        ws.onmessage = (event) => {
          if (!mounted) return;
          try {
            const msg = JSON.parse(event.data);

            switch (msg.type) {
              case 'conversation_initiation_metadata': {
                conversationId = msg.conversation_initiation_metadata_event?.conversation_id || '';
                const audioFormat = msg.conversation_initiation_metadata_event?.agent_output_audio_format;
                console.log('SimliRenderer: conversation', conversationId, 'audio format:', audioFormat);

                if (audioFormat && audioFormat !== 'pcm_16000') {
                  console.warn('SimliRenderer: agent outputs', audioFormat, '— Simli needs pcm_16000. Lip sync may not work correctly.');
                }

                if (mounted) {
                  onSessionActive?.();
                  if (conversationId) onConversationId?.(conversationId);
                }

                // Start mic capture after conversation init
                startMicCapture(ws);
                break;
              }

              case 'audio': {
                // Agent audio → decode base64 → send to Simli for lip sync + playback
                if (msg.audio_event?.audio_base_64) {
                  const binaryStr = atob(msg.audio_event.audio_base_64);
                  const bytes = new Uint8Array(binaryStr.length);
                  for (let i = 0; i < binaryStr.length; i++) {
                    bytes[i] = binaryStr.charCodeAt(i);
                  }
                  client.sendAudioData(bytes);

                  // Update speaking status
                  if (mounted && status !== 'speaking') {
                    onSpeakingChange?.(true);
                    setStatus('speaking');
                  }
                }
                break;
              }

              case 'agent_response': {
                const text = msg.agent_response_event?.agent_response;
                if (text && mounted) {
                  onTranscriptMessage?.({ role: 'assistant', text });
                }
                break;
              }

              case 'user_transcript': {
                const text = msg.user_transcription_event?.user_transcript;
                if (text && mounted) {
                  onTranscriptMessage?.({ role: 'user', text });
                  onSpeakingChange?.(false);
                  setStatus('ready');
                }
                break;
              }

              case 'interruption': {
                client.ClearBuffer();
                break;
              }

              case 'ping': {
                if (msg.ping_event?.event_id) {
                  ws.send(JSON.stringify({
                    type: 'pong',
                    event_id: msg.ping_event.event_id,
                  }));
                }
                break;
              }

              default:
                break;
            }
          } catch (e) {
            console.error('SimliRenderer: WS message error:', e);
          }
        };

        ws.onerror = (err) => {
          console.error('SimliRenderer: ElevenLabs WS error:', err);
        };

        ws.onclose = (evt) => {
          console.log('SimliRenderer: ElevenLabs WS closed, code:', evt.code, 'reason:', evt.reason);
          if (mounted && status !== 'error') setStatus('disconnected');
        };

      } catch (err) {
        console.error('SimliRenderer init error:', err);
        if (mounted) {
          setStatus('error');
          setErrorMsg(err.message || 'Failed to initialize');
          onError?.(err.message);
        }
      }
    };

    const startMicCapture = async (ws) => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { sampleRate: 16000, channelCount: 1, echoCancellation: true },
        });
        micStreamRef.current = stream;

        const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);

        const processor = audioCtx.createScriptProcessor(2048, 1, 1);
        processorRef.current = processor;
        source.connect(processor);
        processor.connect(audioCtx.destination);

        processor.onaudioprocess = (e) => {
          if (!mounted || ws.readyState !== WebSocket.OPEN) return;

          const float32 = e.inputBuffer.getChannelData(0);

          // Convert Float32 → Int16 PCM
          const int16 = new Int16Array(float32.length);
          for (let i = 0; i < float32.length; i++) {
            const s = Math.max(-1, Math.min(1, float32[i]));
            int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
          }

          // Base64 encode and send
          const bytes = new Uint8Array(int16.buffer);
          let binary = '';
          for (let i = 0; i < bytes.length; i++) {
            binary += String.fromCharCode(bytes[i]);
          }
          const base64 = btoa(binary);

          ws.send(JSON.stringify({
            user_audio_chunk: base64,
          }));
        };

        console.log('SimliRenderer: mic capture active');
      } catch (err) {
        console.error('SimliRenderer: mic capture error:', err);
      }
    };

    const cleanup = () => {
      mounted = false;

      if (processorRef.current) {
        try { processorRef.current.disconnect(); } catch (e) {}
        processorRef.current = null;
      }
      if (audioCtxRef.current) {
        try { audioCtxRef.current.close(); } catch (e) {}
        audioCtxRef.current = null;
      }
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach(t => t.stop());
        micStreamRef.current = null;
      }
      if (wsRef.current) {
        try { wsRef.current.close(); } catch (e) {}
        wsRef.current = null;
      }
      if (simliClientRef.current) {
        try { simliClientRef.current.stop(); } catch (e) {}
        simliClientRef.current = null;
      }
    };

    init();
    return cleanup;
  }, [faceId, agentId]);

  // Expose cleanup so parent can end session imperatively
  useImperativeHandle(ref, () => ({
    cleanup: () => {
      // Close WebSocket
      if (wsRef.current) {
        try { wsRef.current.close(); } catch (e) {}
        wsRef.current = null;
      }
      // Stop mic
      if (processorRef.current) {
        try { processorRef.current.disconnect(); } catch (e) {}
        processorRef.current = null;
      }
      if (audioCtxRef.current) {
        try { audioCtxRef.current.close(); } catch (e) {}
        audioCtxRef.current = null;
      }
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach(t => t.stop());
        micStreamRef.current = null;
      }
      // Stop Simli
      if (simliClientRef.current) {
        try { simliClientRef.current.stop(); } catch (e) {}
        simliClientRef.current = null;
      }
      setStatus('disconnected');
    },
  }));

  return (
    <div style={{
      position: 'relative', width: '100%', maxWidth: 480,
      aspectRatio: '1/1', borderRadius: 16, overflow: 'hidden',
      background: '#1a1c1e', marginBottom: 24, margin: '0 auto 24px',
    }}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
      />
      {/* Simli is the sole audio output — plays agent voice + does lip sync */}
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
});

export default SimliRendererInner;
