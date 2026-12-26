import { useEffect, useRef, useState } from 'react';
import { supabase } from '../services/supabase';

/**
 * SimliRenderer — Simli face-to-face video component.
 *
 * Client-side architecture:
 *   1. Get Simli session token from edge function
 *   2. Create SimliClient with video+audio elements
 *   3. Start Simli connection (WebRTC to Simli servers)
 *   4. Intercept WebRTC to capture ElevenLabs' remote audio track
 *   5. Start ElevenLabs conversation (the coaching brain)
 *   6. When ElevenLabs' audio track arrives, pipe it to Simli for lip sync
 *
 * ElevenLabs uses LiveKit (WebRTC) internally — there is no onAudio callback
 * or DOM <audio> element. The only way to get the audio is to intercept the
 * RTCPeerConnection and capture the remote audio MediaStreamTrack, then pass
 * it to Simli's listenToMediastreamTrack().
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

        // Step 4: Intercept WebRTC BEFORE starting ElevenLabs
        // ElevenLabs uses LiveKit which creates RTCPeerConnection internally.
        // Simli's connection is already established, so any NEW RTCPeerConnection
        // created after this point belongs to ElevenLabs.
        // We capture its remote audio track and pipe to Simli.
        const OrigRTCPC = window.RTCPeerConnection;
        let lipSyncConnected = false;

        window.RTCPeerConnection = new Proxy(OrigRTCPC, {
          construct(target, args) {
            const pc = new target(...args);
            console.log('SimliRenderer: new RTCPeerConnection created (ElevenLabs)');

            pc.addEventListener('track', (event) => {
              console.log('SimliRenderer: WebRTC track event, kind:', event.track.kind);
              if (event.track.kind === 'audio' && !lipSyncConnected) {
                lipSyncConnected = true;
                console.log('SimliRenderer: captured ElevenLabs audio track');
                try {
                  // Clone the track for Simli, then mute the original
                  // so ElevenLabs doesn't play audio (Simli handles both lip sync + audio)
                  const clonedTrack = event.track.clone();
                  event.track.enabled = false; // silence ElevenLabs' own output
                  console.log('SimliRenderer: muted ElevenLabs audio, piping clone to Simli');

                  if (typeof client.listenToMediastreamTrack === 'function') {
                    client.listenToMediastreamTrack(clonedTrack);
                    console.log('SimliRenderer: lip sync active via listenToMediastreamTrack');
                  } else {
                    // Fallback: create AudioContext to extract PCM and sendAudioData
                    console.log('SimliRenderer: listenToMediastreamTrack not available, trying AudioContext');
                    const stream = new MediaStream([event.track]);
                    const audioCtx = new AudioContext({ sampleRate: 16000 });
                    const source = audioCtx.createMediaStreamSource(stream);
                    const processor = audioCtx.createScriptProcessor(4096, 1, 1);
                    source.connect(processor);
                    processor.connect(audioCtx.destination);
                    processor.onaudioprocess = (e) => {
                      const float32 = e.inputBuffer.getChannelData(0);
                      // Convert Float32 to Int16 PCM
                      const int16 = new Int16Array(float32.length);
                      for (let i = 0; i < float32.length; i++) {
                        const s = Math.max(-1, Math.min(1, float32[i]));
                        int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
                      }
                      try {
                        if (client?.connection?.signalingConnection?.sendAudioData) {
                          client.connection.signalingConnection.sendAudioData(new Uint8Array(int16.buffer));
                        }
                      } catch (err) {
                        // ignore during teardown
                      }
                    };
                    console.log('SimliRenderer: lip sync active via AudioContext PCM pipe');
                  }
                } catch (e) {
                  console.error('SimliRenderer: lip sync pipe error:', e);
                }
              }
            });
            return pc;
          },
        });

        restoreRTCPC = () => { window.RTCPeerConnection = OrigRTCPC; };

        // Step 5: Start ElevenLabs
        console.log('SimliRenderer: starting ElevenLabs');
        const { Conversation } = await import('@elevenlabs/client');

        const conv = await Conversation.startSession({
          agentId,
          onConnect: (props) => {
            console.log('SimliRenderer: ElevenLabs connected', props?.conversationId || '');
            // Restore RTCPeerConnection after ElevenLabs connects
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
      {/* Simli handles audio playback (ElevenLabs audio is muted at track level) */}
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
