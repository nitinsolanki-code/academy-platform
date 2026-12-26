import { useEffect, useRef, useState } from 'react';
import { supabase } from '../services/supabase';

/**
 * SimliRenderer — Simli face-to-face video component.
 *
 * Architecture:
 *   1. Simli provides the face/video (audio MUTED — no playback)
 *   2. ElevenLabs provides the voice + coaching brain (sole audio source)
 *   3. For lip sync: intercept ElevenLabs' WebRTC audio track,
 *      convert to PCM via AudioContext, send to Simli via sendAudioData()
 *      (data channel — triggers lip sync video frames, NOT audio playback)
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
  const audioCtxRef = useRef(null);
  const [status, setStatus] = useState('initializing');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!faceId || !agentId) return;

    let mounted = true;
    let restoreRTCPC = null;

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

        // Step 3: Start Simli (face/video only — audio stays muted)
        console.log('SimliRenderer: calling client.start()');
        await client.start();
        console.log('SimliRenderer: Simli connected, first frame received');

        // Aggressively mute Simli's audio
        if (audioEl) { audioEl.muted = true; audioEl.volume = 0; }

        if (mounted) { setStatus('ready'); onReady?.(); }

        // Step 4: Set up WebRTC interception for lip sync
        // Simli's connection is already established, so any NEW RTCPeerConnection
        // belongs to ElevenLabs. We capture its remote audio track and convert
        // to PCM for Simli's sendAudioData (data channel — no audio playback).
        const OrigRTCPC = window.RTCPeerConnection;
        let lipSyncSetUp = false;

        window.RTCPeerConnection = new Proxy(OrigRTCPC, {
          construct(target, args) {
            const pc = new target(...args);

            pc.addEventListener('track', (event) => {
              if (event.track.kind === 'audio' && !lipSyncSetUp) {
                lipSyncSetUp = true;
                console.log('SimliRenderer: captured ElevenLabs audio track for lip sync');

                try {
                  // Create AudioContext to convert MediaStreamTrack → PCM
                  const stream = new MediaStream([event.track]);
                  const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
                  audioCtxRef.current = audioCtx;
                  const source = audioCtx.createMediaStreamSource(stream);

                  // Use ScriptProcessor to get raw PCM samples
                  const processor = audioCtx.createScriptProcessor(2048, 1, 1);
                  source.connect(processor);
                  // Connect to destination to keep the pipeline alive (output is silent
                  // because we're tapping a copy of the track, not the original output)
                  processor.connect(audioCtx.destination);

                  let frameCount = 0;
                  processor.onaudioprocess = (e) => {
                    if (!mounted) return;
                    const float32 = e.inputBuffer.getChannelData(0);

                    // Check if there's actual audio (not silence)
                    let hasSignal = false;
                    for (let i = 0; i < float32.length; i += 64) {
                      if (Math.abs(float32[i]) > 0.001) { hasSignal = true; break; }
                    }
                    if (!hasSignal) return;

                    // Convert Float32 [-1,1] to Int16 PCM
                    const int16 = new Int16Array(float32.length);
                    for (let i = 0; i < float32.length; i++) {
                      const s = Math.max(-1, Math.min(1, float32[i]));
                      int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
                    }

                    // Send to Simli via data channel (lip sync only, no audio playback)
                    try {
                      const sendFn = client?.connection?.signalingConnection?.sendAudioData
                        || client?.sendAudioData;
                      if (sendFn) {
                        sendFn.call(client?.connection?.signalingConnection || client, new Uint8Array(int16.buffer));
                        if (frameCount === 0) console.log('SimliRenderer: first PCM frame sent to Simli');
                        frameCount++;
                      }
                    } catch (err) {
                      // Ignore errors during teardown
                    }
                  };

                  console.log('SimliRenderer: lip sync PCM pipeline active');
                } catch (e) {
                  console.error('SimliRenderer: lip sync setup error:', e);
                }
              }
            });
            return pc;
          },
        });

        restoreRTCPC = () => { window.RTCPeerConnection = OrigRTCPC; };

        // Step 5: Start ElevenLabs (voice + coaching brain — sole audio source)
        console.log('SimliRenderer: starting ElevenLabs');
        const { Conversation } = await import('@elevenlabs/client');

        const conv = await Conversation.startSession({
          agentId,
          onConnect: (props) => {
            console.log('SimliRenderer: ElevenLabs connected', props?.conversationId || '');
            if (restoreRTCPC) { restoreRTCPC(); restoreRTCPC = null; }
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
      if (restoreRTCPC) { restoreRTCPC(); restoreRTCPC = null; }
      if (audioCtxRef.current) {
        try { audioCtxRef.current.close(); } catch (e) {}
        audioCtxRef.current = null;
      }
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
      {/* Simli audio MUTED — ElevenLabs is the sole audio source */}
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
