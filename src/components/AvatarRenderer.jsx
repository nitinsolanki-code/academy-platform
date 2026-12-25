import { useEffect, useRef, useState } from 'react';
import { supabase } from '../services/supabase';

export default function AvatarRenderer({ personaId, coachName, programName, onReady, onError, onSpeakingChange }) {
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const clientRef = useRef(null);
  const [status, setStatus] = useState('initializing');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!personaId) return;

    let mounted = true;

    const initAvatar = async () => {
      try {
        const { createClient } = await import('@anam-ai/js-sdk');

        // Get session token from edge function
        const { data, error } = await supabase.functions.invoke('anam-session', {
          body: { avatarId: personaId },
        });

        if (error || (!data?.session_token && !data?.sessionToken)) {
          const msg = data?.error || error?.message || 'Failed to get avatar session token';
          throw new Error(msg);
        }

        const token = data.session_token || data.sessionToken;
        const client = createClient(token, {
          personaId,
          disableFillerPhrases: true,
          disableIdleTimeout: true,
        });

        clientRef.current = client;

        // Current SDK uses streamToVideoAndAudioElements
        const videoId = 'anam-video-' + personaId.substring(0, 8);
        const audioId = 'anam-audio-' + personaId.substring(0, 8);

        if (videoRef.current) videoRef.current.id = videoId;
        if (audioRef.current) audioRef.current.id = audioId;

        // Listen for connection events
        client.on('connectionEstablished', () => {
          if (mounted) { setStatus('ready'); onReady?.(); }
        });

        client.on('messageSent', () => {
          if (mounted) { setStatus('speaking'); onSpeakingChange?.(true); }
        });

        client.on('messageReceived', () => {
          if (mounted) { setStatus('listening'); onSpeakingChange?.(false); }
        });

        client.on('connectionClosed', () => {
          if (mounted) setStatus('disconnected');
        });

        // Use the current SDK streaming method
        await client.streamToVideoAndAudioElements(videoId, audioId);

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
        try { clientRef.current.stopStreaming?.(); } catch (e) {}
        try { clientRef.current.disconnect?.(); } catch (e) {}
        clientRef.current = null;
      }
    };
  }, [personaId]);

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

      {/* Coach identity overlay */}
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
              {programName || 'Face-to-face'} · {status === 'speaking' ? 'Speaking' : status === 'listening' ? 'Listening' : 'Connected'}
            </div>
          </div>
          <div style={{
            width: 10, height: 10, borderRadius: '50%',
            background: status === 'speaking' ? '#fff' : '#4ade80',
            animation: status === 'speaking' ? 'pulse 1s ease-in-out infinite' : 'none',
          }} />
        </div>
      )}
    </div>
  );
}
