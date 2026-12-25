import { useEffect, useRef, useState } from 'react';
import { supabase } from '../services/supabase';

export default function AvatarRenderer({ personaId, onReady, onError, onSpeakingChange }) {
  const videoRef = useRef(null);
  const clientRef = useRef(null);
  const [status, setStatus] = useState('initializing'); // initializing, ready, speaking, listening, error

  useEffect(() => {
    if (!personaId) return;

    let mounted = true;

    const initAvatar = async () => {
      try {
        const { createClient } = await import('@anam-ai/js-sdk');

        // Get session token from our edge function
        const { data, error } = await supabase.functions.invoke('anam-session', {
          body: { persona_id: personaId },
        });

        if (error || !data?.session_token) {
          throw new Error(error?.message || 'Failed to get avatar session token');
        }

        const client = createClient(data.session_token, {
          personaId,
          disableFillerPhrases: true,
          disableIdleTimeout: true,
        });

        clientRef.current = client;

        // Connect video stream
        if (videoRef.current) {
          client.addVideoStream(videoRef.current);
        }

        client.on('connectionEstablished', () => {
          if (mounted) {
            setStatus('ready');
            onReady?.();
          }
        });

        client.on('messageSent', () => {
          if (mounted) {
            setStatus('speaking');
            onSpeakingChange?.(true);
          }
        });

        client.on('messageReceived', () => {
          if (mounted) {
            setStatus('listening');
            onSpeakingChange?.(false);
          }
        });

        client.on('connectionClosed', () => {
          if (mounted) setStatus('disconnected');
        });

        await client.connect();
      } catch (err) {
        console.error('Avatar init error:', err);
        if (mounted) {
          setStatus('error');
          onError?.(err.message || 'Avatar initialization failed');
        }
      }
    };

    initAvatar();

    return () => {
      mounted = false;
      if (clientRef.current) {
        try { clientRef.current.disconnect(); } catch (e) {}
        clientRef.current = null;
      }
    };
  }, [personaId]);

  return (
    <div style={{ position: 'relative', width: '100%', maxWidth: 480, aspectRatio: '4/3', borderRadius: 16, overflow: 'hidden', background: '#1a1c1e', marginBottom: 40 }}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={false}
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
      {status === 'initializing' && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem' }}>
          Connecting to your coach...
        </div>
      )}
      {status === 'error' && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.5)', fontSize: '0.85rem', textAlign: 'center', padding: 24 }}>
          Video unavailable — falling back to voice
        </div>
      )}
      {/* Coach name overlay */}
      {status === 'ready' && (
        <div style={{ position: 'absolute', bottom: 16, left: 16, color: 'rgba(255,255,255,0.8)', fontSize: '0.75rem', fontWeight: 500 }}>
          Face-to-face
        </div>
      )}
    </div>
  );
}
