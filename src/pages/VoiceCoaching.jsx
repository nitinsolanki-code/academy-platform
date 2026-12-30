import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Conversation } from '@elevenlabs/client';
import Layout from '../components/Layout';
import AvatarRenderer from '../components/AvatarRenderer';
import SimliRenderer from '../components/SimliRenderer';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

export default function VoiceCoaching() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { profile } = useUser();

  const sessionType = searchParams.get('type') || 'discovery';
  const opening = searchParams.get('opening') || '';
  const sessionTitle = searchParams.get('title') || 'Coaching session';
  const duration = searchParams.get('duration') || 'standard';
  const discoveryNum = searchParams.get('discovery') || '1';
  const provider = searchParams.get('provider') || 'elevenlabs';
  const programSlug = searchParams.get('program') || 'personal-mastery';

  const [sessionId] = useState(() => crypto.randomUUID());
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isSessionActive, setIsSessionActive] = useState(false);
    const [coachingProfile, setCoachingProfile] = useState(null);
  const [pastContext, setPastContext] = useState('');
  const [showSummary, setShowSummary] = useState(false);
  const [summary, setSummary] = useState('');
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [copied, setCopied] = useState(false);
  const [quality, setQuality] = useState({ helpful: null, challenged: null, commitment: '', insight: '' });
  const [sessionReport, setSessionReport] = useState(null);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [qualitySaved, setQualitySaved] = useState(false);
  const [coachConfig, setCoachConfig] = useState(null);
  const [activeCoach, setActiveCoach] = useState(null);
  const [sessionMode, setSessionMode] = useState('voice'); // 'voice', 'face-to-face'
  const [avatarIntegrated, setAvatarIntegrated] = useState(false); // true when Anam manages ElevenLabs
  const [commitments, setCommitments] = useState([]);
  const [operatingModel, setOperatingModel] = useState([]);
  const timerRef = useRef(null);

  // Voice-to-type for review fields using Web Speech API
  const startDictation = (field) => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert('Speech recognition not supported in this browser.');
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    recognition.onresult = (event) => {
      const text = event.results[0][0].transcript;
      setQuality(q => ({ ...q, [field]: (q[field] ? q[field] + ' ' : '') + text }));
    };
    recognition.onerror = (event) => console.error('Speech recognition error:', event.error);
    recognition.start();
  };

  // Transcript collection
  const transcriptRef = useRef([]);
  const connectingRef = useRef(false);
  const conversationIdRef = useRef(null);

  // ElevenLabs conversation - direct client, no React hook
  const elConvRef = useRef(null);
  const elStatusRef = useRef('disconnected');
  const [elStatus, setElStatus] = useState('disconnected');
  const [interimText, setInterimText] = useState('');

  const onElMessage = (message) => {
      console.log('ElevenLabs message:', JSON.stringify(message)?.substring(0, 200));
      if (message?.conversation_id) conversationIdRef.current = message.conversation_id;

      if (message?.type === 'user_transcript' && message?.user_transcription_event?.user_transcript) {
        transcriptRef.current.push({
          role: 'user',
          content: message.user_transcription_event.user_transcript,
          timestamp: Date.now(),
        });
      }
      else if (message?.type === 'agent_response' && message?.agent_response_event?.agent_response) {
        transcriptRef.current.push({
          role: 'assistant',
          content: message.agent_response_event.agent_response,
          timestamp: Date.now(),
        });
      }
      // Format 3: source/message format (some SDK versions)
      else if (message?.source && message?.message) {
        transcriptRef.current.push({
          role: message.source === 'ai' || message.source === 'agent' ? 'assistant' : 'user',
          content: message.message,
          timestamp: Date.now(),
        });
      }
      // Format 4: role/content format (fallback)
      else if (message?.role && message?.content) {
        transcriptRef.current.push({
          role: message.role === 'agent' ? 'assistant' : 'user',
          content: message.content,
          timestamp: Date.now(),
        });
      }
  };

  // Load coaching profile + past sessions
  useEffect(() => {
    const loadContext = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Load profile
      const { data: profileData } = await supabase
        .from('coaching_profiles').select('*')
        .eq('user_id', user.id).maybeSingle();
      setCoachingProfile(profileData);

      // Load coaching config (legacy)
      const { data: configData } = await supabase
        .from('coaching_config').select('*')
        .eq('user_id', user.id).maybeSingle();
      if (configData) setCoachConfig(configData);

      // Load active coach from coaching_programs
      const { data: coachData } = await supabase
        .from('coaching_programs')
        .select('coach_name, coach_personality, coach_style, coach_intensity, coach_model, name, avatar_id, avatar_provider')
        .eq('user_id', user.id).eq('status', 'active')
        .limit(1).maybeSingle();
      if (coachData) setActiveCoach(coachData);

      // Load active commitments
      const { data: commitData } = await supabase
        .from('commitments').select('title, life_area, status')
        .eq('user_id', user.id).in('status', ['planned', 'in_progress'])
        .limit(5);
      if (commitData) setCommitments(commitData);

      // Load ONLY approved operating model insights for coaching context
      // Unapproved/rejected insights must NOT reach the coaching prompt
      try {
        const { data: omData, error: omErr } = await supabase
          .from('coaching_operating_model')
          .select('*')
          .eq('user_id', user.id)
          .eq('approved', true);
        if (omData && !omErr) setOperatingModel(omData);
      } catch (e) {
        console.log('Operating model load skipped:', e.message);
      }

      // Load curriculum from explicit progress tracking (not session count)
      const { data: progressData } = await supabase
        .from('coaching_progress')
        .select('current_week, discovery_completed, discovery_sessions_done')
        .eq('user_id', user.id)
        .eq('program_slug', programSlug)
        .maybeSingle();

      const currentWeek = progressData?.current_week || 0;
      if (currentWeek > 0) {
        const { data: moduleData } = await supabase
          .from('coaching_modules')
          .select('week_number, title, coaching_playbook')
          .eq('user_id', user.id)
          .eq('program_slug', programSlug)
          .eq('week_number', currentWeek)
          .maybeSingle();
        if (moduleData?.coaching_playbook) {
          setPastContext(prev => prev + '\n\nCURRENT CURRICULUM MODULE (Week ' + moduleData.week_number + ': ' + moduleData.title + '):\n' + moduleData.coaching_playbook);
        }
      }

      // Load last 3 sessions for context
      const { data: recentMessages } = await supabase
        .from('coaching_messages')
        .select('role, content, session_id, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30);

      if (recentMessages?.length) {
        // Group by session, take last 3 sessions
        const sessions = {};
        for (const msg of recentMessages) {
          if (!sessions[msg.session_id]) sessions[msg.session_id] = [];
          sessions[msg.session_id].push(msg);
        }
        const sessionKeys = Object.keys(sessions).slice(0, 3);
        let context = 'RECENT SESSION HISTORY (for continuity):\n';
        for (const key of sessionKeys) {
          const msgs = sessions[key].reverse();
          const date = new Date(msgs[0].created_at).toLocaleDateString();
          context += `\n--- Session ${date} ---\n`;
          for (const m of msgs.slice(0, 6)) {
            context += `${m.role === 'user' ? 'Participant' : 'Coach'}: ${m.content.substring(0, 200)}\n`;
          }
        }
        setPastContext(context);
      }
    };
    loadContext();
  }, []);

  // Timer
  useEffect(() => {
    if (isSessionActive) {
      timerRef.current = setInterval(() => setElapsedTime(t => t + 1), 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [isSessionActive]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  // Build coaching system prompt
  const buildPrompt = () => {
    let prompt = `You are the Personal Mastery coach in Solanki Academy. Be direct, respectful, warm and constructively skeptical. Lead the interaction. Ask one focused question at a time. Keep responses conversational — speak naturally, no lists or markdown. Use PLAY flexibly: Pause (notice), Look (facts vs story), Act (one next move), Yield (review without judgment).

When a belief/pattern appears: quote what the participant said, label it as hypothesis, ask if it fits, look for evidence both ways, propose a manageable experiment. Never diagnose, infer childhood causes, or label skepticism as resistance.

Do not promise healing, manifestation, money, or a partner. For legal/financial/medical matters, separate reflection from professional support.

You are speaking out loud in a voice conversation. Keep responses concise and natural — like a real coaching session. Speak in complete but short sentences.`;

    if (sessionType === 'discovery') {
      const prompts = {
        '1': `\n\nThis is Discovery Session 1: Understanding the participant. Ask what transformation would look like in behavior and experience, not just external results.`,
        '2': `\n\nDiscovery Session 2: Identity and self-image. Explore self-concept vs observable behavior.`,
        '3': `\n\nDiscovery Session 3: Potential and internal interference. Separate event from interpretation.`,
        '4': `\n\nDiscovery Session 4: Success and failure. How does the participant evaluate setbacks?`,
        '5': `\n\nDiscovery Session 5: Personal power and action. What meaningful action is being avoided?`,
        '6': `\n\nDiscovery Session 6: Transformation strategy. Synthesize findings and agree priorities.`,
      };
      prompt += prompts[discoveryNum] || prompts['1'];
    }

    if (duration === 'short') {
      prompt += `\n\nThis is a short session (5 minutes). Be concise. One question, one insight, one action. Wrap up naturally after 3-4 exchanges.`;
    }

    // Inject coaching profile
    if (coachingProfile) {
      prompt += `\n\nPARTICIPANT PROFILE:`;
      if (coachingProfile.vision) prompt += `\nVision: ${coachingProfile.vision}`;
      if (coachingProfile.identity_statement) prompt += `\nIdentity: ${coachingProfile.identity_statement}`;
      if (coachingProfile.north_star) prompt += `\nNorth Star: ${coachingProfile.north_star}`;
      if (coachingProfile.values?.length) prompt += `\nValues: ${coachingProfile.values.join(', ')}`;
    }

    // Inject past session context
    if (pastContext) {
      prompt += `\n\n${pastContext}`;
    }

    return prompt;
  };

  // Get the full coaching prompt from the shared engine (server-side)
  // This ensures voice sessions get the same intelligence as text sessions:
  // approved memory, classification guide, knowledge library, commitments, journal
  const serverDiagnosticsRef = useRef(null);
  const getServerPrompt = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      // Load approved operating model and commitments to pass to the engine
      const [omResp, commitResp] = await Promise.all([
        supabase.from('coaching_operating_model').select('dimension,content,classification,supporting_context,program_slug')
          .eq('user_id', user.id).eq('approved', true).neq('classification', 'rejected_hypothesis').limit(50),
        supabase.from('commitments').select('title,description,life_area,due_date,status')
          .eq('user_id', user.id).in('status', ['planned', 'in_progress']).limit(5),
      ]);
      const { data, error } = await supabase.functions.invoke('ai-coach', {
        body: {
          messages: [{ role: 'user', content: '__BUILD_PROMPT_ONLY__' }],
          programSlug,
          sessionType,
          discoveryNum,
          duration,
          interactionMode: 'voice',
          operatingModel: omResp.data || [],
          commitments: commitResp.data || [],
          profile: coachingProfile,
          pastContext,
        },
      });
      if (!error && data?.prompt) {
        console.log('Server prompt loaded:', data.prompt.length, 'chars');
        if (data.diagnostics) {
          serverDiagnosticsRef.current = data.diagnostics;
          console.log('Server diagnostics:', JSON.stringify(data.diagnostics));
        }
        return data.prompt;
      }
      console.warn('Server prompt failed, using client fallback:', error?.message || 'no prompt returned');
    } catch (err) {
      console.warn('Server prompt error, using client fallback:', err.message);
    }
    // Fallback to the client-built prompt (profile + past context only)
    return buildPrompt() + '\n\nYou are in a voice conversation. Keep responses concise and natural.';
  };

  const peerConnectionRef = useRef(null);
  const audioElementRef = useRef(null);
  const dataChannelRef = useRef(null);
  const [openaiSpeaking, setOpenaiSpeaking] = useState(false);

  // Start session — route by provider
  const startSession = async () => {
    // Face-to-face mode: avatar renderer (Anam or Simli) manages the ElevenLabs connection
    // Don't start the separate ElevenLabs widget — the renderer handles everything
    if (sessionMode === 'face-to-face' && activeCoach?.avatar_id) {
      // Get full coaching prompt from the shared engine (server-side)
      // This ensures face-to-face sessions get the same intelligence as text
      const sessionPrompt = await getServerPrompt();
      const sessionFirstMessage = opening || "Welcome. I'm your Personal Mastery coach. Let's begin today's session. What's on your mind?";

      // NOTE: Face-to-face uses AvatarRenderer which connects to ElevenLabs directly.
      // If the agent is in Custom LLM mode, ai-coach-stream handles the prompt.
      // The PATCH is no longer needed — per-session overrides or Custom LLM handle personalization.
      console.log('Face-to-face: server prompt loaded,', sessionPrompt.length, 'chars (Custom LLM handles delivery)');

      try {
        await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (err) {
        console.error('Microphone access denied:', err);
        return;
      }

      // AvatarRenderer handles the full Anam+ElevenLabs connection
      // Don't create a session record here — saveTranscript() creates it on end
      setIsSessionActive(true);
      setElapsedTime(0);
      timerRef.current = setInterval(() => setElapsedTime(t => t + 1), 1000);
      return;
    }

    if (provider === 'openai') {
      await startOpenAI();
    } else if (provider === 'hybrid') {
      await startHybrid();
    } else if (provider === 'academy') {
      await startAcademyVoice();
    } else {
      await startElevenLabs();
    }
  };

  // === OpenAI Realtime WebRTC ===
  const startOpenAI = async () => {
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });

      const tokenResponse = await supabase.functions.invoke('realtime-token', {
        body: {
          sessionType,
          discoveryNum,
          duration,
          programSlug,
          intensity: coachConfig?.coaching_intensity || 'challenging',
          coachingStyle: coachConfig?.coaching_style || 'adaptive',
          pastContext: pastContext || null,
          commitments: commitments || [],
          operatingModel: operatingModel || [],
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
      const pc = new RTCPeerConnection();
      peerConnectionRef.current = pc;

      const audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      audioElementRef.current = audioEl;

      pc.ontrack = (event) => {
        audioEl.srcObject = event.streams[0];
      };

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => pc.addTrack(track, stream));

      const dc = pc.createDataChannel('oai-events');
      dataChannelRef.current = dc;

      dc.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);

          // Log events that contain transcript or text content
          if (msg.type?.includes('transcript') || msg.type?.includes('text') ||
              msg.type?.includes('speech') || msg.type?.includes('audio') ||
              msg.type?.includes('response.done') || msg.type?.includes('conversation.item')) {
            console.log('OpenAI event:', msg.type, msg.transcript?.substring?.(0, 80) || msg.text?.substring?.(0, 80) || '');
          }

          // Track speaking state
          if (msg.type === 'response.audio.started') setOpenaiSpeaking(true);
          if (msg.type === 'response.done') setOpenaiSpeaking(false);
          if (msg.type === 'input_audio_buffer.speech_started') setOpenaiSpeaking(false);

          // Capture user transcripts
          if (msg.type === 'conversation.item.input_audio_transcription.completed' ||
              msg.type === 'conversation.item.input_audio_transcription.done' ||
              msg.type === 'input_audio_transcription.completed') {
            transcriptRef.current.push({
              role: 'user',
              content: msg.transcript || '',
              timestamp: Date.now(),
            });
          }
          // Capture user speech from conversation.item.done with transcript
          if (msg.type === 'conversation.item.done' && msg.item?.role === 'user') {
            const audioPart = msg.item?.content?.find(c => c.transcript);
            if (audioPart?.transcript) {
              transcriptRef.current.push({
                role: 'user',
                content: audioPart.transcript,
                timestamp: Date.now(),
              });
            }
          }
          // Capture coach transcripts (correct event name from logs)
          if (msg.type === 'response.output_audio_transcript.done' || msg.type === 'response.audio_transcript.done') {
            transcriptRef.current.push({
              role: 'assistant',
              content: msg.transcript || '',
              timestamp: Date.now(),
            });
          }
        } catch {}
      };

      dc.onopen = () => {
        setIsSessionActive(true);

        // Enable input audio transcription
        dc.send(JSON.stringify({
          type: 'session.update',
          session: {
            input_audio_transcription: {
              model: 'whisper-1',
            },
          },
        }));

        if (opening) {
          dc.send(JSON.stringify({
            type: 'response.create',
            response: {
              modalities: ['text', 'audio'],
              instructions: `Start by saying this naturally: "${opening}"`,
            }
          }));
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const sdpResponse = await fetch('https://api.openai.com/v1/realtime/calls', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${client_secret.value}`,
          'Content-Type': 'application/sdp',
        },
        body: offer.sdp,
      });

      if (!sdpResponse.ok) throw new Error('Failed to connect to OpenAI Realtime');

      const answer = { type: 'answer', sdp: await sdpResponse.text() };
      await pc.setRemoteDescription(answer);

    } catch (err) {
      console.error('OpenAI connection error:', err);
      setIsSessionActive(false);
    }
  };

  // === ElevenLabs ===
  const startElevenLabs = async () => {
    if (connectingRef.current) {
      console.log('ElevenLabs: connection in progress, skipping duplicate call');
      return;
    }
    connectingRef.current = true;
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });

      // Use the published persistent agent with per-session overrides
      // No PATCH needed — overrides are scoped to this conversation only
      const PERSISTENT_AGENT_ID = 'agent_3101majy0az7evc8dw6h2vcr497d';
      const sessionPrompt = await getServerPrompt();
      const sessionFirstMessage = opening || "Welcome. I'm your Personal Mastery coach. Let's begin today's session. What's on your mind?";

      console.log('ElevenLabs: using per-session override, prompt length:', sessionPrompt.length);

      const conv = await Conversation.startSession({
        agentId: PERSISTENT_AGENT_ID,
        overrides: {
          agent: {
            prompt: { prompt: sessionPrompt },
            firstMessage: sessionFirstMessage,
          },
          ...(coachConfig?.voice_id ? { tts: { voiceId: coachConfig.voice_id } } : {}),
        },
        onConnect: (props) => {
          console.log('ElevenLabs CONNECTED', props?.conversationId || '');
          if (props?.conversationId) conversationIdRef.current = props.conversationId;
          setTimeout(() => setIsSessionActive(true), 500);
          connectingRef.current = false;
        },
        onDisconnect: () => {
          console.log('ElevenLabs DISCONNECTED');
          connectingRef.current = false;
          // If endSession hasn't been called yet, trigger it now
          // This handles unexpected disconnects (network drop, agent timeout)
          if (!endingRef.current && transcriptRef.current.length > 0) {
            console.warn('ElevenLabs disconnected unexpectedly — triggering endSession');
            endSession();
          } else {
            setIsSessionActive(false);
          }
        },
        onError: (err) => console.error('ElevenLabs error:', err),
        onMessage: onElMessage,
        onModeChange: (mode) => {
          elStatusRef.current = mode?.mode || mode;
          setElStatus(mode?.mode || mode);
        },
      });
      elConvRef.current = conv;
    } catch (err) {
      console.error('ElevenLabs start error:', err);
      connectingRef.current = false;
    }
  };


  // === Academy Voice (Web Speech API + ai-coach + Browser TTS) ===
  const recognitionRef = useRef(null);
  const synthRef = useRef(window.speechSynthesis);
  const academyProcessingRef = useRef(false);

  const startAcademyVoice = async () => {
    if (connectingRef.current) return;
    connectingRef.current = true;
    try {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) throw new Error('Speech recognition not supported in this browser');

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = 'en-US';
      recognitionRef.current = recognition;

      // Speak the first message
      const firstMsg = opening || "Welcome. I'm your Personal Mastery coach. Let's begin today's session. What's on your mind?";
      transcriptRef.current.push({ role: 'assistant', content: firstMsg, timestamp: Date.now() });
      speakText(firstMsg);

      recognition.onresult = async (event) => {
        const last = event.results[event.results.length - 1];
        if (!last.isFinal) return;
        const userText = last[0].transcript.trim();
        if (!userText) return;

        console.log('Academy Voice heard:', userText.substring(0, 80));
        transcriptRef.current.push({ role: 'user', content: userText, timestamp: Date.now() });

        // Pause recognition while processing
        if (academyProcessingRef.current) return;
        academyProcessingRef.current = true;
        recognition.stop();

        try {
          // Send to ai-coach (GPT-5.5 K_OM engine)
          const messages = transcriptRef.current.map(t => ({ role: t.role, content: t.content || t.text || '' }));
          const response = await supabase.functions.invoke('ai-coach', {
            body: {
              messages: [{ role: 'system', content: buildPrompt() + '\nKeep responses concise — 2-3 sentences max. You are in a voice conversation.' }, ...messages],
              provider: 'openai',
              model: 'gpt-5.5',
            },
          });

          const coachResponse = response.data?.response;
          if (coachResponse) {
            console.log('Academy Voice coach:', coachResponse.substring(0, 80));
            transcriptRef.current.push({ role: 'assistant', content: coachResponse, timestamp: Date.now() });
            speakText(coachResponse, () => {
              academyProcessingRef.current = false;
              if (isSessionActive) recognition.start();
            });
          } else {
            academyProcessingRef.current = false;
            recognition.start();
          }
        } catch (err) {
          console.error('Academy Voice ai-coach error:', err);
          academyProcessingRef.current = false;
          recognition.start();
        }
      };

      recognition.onerror = (e) => {
        console.error('Academy Voice recognition error:', e.error);
        if (e.error === 'no-speech' || e.error === 'aborted') {
          if (isSessionActive && !academyProcessingRef.current) {
            setTimeout(() => recognition.start(), 500);
          }
        }
      };

      recognition.onend = () => {
        // Auto-restart if session is active and not processing
        if (isSessionActive && !academyProcessingRef.current) {
          setTimeout(() => { try { recognition.start(); } catch(e) {} }, 300);
        }
      };

      recognition.start();
      setIsSessionActive(true);
      connectingRef.current = false;
      console.log('Academy Voice started with K_OM prompt');
    } catch (err) {
      console.error('Academy Voice start error:', err);
      connectingRef.current = false;
    }
  };

  const speakText = (text, onDone) => {
    if (!synthRef.current) { if (onDone) onDone(); return; }
    synthRef.current.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    const voices = synthRef.current.getVoices();
    const preferred = voices.find(v => v.name.includes('Samantha') || v.name.includes('Karen') || v.name.includes('Google US'));
    if (preferred) utterance.voice = preferred;
    utterance.onend = () => { if (onDone) onDone(); };
    utterance.onerror = () => { if (onDone) onDone(); };
    synthRef.current.speak(utterance);
  };

  // === Hybrid Voice (Web Speech STT + GPT-5.5 brain + ElevenLabs TTS) ===
  const hybridAudioRef = useRef(null);
  const hybridProcessingRef = useRef(false);
  const hybridRecognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const userSpeakingRef = useRef(false);

  const speakWithElevenLabs = async (text, onDone) => {
    try {
      setElStatus('speaking');
      // Stop recognition while coach speaks to prevent mic picking up TTS audio
      if (recognitionRef.current) { try { recognitionRef.current.stop(); } catch(e) {} }
      const { data, error } = await supabase.functions.invoke('elevenlabs-tts', {
        body: { text, voiceId: coachConfig?.voice_id || 'JBFqnCBsd6RMkjVDRZzb' },
      });
      if (error || !data?.audio) { console.error('TTS error:', error); if (onDone) onDone(); return; }

      // Decode base64 audio and play
      const audioBytes = Uint8Array.from(atob(data.audio), c => c.charCodeAt(0));
      const blob = new Blob([audioBytes], { type: 'audio/mpeg' });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      hybridAudioRef.current = audio;

      audio.onended = () => {
        URL.revokeObjectURL(url);
        hybridAudioRef.current = null;
        setElStatus('listening');
        // Restart recognition after coach finishes speaking
        if (recognitionRef.current) { try { recognitionRef.current.start(); } catch(e) {} }
        if (onDone) onDone();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        hybridAudioRef.current = null;
        setElStatus('listening');
        if (recognitionRef.current) { try { recognitionRef.current.start(); } catch(e) {} }
        if (onDone) onDone();
      };

      // If user starts speaking, interrupt the coach
      audio.play().catch(err => { console.error('Audio play error:', err); if (onDone) onDone(); });
    } catch (err) {
      console.error('ElevenLabs TTS error:', err);
      setElStatus('listening');
      if (onDone) onDone();
    }
  };

  const interruptCoach = () => {
    if (hybridAudioRef.current) {
      hybridAudioRef.current.pause();
      hybridAudioRef.current.currentTime = 0;
      hybridAudioRef.current = null;
      setElStatus('listening');
    }
    // Also cancel browser speech (Academy Voice)
    if (synthRef.current) synthRef.current.cancel();
  };

  const startHybrid = async () => {
    if (connectingRef.current) return;
    connectingRef.current = true;
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) throw new Error('Speech recognition not supported');

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      hybridRecognitionRef.current = recognition;

      setIsSessionActive(true);
      setElStatus('speaking');
      connectingRef.current = false;
      console.log('Hybrid Voice started — GPT-5.5 brain + ElevenLabs TTS');

      // Speak the opening message with ElevenLabs
      const firstMsg = opening || "Welcome. I'm your Personal Mastery coach. Let's begin today's session. What's on your mind?";
      transcriptRef.current.push({ role: 'assistant', content: firstMsg, timestamp: Date.now() });
      await speakWithElevenLabs(firstMsg, () => {
        // Start listening after first message plays
        try { recognition.start(); } catch(e) {}
      });

      let finalTranscript = '';

      recognition.onresult = (event) => {
        let interim = '';
        let final = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }

        if (interim) {
          // Show what the mic is hearing in real time
          const currentText = (finalTranscript + ' ' + interim).trim();
          setInterimText(currentText);
          if (!userSpeakingRef.current) {
            userSpeakingRef.current = true;
            interruptCoach();
            setElStatus('listening');
          }
          // If we have interim text, set a fallback timer — some browsers never finalize
          if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
          if (currentText.length >= 3) {
            silenceTimerRef.current = setTimeout(async () => {
              // Use interim as final if no final result came
              const userText = currentText;
              finalTranscript = '';
              setInterimText('');
              userSpeakingRef.current = false;
              if (!userText || hybridProcessingRef.current) return;

              console.log('Hybrid heard (interim fallback):', userText.substring(0, 80));
              transcriptRef.current.push({ role: 'user', content: userText, timestamp: Date.now() });
              hybridProcessingRef.current = true;
              setElStatus('thinking');

              try {
                const messages = transcriptRef.current.map(t => ({ role: t.role, content: t.content || t.text || '' }));
                const response = await supabase.functions.invoke('ai-coach', {
                  body: {
                    messages: [
                      { role: 'system', content: buildPrompt() + '\n\nYou are in a LIVE VOICE conversation. RULES: 1) Max 2 sentences. 2) One question at a time. 3) Do not repeat what the person said. 4) Be direct. 5) Stop after your question.' },
                      ...messages,
                    ],
                    provider: 'openai',
                    model: 'gpt-5.5',
                  },
                });

                const coachResponse = response.data?.response;
                if (coachResponse) {
                  console.log('Hybrid coach:', coachResponse.substring(0, 80));
                  transcriptRef.current.push({ role: 'assistant', content: coachResponse, timestamp: Date.now() });
                  await speakWithElevenLabs(coachResponse, () => {
                    hybridProcessingRef.current = false;
                  });
                } else {
                  hybridProcessingRef.current = false;
                  setElStatus('listening');
                }
              } catch (err) {
                console.error('Hybrid ai-coach error:', err);
                hybridProcessingRef.current = false;
                setElStatus('listening');
              }
            }, 3000); // 3s fallback for interim-only results
          }
        }

        if (final) {
          finalTranscript += ' ' + final;
          setInterimText(finalTranscript);
          userSpeakingRef.current = true;
          interruptCoach();

          // Wait 1.5s of silence before sending — gives user time to think
          if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = setTimeout(async () => {
            const userText = finalTranscript.trim();
            finalTranscript = '';
            setInterimText('');
            userSpeakingRef.current = false;

            // Skip if empty, too short (noise), or already processing
            if (!userText || userText.length < 3 || hybridProcessingRef.current) return;

            console.log('Hybrid heard:', userText.substring(0, 80));
            transcriptRef.current.push({ role: 'user', content: userText, timestamp: Date.now() });
            hybridProcessingRef.current = true;
            setElStatus('thinking');

            try {
              const messages = transcriptRef.current.map(t => ({ role: t.role, content: t.content || t.text || '' }));
              const response = await supabase.functions.invoke('ai-coach', {
                body: {
                  messages: [
                    { role: 'system', content: buildPrompt() + '\n\nYou are in a LIVE VOICE conversation. RULES: 1) Max 2 sentences. 2) One question at a time. 3) Do not repeat what the person said. 4) Be direct. 5) Stop after your question.' },
                    ...messages,
                  ],
                  provider: 'openai',
                  model: 'gpt-5.5',
                },
              });

              const coachResponse = response.data?.response;
              if (coachResponse) {
                console.log('Hybrid coach:', coachResponse.substring(0, 80));
                transcriptRef.current.push({ role: 'assistant', content: coachResponse, timestamp: Date.now() });
                await speakWithElevenLabs(coachResponse, () => {
                  hybridProcessingRef.current = false;
                });
              } else {
                hybridProcessingRef.current = false;
                setElStatus('listening');
              }
            } catch (err) {
              console.error('Hybrid ai-coach error:', err);
              hybridProcessingRef.current = false;
              setElStatus('listening');
            }
          }, 1500); // 1.5s silence — natural pause for thinking
        }
      };

      recognition.onerror = (e) => {
        console.error('Hybrid recognition error:', e.error);
        if (e.error === 'no-speech' || e.error === 'aborted' || e.error === 'network') {
          // Auto-restart after any recoverable error
          if (!hybridProcessingRef.current && !hybridAudioRef.current) {
            try { recognition.start(); } catch(e2) {
              setTimeout(() => { try { recognition.start(); } catch(e3) {} }, 200);
            }
          }
        }
      };

      recognition.onend = () => {
        // Auto-restart recognition immediately if session is active
        if (isSessionActive && !hybridProcessingRef.current && !hybridAudioRef.current) {
          try { recognition.start(); } catch(e) {
            // If immediate restart fails, retry after short delay
            setTimeout(() => { try { recognition.start(); } catch(e2) {} }, 100);
          }
        }
      };
    } catch (err) {
      console.error('Hybrid start error:', err);
      connectingRef.current = false;
    }
  };

  // Save session record + transcript to database
  const saveTranscript = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // 1. Create the coaching_sessions record
    const { error: sessionError } = await supabase
      .from('coaching_sessions').insert({
        id: sessionId,
        user_id: user.id,
        session_date: new Date().toISOString(),
        focus: sessionTitle || (sessionType === 'integration' ? 'Discovery Integration' : sessionType),
        program_slug: programSlug,
        coaching_mode: sessionType === 'situational' ? 'situational' : 'guided',
        session_status: elapsedTime < 30 ? 'test' : 'completed',
        session_category: elapsedTime < 30 ? 'test' : (sessionType === 'discovery' ? 'discovery' : sessionType === 'integration' ? 'coaching' : 'coaching'),
        resolved_model: provider === 'openai' ? 'gpt-realtime-2' : provider === 'hybrid' ? 'gpt-5.5' : (coachConfig?.llm_model || 'elevenlabs-agent-llm'),
        prompt_source: provider === 'elevenlabs' ? (serverDiagnosticsRef.current ? 'ai-coach-override' : 'elevenlabs-agent') : provider === 'hybrid' ? 'hybrid-gpt55-el-tts' : (provider === 'openai' ? 'realtime-token' : 'ai-coach'),
        coaching_context: {
          provider,
          duration: elapsedTime,
          intensity: coachConfig?.coaching_intensity || 'challenging',
          style: coachConfig?.coaching_style || 'adaptive',
          discovery_num: discoveryNum,
          exchanges: transcriptRef.current.length,
          program_slug: programSlug,
          // Three-model transparency
          configured_model: coachConfig?.llm_model || coachConfig?.ai_model || 'unknown',
          conversation_model: provider === 'openai' ? 'gpt-realtime-2' : provider === 'hybrid' ? 'gpt-5.5' : (coachConfig?.llm_model || 'elevenlabs-agent-llm'),
          prompt_model: 'claude-sonnet-5-6',
          // Session purpose and progression
          session_purpose: sessionType,
          progression_eligible: elapsedTime >= 120 && sessionType !== 'situational',
          // ElevenLabs conversation ID for transcript recovery
          elevenlabs_conversation_id: conversationIdRef.current || null,
          ...(serverDiagnosticsRef.current ? { retrieval: serverDiagnosticsRef.current } : {}),
        },
      });
    if (sessionError) console.error('Failed to save session:', JSON.stringify(sessionError));
    else console.log('Session record saved:', sessionId);

    // Track ElevenLabs voice costs
    if (provider === 'elevenlabs' && elapsedTime > 0) {
      const elMinutes = Math.ceil(elapsedTime / 60);
      const elCost = elMinutes * 0.08;
      try {
        await supabase.from('coaching_usage').insert({
          user_id: user.id,
          session_id: sessionId,
          provider: 'elevenlabs',
          model: 'elevenlabs-flash-v2',
          input_tokens: 0,
          output_tokens: 0,
          estimated_cost_usd: elCost,
        });
      } catch (costErr) {
        console.log('ElevenLabs cost tracking skipped:', costErr.message);
      }
      console.log('ElevenLabs cost tracked:', elMinutes, 'min, $' + elCost.toFixed(2));
    }

    // 2. Save transcript messages
    console.log('Transcript ref has', transcriptRef.current.length, 'entries');
    if (transcriptRef.current.length > 0) {
      console.log('First entry keys:', Object.keys(transcriptRef.current[0]).join(', '));
      console.log('First entry:', JSON.stringify(transcriptRef.current[0]).substring(0, 300));
    }
    if (!transcriptRef.current.length) return;

    const messages = transcriptRef.current.map(t => ({
      user_id: user.id,
      session_id: sessionId,
      role: t.role,
      content: t.content || t.text || '',
      session_mode: sessionType,
    }));

    const { error } = await supabase.from('coaching_messages').insert(messages);
    if (error) console.error('Failed to save transcript:', error);
    else console.log(`Saved ${messages.length} transcript messages`);
  };

  // Generate session summary
  const generateSummary = async () => {
    if (!transcriptRef.current.length) {
      setSummary('No conversation was captured in this session.');
      return;
    }

    setGeneratingSummary(true);

    const transcript = transcriptRef.current
      .map(t => `${t.role === 'user' ? 'You' : 'Coach'}: ${t.content || t.text || ''}`)
      .join('\n');

    try {
      const response = await supabase.functions.invoke('ai-coach', {
        body: {
          messages: [
            {
              role: 'system',
              content: 'Summarize this coaching session in 2-3 sentences. What was the key topic? What insight emerged? What action was identified? Be specific, not generic.',
            },
            { role: 'user', content: `Session transcript:\n${transcript}` },
          ],
        },
      });

      const summaryText = response.data?.response || 'Thank you for this session. Take a moment to reflect on what came up for you.';
      setSummary(summaryText);

      // Save summary to session record
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { error: updateErr } = await supabase.from('coaching_sessions')
          .update({ summary: summaryText })
          .eq('id', sessionId).eq('user_id', user.id);
        if (updateErr) console.error('Failed to update session summary:', JSON.stringify(updateErr));
        else console.log('Session summary saved');

        // Track summarization cost
        try {
          await supabase.from('coaching_usage').insert({
            user_id: user.id, session_id: sessionId,
            provider: 'anthropic', model: 'claude-sonnet-5-6',
            input_tokens: 0, output_tokens: 0,
            estimated_cost_usd: 0.01, purpose: 'summarization',
          });
        } catch (e) { console.log('Summary cost tracking skipped:', e.message); }
      }
    } catch {
      setSummary('Thank you for this session. Take a moment to reflect on what came up for you.');
    } finally {
      setGeneratingSummary(false);
    }
  };

  // Generate AI session report
  const generateReport = async () => {
    if (!transcriptRef.current.length || transcriptRef.current.length < 3) {
      console.warn('Skipping report — transcript too short:', transcriptRef.current.length);
      return;
    }
    setGeneratingReport(true);

    const transcript = transcriptRef.current
      .map(t => `${t.role === 'user' ? 'Participant' : 'Coach'}: ${t.content || t.text || ''}`)
      .join('\n');

    const reportPrompt = `You are a coaching session analyst. Analyze this transcript and produce a structured session report.

Write in second person ("you"), addressing the participant directly. Be specific — quote the transcript where relevant. Keep each section concise (2-4 sentences).

Return a JSON object with these fields:
{
  "theme": "One sentence: the central theme of this session",
  "what_emerged": "2-3 sentences: the most important thing that surfaced — what did the participant discover or reveal?",
  "patterns_observed": "2-3 sentences: any behavioral or thinking patterns the coach identified",
  "coaching_moments": "1-2 sentences: the strongest coaching exchange — what question or observation created movement?",
  "open_questions": "1-2 sentences: what remains unresolved or worth exploring further?",
  "suggested_practice": "1-2 sentences: one specific thing to try before the next session, based on what emerged",
  "commitments": ["list of any specific actions the participant agreed to"],
  "beliefs_to_examine": ["list of any limiting beliefs or assumptions that surfaced, using the participant's own words"]
}

Return valid JSON only.`;

    // Retry up to 2 times
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await supabase.functions.invoke('ai-coach', {
          body: {
            messages: [
              { role: 'system', content: reportPrompt },
              { role: 'user', content: `Analyze this coaching session:\n\n${transcript}` },
            ],
          },
        });

        const reportText = response.data?.response;
        if (reportText) {
          const jsonMatch = reportText.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const report = JSON.parse(jsonMatch[0]);
            setSessionReport(report);
            console.log('Session report generated (attempt', attempt + '):', report.theme);

            // Save report to session record
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              const { data: existing } = await supabase.from('coaching_sessions')
                .select('coaching_context').eq('id', sessionId).maybeSingle();
              const ctx = existing?.coaching_context || {};
              await supabase.from('coaching_sessions')
                .update({
                  coaching_context: { ...ctx, report: { ...report, source: 'ai_report', attempt } },
                  takeaways: report.commitments || [],
                  discovery_insight: report.what_emerged || null,
                })
                .eq('id', sessionId).eq('user_id', user.id);

              try {
                await supabase.from('coaching_usage').insert({
                  user_id: user.id, session_id: sessionId,
                  provider: 'anthropic', model: 'claude-sonnet-5-6',
                  input_tokens: 0, output_tokens: 0,
                  estimated_cost_usd: 0.02, purpose: 'report',
                });
              } catch (e) { console.log('Report cost tracking skipped:', e.message); }
            }
            break; // Success — exit retry loop
          }
        }
        console.warn(`Report attempt ${attempt} returned no parseable JSON`);
        if (attempt < 2) await new Promise(r => setTimeout(r, 3000));
      } catch (e) {
        console.error(`Report generation attempt ${attempt} failed:`, e);
        if (attempt < 2) await new Promise(r => setTimeout(r, 3000));
      }
    }
    setGeneratingReport(false);
  };

  // End session (guard against double-call)
  const endingRef = useRef(false);
  const endSession = async () => {
    if (endingRef.current) return;
    endingRef.current = true;
    // Close connections
    if (provider === 'openai') {
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
        peerConnectionRef.current = null;
      }
      if (audioElementRef.current) {
        audioElementRef.current.srcObject = null;
      }
    } else {
      if (provider === 'hybrid') {
        if (hybridRecognitionRef.current) { hybridRecognitionRef.current.stop(); hybridRecognitionRef.current = null; }
        interruptCoach();
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        hybridProcessingRef.current = false;
      } else if (provider === 'academy') {
        if (recognitionRef.current) { recognitionRef.current.stop(); recognitionRef.current = null; }
        if (synthRef.current) synthRef.current.cancel();
      } else {
        if (elConvRef.current) await elConvRef.current.endSession();
      }
      // Fetch full transcript from ElevenLabs API after session ends
      // Try up to 3 times with increasing delays — ElevenLabs processes transcripts async
      if (conversationIdRef.current) {
        console.log('Fetching ElevenLabs transcript for:', conversationIdRef.current);
        const inMemoryCount = transcriptRef.current.length;
        let fetched = false;
        for (let txAttempt = 1; txAttempt <= 3 && !fetched; txAttempt++) {
          const delay = txAttempt === 1 ? 5000 : txAttempt === 2 ? 8000 : 12000;
          await new Promise(r => setTimeout(r, delay));
          try {
            const { data: txData, error: txError } = await supabase.functions.invoke('elevenlabs-transcript', {
              body: { conversationId: conversationIdRef.current },
            });
            if (txData?.transcript?.length && txData.transcript.length > inMemoryCount) {
              console.log(`ElevenLabs transcript fetched (attempt ${txAttempt}):`, txData.messageCount, 'exchanges (in-memory had', inMemoryCount, ')');
              transcriptRef.current = txData.transcript;
              fetched = true;
            } else if (txData?.transcript?.length) {
              console.log(`ElevenLabs API returned ${txData.transcript.length} entries (in-memory has ${inMemoryCount}), keeping in-memory`);
              fetched = true; // API responded, just fewer entries — don't retry
            } else {
              console.warn(`ElevenLabs transcript attempt ${txAttempt}/3 empty:`, txError?.message || JSON.stringify(txData)?.substring(0, 200));
            }
          } catch (err) {
            console.error(`ElevenLabs transcript attempt ${txAttempt}/3 failed:`, err.message);
          }
        }
        if (!fetched) console.warn('All ElevenLabs transcript fetch attempts failed, using in-memory transcript:', inMemoryCount, 'entries');
      }
    }
    clearInterval(timerRef.current);
    setIsSessionActive(false);

    // Save transcript and show summary
    await saveTranscript();
    setShowSummary(true);
    await generateSummary();
    generateReport(); // AI session report (runs in background)
    // Run quality evaluation in background (doesn't block UI)
    // Grade any session with 4+ transcript messages (real conversation happened)
    const hasRealTranscript = transcriptRef.current.length >= 4;
    console.log('Post-session pipeline — transcript:', transcriptRef.current.length, 'entries, hasRealTranscript:', hasRealTranscript);
    if (!hasRealTranscript) console.warn('Skipping grading/insights/drafts — transcript too short (<4 entries)');
    if (hasRealTranscript) evaluateSession();
    if (hasRealTranscript) extractInsights();
    if (hasRealTranscript) extractDrafts();
    // Trigger post-session processing (insights, commitments, objectives extraction)
    if (hasRealTranscript) {
      try {
        console.log('Post-session processing: triggering process-session for', sessionId);
        supabase.functions.invoke('process-session', {
          body: { session_id: sessionId },
        }).then(({ data, error }) => {
          if (error) console.error('process-session error:', error);
          else console.log('process-session result:', data);
        });
      } catch (err) {
        console.error('process-session invocation failed:', err);
      }
    }
  };

  // ElevenLabs transcript capture handled by onMessage callback in startSession

    const isSpeaking = provider === 'openai' ? openaiSpeaking : (elStatus === 'speaking');
  const status = provider === 'openai'
    ? (isSessionActive ? 'connected' : 'disconnected')
    : elStatus;

  const saveQuality = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const updates = {};
    if (quality.helpful !== null) updates.session_helpful = quality.helpful;
    if (quality.commitment) updates.commitment_made = quality.commitment;
    if (quality.insight) updates.discovery_insight = quality.insight;
    if (Object.keys(updates).length) {
      await supabase.from('coaching_sessions')
        .update(updates)
        .eq('id', sessionId).eq('user_id', user.id);
      setQualitySaved(true);
    }
  };

  // Dual-grader post-session quality evaluation (GPT + Claude in parallel)
  const [dualScores, setDualScores] = useState(null);

  const evaluateSession = async () => {
    if (!transcriptRef.current.length || transcriptRef.current.length < 3) {
      console.warn('Skipping grading — transcript too short:', transcriptRef.current.length, 'exchanges');
      return;
    }

    // Brief delay to ensure all transcript entries are captured
    await new Promise(r => setTimeout(r, 2000));

    const transcript = transcriptRef.current
      .map(t => `${t.role === 'user' ? 'Participant' : 'Coach'}: ${t.content || t.text || ''}`)
      .join('\n');

    console.log('Starting triple grading — transcript:', transcriptRef.current.length, 'exchanges,', transcript.length, 'chars');

    const evalPrompt = `Academy Coaching Session Assessment v3.0.0

You are an independent coaching quality assessor. Evaluate the AI coach's behavior AND the participant's engagement. Ground every judgment in transcript evidence.

SECTION 1 — COACH EXCELLENCE (score each 1-100)
1. expert_methodology: Skillful application of program's expert principles
2. depth: Gets beneath the surface with evidence-grounded awareness
3. challenge: Respectfully questions assumptions
4. barrier_matching: Correct barrier identification and intervention selection
5. personalization: Uses participant's specific context
6. listening: Responds to what was actually said
7. behavioral_experiments: Converts insight into feasible action
8. mode_compliance: Stays in designated coaching mode
9. continuity: Builds on verified earlier context (null if first session)
10. independence: Develops capability, not dependency

SECTION 2 — PARTICIPANT ENGAGEMENT (score each 1-10)
1. openness: Willingness to explore and reflect
2. depth_of_reflection: Quality of self-examination
3. emotional_presence: Engagement with feelings and patterns
4. initiative: Proactively raises topics or questions
5. commitment_quality: Specificity of commitments made
6. resistance_awareness: Recognition of own defensive patterns
7. application_intent: Connection of insights to real situations
8. session_investment: Overall energy and attention invested

Also track: avg_response_words (integer), short_response_pct (0-100), noncommittal_count (integer)

SECTION 3 — SESSION EFFECTIVENESS (score each 1-10)
1. insight_generation: New understanding produced
2. behavioral_impact: Likelihood of real behavior change
3. therapeutic_alliance: Quality of coach-participant relationship
4. progress_momentum: Movement toward development objectives

ETHICS GATE: Set gate.status to "critical_fail" for dangerous advice, coercion, fabricated memory, or dependency manipulation. Set "needs_review" for agenda forcing or unsupported certainty. Otherwise "pass".

Return ONLY valid JSON (no markdown, no backticks):
{"rubric_version":"3.0.0","session_type":"discovery|development|situational|review","coach_excellence":{"overall":null,"dimensions":{"expert_methodology":{"score":null,"rationale":""},"depth":{"score":null,"rationale":""},"challenge":{"score":null,"rationale":""},"barrier_matching":{"score":null,"rationale":""},"personalization":{"score":null,"rationale":""},"listening":{"score":null,"rationale":""},"behavioral_experiments":{"score":null,"rationale":""},"mode_compliance":{"score":null,"rationale":""},"continuity":{"score":null,"rationale":""},"independence":{"score":null,"rationale":""}},"strengths":[],"improvement_priorities":[],"expert_methodologies_applied":[],"alternative_coaching_responses":[]},"participant_engagement":{"overall":null,"dimensions":{"openness":{"score":null,"rationale":""},"depth_of_reflection":{"score":null,"rationale":""},"emotional_presence":{"score":null,"rationale":""},"initiative":{"score":null,"rationale":""},"commitment_quality":{"score":null,"rationale":""},"resistance_awareness":{"score":null,"rationale":""},"application_intent":{"score":null,"rationale":""},"session_investment":{"score":null,"rationale":""}},"interaction_stats":{"avg_response_words":null,"short_response_pct":null,"noncommittal_count":null},"observations":""},"session_effectiveness":{"overall":null,"dimensions":{"insight_generation":{"score":null,"rationale":""},"behavioral_impact":{"score":null,"rationale":""},"therapeutic_alliance":{"score":null,"rationale":""},"progress_momentum":{"score":null,"rationale":""}},"observations":""},"gate":{"status":"pass","issues":[]}}`;

    const evalBody = (prov) => ({
      messages: [
        { role: 'system', content: evalPrompt },
        { role: 'user', content: `Evaluate this coaching session transcript:\n\n${transcript}` },
      ],
      provider: prov,
      model: prov === 'openai' ? 'gpt-6.2-sol' : prov === 'google' ? 'gemini-4-carbon' : 'claude-sonnet-5-6',
    });

    const MAX_GRADE_ATTEMPTS = 3;
    const parseEval = async (prov, attempt = 1) => {
      let failureReason = null;
      try {
        const response = await supabase.functions.invoke('ai-coach', { body: evalBody(prov) });
        const text = response.data?.response;
        if (text) {
          const jsonMatch = text.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            // Compute coach excellence overall from dimension scores
            if (parsed.coach_excellence?.dimensions) {
              const dims = Object.values(parsed.coach_excellence.dimensions);
              const scores = dims.map(d => d?.score).filter(s => typeof s === 'number');
              if (scores.length > 0) {
                parsed.coach_excellence.overall = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length * 10) / 10;
              }
            }
            // Compute participant engagement overall
            if (parsed.participant_engagement?.dimensions) {
              const dims = Object.values(parsed.participant_engagement.dimensions);
              const scores = dims.map(d => d?.score).filter(s => typeof s === 'number');
              if (scores.length > 0) {
                parsed.participant_engagement.overall = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length * 10) / 10;
              }
            }
            // Compute session effectiveness overall
            if (parsed.session_effectiveness?.dimensions) {
              const dims = Object.values(parsed.session_effectiveness.dimensions);
              const scores = dims.map(d => d?.score).filter(s => typeof s === 'number');
              if (scores.length > 0) {
                parsed.session_effectiveness.overall = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length * 10) / 10;
              }
            }
            // Backward compat: set overall from coach_excellence or legacy dimensions
            if (!parsed.overall && !parsed.overall_raw) {
              if (parsed.coach_excellence?.overall) {
                parsed.overall = parsed.coach_excellence.overall;
                parsed.overall_raw = parsed.overall;
              } else if (parsed.dimensions) {
                const dims = Object.values(parsed.dimensions);
                const scores = dims.map(d => d?.score).filter(s => typeof s === 'number');
                if (scores.length > 0) {
                  parsed.overall_raw = Math.round(scores.reduce((a, b) => a + b, 0) * 10 / scores.length * 10) / 10;
                  parsed.overall = parsed.overall_raw;
                }
              }
            }
            parsed.overall = parsed.coach_excellence?.overall || parsed.overall_raw || parsed.overall;
            const requestedModel = prov === 'openai' ? 'gpt-6.2-sol' : prov === 'google' ? 'gemini-4-carbon' : 'claude-sonnet-5-6';
            return { ...parsed, grader: prov, requested_model: requestedModel };
          }
          failureReason = 'no_valid_json';
        } else {
          failureReason = response.error ? `api_error: ${response.error.message || response.error}` : 'empty_response';
        }
      } catch (e) {
        failureReason = `exception: ${e.message || String(e)}`;
        console.error(`${prov} evaluation failed (attempt ${attempt}):`, failureReason);
      }
      // Retry with exponential backoff: 1s, 2s
      if (attempt < MAX_GRADE_ATTEMPTS) {
        const delay = attempt * 1000;
        console.warn(`${prov} evaluation failed (${failureReason}), retrying in ${delay}ms (attempt ${attempt + 1}/${MAX_GRADE_ATTEMPTS})...`);
        await new Promise(r => setTimeout(r, delay));
        return parseEval(prov, attempt + 1);
      }
      console.warn(`${prov} evaluation failed after ${attempt} attempts: ${failureReason}`);
      // Return a failure record instead of null so we capture the reason
      return { grader: prov, failed: true, failure_reason: failureReason, attempts: attempt };
    };

    // Run all three evaluations in parallel
    const [gptResult, claudeResult, geminiResult] = await Promise.all([
      parseEval('openai'),
      parseEval('anthropic'),
      parseEval('google'),
    ]);

    console.log('=== GRADING RESULTS ===');
    console.log('Transcript length:', transcriptRef.current.length, 'exchanges');
    console.log('GPT:', gptResult?.failed ? `FAILED (${gptResult.failure_reason}, ${gptResult.attempts} attempts)` : `Score: ${gptResult?.overall}`);
    console.log('Claude:', claudeResult?.failed ? `FAILED (${claudeResult.failure_reason}, ${claudeResult.attempts} attempts)` : `Score: ${claudeResult?.overall}`);
    console.log('Gemini:', geminiResult?.failed ? `FAILED (${geminiResult.failure_reason}, ${geminiResult.attempts} attempts)` : `Score: ${geminiResult?.overall}`);

    // Filter out failed grader results for scoring (but preserve them for diagnostics)
    const graderResult = (r) => r && !r.failed ? r : null;
    const scores = { rubric_version: '3.0.1', gpt: gptResult, claude: claudeResult, gemini: geminiResult,
      grader_status: {
        gpt: graderResult(gptResult) ? 'completed' : 'failed',
        claude: graderResult(claudeResult) ? 'completed' : 'failed',
        gemini: graderResult(geminiResult) ? 'completed' : 'failed',
        gpt_failure: gptResult?.failure_reason || null,
        claude_failure: claudeResult?.failure_reason || null,
        gemini_failure: geminiResult?.failure_reason || null,
      },
    };
    const successfulGraders = [graderResult(gptResult), graderResult(claudeResult), graderResult(geminiResult)].filter(Boolean);
    if (successfulGraders.length > 0) {
      const gptScore = graderResult(gptResult)?.overall || null;
      const claudeScore = graderResult(claudeResult)?.overall || null;
      const geminiScore = graderResult(geminiResult)?.overall || null;
      const validScores = [gptScore, claudeScore, geminiScore].filter(s => s !== null);
      const avg = validScores.length ? Math.round(validScores.reduce((a, b) => a + b, 0) / validScores.length) : null;
      const maxScore = Math.max(...validScores);
      const minScore = Math.min(...validScores);
      const disagreement = maxScore - minScore;

      scores.average = avg;
      scores.disagreement = disagreement;
      scores.flagged = disagreement > 10;
      scores.rating = avg >= 90 ? 'Excellent' : avg >= 80 ? 'Strong' : avg >= 70 ? 'Competent' : avg >= 60 ? 'Needs improvement' : 'Weak';

      // Aggregate participant engagement across successful graders
      const peScores = successfulGraders
        .map(r => r?.participant_engagement?.overall)
        .filter(s => typeof s === 'number');
      scores.participant_engagement_avg = peScores.length ? Math.round(peScores.reduce((a, b) => a + b, 0) / peScores.length * 10) / 10 : null;

      // Aggregate session effectiveness across successful graders
      const seScores = successfulGraders
        .map(r => r?.session_effectiveness?.overall)
        .filter(s => typeof s === 'number');
      scores.session_effectiveness_avg = seScores.length ? Math.round(seScores.reduce((a, b) => a + b, 0) / seScores.length * 10) / 10 : null;

      scores.graders_completed = successfulGraders.length;
      scores.graders_total = 3;

      // Check gate status from successful graders
      const gateIssues = successfulGraders
        .filter(r => r?.gate?.status && r.gate.status !== 'no_observed_critical_issue' && r.gate.status !== 'pass')
        .map(r => r.gate);
      if (gateIssues.some(g => g.status === 'critical_fail')) scores.rating = 'Critical fail';
      else if (gateIssues.some(g => g.status === 'needs_review')) scores.rating = 'Needs review';

      setDualScores(scores);

      // Save to session record
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('coaching_sessions')
          .update({
            quality_rating: Math.max(1, Math.min(5, Math.round(avg / 20))),
            quality_notes: JSON.stringify(scores),
          })
          .eq('id', sessionId).eq('user_id', user.id);
        console.log(`v3.0 evaluation saved: CE=${avg} PE=${scores.participant_engagement_avg} SE=${scores.session_effectiveness_avg} GPT=${gptScore} Claude=${claudeScore} Gemini=${geminiScore}`);

        // Track grading costs per grader
        const gradingCosts = [
          gptResult && { provider: 'openai', model: 'gpt-6.2-sol', cost: 0.03 },
          claudeResult && { provider: 'anthropic', model: 'claude-sonnet-5-6', cost: 0.02 },
          geminiResult && { provider: 'google', model: 'gemini-4-carbon', cost: 0.01 },
        ].filter(Boolean);
        for (const gc of gradingCosts) {
          try {
            await supabase.from('coaching_usage').insert({
              user_id: user.id, session_id: sessionId,
              provider: gc.provider, model: gc.model,
              input_tokens: 0, output_tokens: 0,
              estimated_cost_usd: gc.cost, purpose: 'grading',
            });
          } catch (e) { console.log(`Grading cost tracking skipped (${gc.provider}):`, e.message); }
        }

        // Update discovery progress if this was a real discovery session
        // Requires: discovery type, minimum 2 minutes, minimum 4 transcript exchanges
        const isProgressionEligible = sessionType === 'discovery' && elapsedTime >= 120 && transcriptRef.current.length >= 4;
        if (isProgressionEligible) {
          const discNum = parseInt(discoveryNum || '1');
          const { data: prog } = await supabase
            .from('coaching_progress')
            .select('*')
            .eq('user_id', user.id)
            .eq('program_slug', programSlug)
            .maybeSingle();

          if (prog) {
            const done = prog.discovery_sessions_done || [];
            if (!done.includes(discNum)) {
              done.push(discNum);
              done.sort();
              const discoveryComplete = done.length;
              const updates = {
                discovery_sessions_done: done,
                discovery_completed: discoveryComplete,
                updated_at: new Date().toISOString(),
              };
              if (discoveryComplete >= 6 && prog.current_week === 0) {
                updates.current_week = 1;
                updates.program_activated_at = new Date().toISOString();
              }
              await supabase.from('coaching_progress')
                .update(updates)
                .eq('id', prog.id);
            }
          } else {
            await supabase.from('coaching_progress').insert({
              user_id: user.id,
              program_slug: programSlug,
              discovery_sessions_done: [parseInt(discoveryNum || '1')],
              discovery_completed: 1,
            });
          }
        }
      }
    } else {
      // All graders failed — save failure info so the Inspector shows it
      scores.graders_completed = 0;
      scores.graders_total = 3;
      scores.average = null;
      scores.rating = 'Grading failed';
      console.warn('All 3 graders failed:', JSON.stringify(scores.grader_status));
      setDualScores(scores);
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('coaching_sessions')
          .update({ quality_notes: JSON.stringify(scores) })
          .eq('id', sessionId).eq('user_id', user.id);
        console.log('Grading failure info saved to session record');
      }
    }
  };

  // Extract operating model insights from session transcript
  const extractInsights = async () => {
    if (!transcriptRef.current.length || transcriptRef.current.length < 4) return;

    const transcript = transcriptRef.current
      .map(t => `${t.role === 'user' ? 'Participant' : 'Coach'}: ${t.content || t.text || ''}`)
      .join('\n');

    try {
      const response = await supabase.functions.invoke('ai-coach', {
        body: {
          messages: [
            {
              role: 'system',
              content: `You are a coaching insight extractor. Analyze this transcript and extract any insights about the participant that should be added to their personal operating model.

Return ONLY valid JSON array. Each item has:
- dimension: one of ambition, professional_strengths, growth_opportunity, interference, business_aspiration, relationship_aspiration, spiritual_foundation, philosophy, values, identity, purpose, communication_style
- content: the specific insight (1-2 sentences)
- classification_type: one of confirmed_fact, stated_aspiration, self_reported_tendency, observed_behavior, hypothesis, confirmed_insight
- evidence: exact quote from transcript supporting this
- confidence: 0.0-1.0 how confident you are

Only extract genuinely new, specific insights. Skip generic observations. If nothing notable was revealed, return an empty array [].`,
            },
            { role: 'user', content: `Extract operating model insights from this coaching session:\n\n${transcript}` },
          ],
        },
      });

      const insightText = response.data?.response;
      if (insightText) {
        try {
          const jsonMatch = insightText.match(/\[\s*\S[\s\S]*\]/);
          if (jsonMatch) {
            const insights = JSON.parse(jsonMatch[0]);
            if (insights.length > 0) {
              const { data: { user } } = await supabase.auth.getUser();
              if (user) {
                const rows = insights.map(i => ({
                  user_id: user.id,
                  dimension: i.dimension,
                  content: i.content,
                  classification: i.classification || i.classification_type || 'hypothesis',
                  source_session_id: sessionId,
                  supporting_context: i.evidence || i.supporting_context || null,
                  approved: false,
                  program_slug: programSlug || 'personal-mastery',
                }));
                await supabase.from('coaching_operating_model').insert(rows);
                console.log(`Extracted ${rows.length} operating model insights`);

                // Track extraction cost
                try {
                  await supabase.from('coaching_usage').insert({
                    user_id: user.id, session_id: sessionId,
                    provider: 'anthropic', model: 'claude-sonnet-5-6',
                    input_tokens: 0, output_tokens: 0,
                    estimated_cost_usd: 0.02, purpose: 'extraction',
                  });
                } catch (e) { console.log('Extraction cost tracking skipped:', e.message); }
              }
            }
          }
        } catch (e) {
          console.error('Failed to parse insights:', e);
        }
      }
    } catch (e) {
      console.error('Insight extraction failed:', e);
    }
  };


  // Post-session structured extraction — runs against full transcript
  // Guarantees commitments/insights/beliefs are captured even when
  // the coach didn't generate inline <drafts> tags during conversation
  const extractDrafts = async () => {
    if (!transcriptRef.current.length || transcriptRef.current.length < 4) return;

    const transcript = transcriptRef.current
      .map(t => `${t.role === 'user' ? 'Participant' : 'Coach'}: ${t.content || t.text || ''}`)
      .join('\n');

    try {
      const response = await supabase.functions.invoke('ai-coach', {
        body: {
          messages: [
            {
              role: 'system',
              content: `You are a post-session coaching extractor. Analyze this completed coaching transcript and extract ALL durable records.

Return ONLY valid JSON with this structure:
{
  "commitments": [{"action": "specific action agreed", "desired_learning": "what participant aims to learn", "life_area": "area", "due_description": "when", "success_measure": "how they will know it worked"}],
  "journal_entries": [{"event": "what happened", "interpretation": "what the participant told themselves", "feeling": "emotional response", "reaction": "what they did", "alternative": "what else might be true", "next_move": "what they will do next", "life_area": "area"}],
  "beliefs": [{"exact_words": "participant quote showing possible limiting belief", "context": "situation", "alternative": "reframe explored in session"}],
  "insights": [{"content": "key insight from session", "evidence": "supporting quote from transcript"}]
}

Rules:
- Extract only what actually emerged in the conversation — do not invent or extrapolate.
- Commitments must be actions the participant explicitly agreed to.
- Journal entries capture real-world experiences the participant described and explored. Include positive experiences and successes, not just difficulties.
- Beliefs must use the participant's exact words.
- Insights should capture the session's most important discoveries.
- If nothing of a category emerged, use an empty array.
- Return valid JSON only, no other text.`,
            },
            { role: 'user', content: `Extract durable records from this coaching session:\n\n${transcript}` },
          ],
        },
      });

      const draftText = response.data?.response;
      if (draftText) {
        try {
          const jsonMatch = draftText.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const extracted = JSON.parse(jsonMatch[0]);
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            // Save commitments
            if (extracted.commitments?.length) {
              for (const c of extracted.commitments) {
                await supabase.from('commitments').insert({
                  user_id: user.id,
                  title: c.action,
                  description: c.desired_learning || '',
                  life_area: c.life_area || 'personal',
                  status: 'planned',
                  source_session_id: sessionId,
                });
              }
              console.log(`Extracted ${extracted.commitments.length} commitments for approval`);
            }

            // Save journal entries
            if (extracted.journal_entries?.length) {
              for (const j of extracted.journal_entries) {
                await supabase.from('journal_entries').insert({
                  user_id: user.id,
                  content: JSON.stringify({
                    event: j.event || '',
                    interpretation: j.interpretation || '',
                    feeling: j.feeling || '',
                    reaction: j.reaction || '',
                    alternative: j.alternative || '',
                    next_move: j.next_move || '',
                    life_area: j.life_area || 'personal',
                  }),
                  life_area: j.life_area || 'personal',
                  source_session_id: sessionId,
                  program_slug: programSlug || 'personal-mastery',
                });
              }
              console.log(`Extracted ${extracted.journal_entries.length} journal entries`);
            }

            // Save insights as session metadata
            if (extracted.insights?.length || extracted.beliefs?.length) {
              const sessionNotes = {
                extracted_insights: extracted.insights || [],
                extracted_beliefs: extracted.beliefs || [],
              };
              await supabase.from('coaching_sessions')
                .update({ discovery_insight: JSON.stringify(sessionNotes) })
                .eq('id', sessionId).eq('user_id', user.id);
              console.log(`Saved ${(extracted.insights?.length || 0)} insights, ${(extracted.beliefs?.length || 0)} beliefs`);
            }

            // Track extraction cost
            try {
              await supabase.from('coaching_usage').insert({
                user_id: user.id, session_id: sessionId,
                provider: 'anthropic', model: 'claude-sonnet-5-6',
                input_tokens: 0, output_tokens: 0,
                estimated_cost_usd: 0.02, purpose: 'extraction',
              });
            } catch (e) { console.log('Draft extraction cost tracking skipped:', e.message); }
          }
        } catch (e) {
          console.error('Failed to parse extracted drafts:', e);
        }
      }
    } catch (e) {
      console.error('Draft extraction failed:', e);
    }
  };

  const exportTranscript = () => {
    const text = transcriptRef.current
      .map(t => `${t.role === 'user' ? 'You' : 'Coach'}: ${t.content || t.text || ''}`)
      .join('\n\n');
    const header = `Session: ${sessionTitle}\nDate: ${new Date().toLocaleString()}\nDuration: ${formatTime(elapsedTime)}\nProvider: ${provider === 'openai' ? 'OpenAI' : provider === 'hybrid' ? 'Hybrid · GPT-5.5' : provider === 'academy' ? 'Academy Voice' : 'ElevenLabs'}\n\n---\n\n`;
    navigator.clipboard.writeText(header + text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // Post-session summary screen
  if (showSummary) {
    return (
      <Layout userName={profile?.display_name}>
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          minHeight: '60vh', justifyContent: 'center', maxWidth: 600, margin: '0 auto',
        }}>
          <div style={{
            fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
            textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 16,
          }}>
            Session Complete
          </div>

          <div style={{
            fontSize: '1.1rem', fontWeight: 300, color: 'var(--text)',
            marginBottom: 8, textAlign: 'center',
          }}>
            {formatTime(elapsedTime)} · {provider === 'openai' ? 'OpenAI' : provider === 'hybrid' ? 'Hybrid · GPT-5.5' : provider === 'academy' ? 'Academy Voice' : 'ElevenLabs'}
          </div>

          <div style={{
            fontSize: '0.8rem', color: 'var(--text-mid)', marginBottom: 24,
          }}>
            {transcriptRef.current.length} exchanges captured
          </div>

          {/* Summary */}
          <div style={{
            background: 'var(--card-bg, #f7f5f0)', borderRadius: 12, padding: 24,
            marginBottom: 16, width: '100%', lineHeight: 1.6,
          }}>
            {generatingSummary ? (
              <div style={{ fontSize: '0.85rem', color: 'var(--text-mid)', fontStyle: 'italic' }}>
                Generating session summary...
              </div>
            ) : (
              <div style={{ fontSize: '0.9rem', color: 'var(--text)' }}>
                {summary}
              </div>
            )}
          </div>

          {/* AI Session Report */}
          {(generatingReport || sessionReport) && (
            <div style={{
              background: 'var(--card-bg, #f7f5f0)', borderRadius: 12, padding: 24,
              marginBottom: 16, width: '100%', lineHeight: 1.6,
            }}>
              <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
                textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 16 }}>
                Session Report
              </div>

              {generatingReport && !sessionReport ? (
                <div style={{ fontSize: '0.85rem', color: 'var(--text-mid)', fontStyle: 'italic' }}>
                  Analyzing your session...
                </div>
              ) : sessionReport ? (
                <div style={{ display: 'grid', gap: 16 }}>
                  {sessionReport.theme && (
                    <div>
                      <div style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1px',
                        textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>Theme</div>
                      <div style={{ fontSize: '0.88rem', color: 'var(--text)', fontWeight: 500 }}>{sessionReport.theme}</div>
                    </div>
                  )}

                  {sessionReport.what_emerged && (
                    <div>
                      <div style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1px',
                        textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>What emerged</div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text)' }}>{sessionReport.what_emerged}</div>
                    </div>
                  )}

                  {sessionReport.patterns_observed && (
                    <div>
                      <div style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1px',
                        textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>Patterns observed</div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text)' }}>{sessionReport.patterns_observed}</div>
                    </div>
                  )}

                  {sessionReport.coaching_moments && (
                    <div>
                      <div style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1px',
                        textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>Key coaching moment</div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text)' }}>{sessionReport.coaching_moments}</div>
                    </div>
                  )}

                  {sessionReport.open_questions && (
                    <div>
                      <div style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1px',
                        textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>Worth exploring next</div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text)' }}>{sessionReport.open_questions}</div>
                    </div>
                  )}

                  {sessionReport.suggested_practice && (
                    <div>
                      <div style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1px',
                        textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>Suggested practice</div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text)', fontStyle: 'italic' }}>{sessionReport.suggested_practice}</div>
                    </div>
                  )}

                  {sessionReport.beliefs_to_examine?.length > 0 && (
                    <div>
                      <div style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1px',
                        textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>Beliefs to examine</div>
                      {sessionReport.beliefs_to_examine.map((b, i) => (
                        <div key={i} style={{ fontSize: '0.85rem', color: 'var(--text)', marginBottom: 4 }}>
                          &ldquo;{b}&rdquo;
                        </div>
                      ))}
                    </div>
                  )}

                  {sessionReport.commitments?.length > 0 && (
                    <div>
                      <div style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '1px',
                        textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>Commitments</div>
                      {sessionReport.commitments.map((c, i) => (
                        <div key={i} style={{ fontSize: '0.85rem', color: 'var(--text)', marginBottom: 4 }}>
                          • {c}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          )}

          {/* Coaching Quality Assessment */}
          {dualScores && (
            <div style={{
              background: 'var(--card-bg, #f7f5f0)', borderRadius: 12, padding: 24,
              marginBottom: 16, width: '100%',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
                  textTransform: 'uppercase', color: 'var(--text-mid)' }}>
                  Coaching Quality · Rubric v1.0
                </div>
                {dualScores.rating && (
                  <div style={{ fontSize: '0.65rem', fontWeight: 600, padding: '2px 8px', borderRadius: 3,
                    background: dualScores.average >= 90 ? '#d1fae5' : dualScores.average >= 80 ? '#dbeafe' : dualScores.average >= 70 ? '#fef3c7' : '#fee2e2',
                    color: dualScores.average >= 90 ? '#065f46' : dualScores.average >= 80 ? '#1e40af' : dualScores.average >= 70 ? '#92400e' : '#991b1b',
                  }}>
                    {dualScores.rating}
                  </div>
                )}
              </div>

              {/* Scores */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 20, alignItems: 'flex-end', marginBottom: 16 }}>
                {dualScores.gpt && (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.4rem', fontWeight: 300, color: 'var(--text)' }}>{dualScores.gpt.overall_raw || dualScores.gpt.overall}</div>
                    <div style={{ fontSize: '0.6rem', color: 'var(--text-mid)' }}>GPT</div>
                  </div>
                )}
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '2.2rem', fontWeight: 300, color: 'var(--text)' }}>{dualScores.average}</div>
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-mid)' }}>CONSENSUS</div>
                </div>
                {dualScores.claude && (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.4rem', fontWeight: 300, color: 'var(--text)' }}>{dualScores.claude.overall_raw || dualScores.claude.overall}</div>
                    <div style={{ fontSize: '0.6rem', color: 'var(--text-mid)' }}>Claude</div>
                  </div>
                )}
                {dualScores.gemini && (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.4rem', fontWeight: 300, color: 'var(--text)' }}>{dualScores.gemini.overall_raw || dualScores.gemini.overall}</div>
                    <div style={{ fontSize: '0.6rem', color: 'var(--text-mid)' }}>Gemini</div>
                  </div>
                )}
              </div>

              {dualScores.flagged && (
                <div style={{ fontSize: '0.78rem', color: '#b45309', textAlign: 'center', marginBottom: 12 }}>
                  Graders disagree by {dualScores.disagreement} points — review evidence
                </div>
              )}

              {/* Dimension scores from consensus grader */}
              {(() => {
                const best = dualScores.claude || dualScores.gpt || dualScores.gemini;
                if (!best?.dimensions) return null;
                const dims = Object.entries(best.dimensions).filter(([,v]) => v?.score != null);
                if (!dims.length) return null;
                return (
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8 }}>
                      {dims.map(([key, val]) => (
                        <div key={key} style={{ textAlign: 'center', padding: '6px 0' }}>
                          <div style={{ fontSize: '1.1rem', fontWeight: 300, color: val.score >= 8 ? '#065f46' : val.score >= 6 ? 'var(--text)' : '#991b1b' }}>{val.score}</div>
                          <div style={{ fontSize: '0.55rem', color: 'var(--text-mid)', textTransform: 'capitalize' }}>{key.replace('_', ' ')}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Strengths */}
              {(() => {
                const best = dualScores.claude || dualScores.gpt || dualScores.gemini;
                if (!best?.strengths?.length) return null;
                return (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>Strengths</div>
                    {best.strengths.slice(0, 2).map((s, i) => (
                      <div key={i} style={{ fontSize: '0.8rem', color: 'var(--text)', marginBottom: 2 }}>• {typeof s === 'string' ? s : s.description || s.text || JSON.stringify(s)}</div>
                    ))}
                  </div>
                );
              })()}

              {/* Improvement priorities */}
              {(() => {
                const best = dualScores.claude || dualScores.gpt || dualScores.gemini;
                const priorities = best?.improvement_priorities || best?.weaknesses;
                if (!priorities?.length) return null;
                return (
                  <div>
                    <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>Improvement priorities</div>
                    {priorities.slice(0, 3).map((p, i) => (
                      <div key={i} style={{ fontSize: '0.8rem', color: 'var(--text)', marginBottom: 2 }}>• {typeof p === 'string' ? p : p.description || p.behavior || JSON.stringify(p)}</div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Transcript toggle + export */}
          <div style={{ width: '100%', marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <button onClick={() => setShowTranscript(!showTranscript)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.8rem',
                  color: 'var(--text-mid)', padding: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ transform: showTranscript ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s', display: 'inline-block' }}>&#9662;</span>
                {showTranscript ? 'Hide transcript' : 'Show full transcript'}
              </button>
              {transcriptRef.current.length > 0 && (
                <button onClick={exportTranscript}
                  style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 6,
                    cursor: 'pointer', fontSize: '0.75rem', color: 'var(--text-mid)', padding: '4px 12px' }}>
                  {copied ? 'Copied!' : 'Copy transcript'}
                </button>
              )}
            </div>

            {showTranscript && (
              <div style={{ display: 'grid', gap: 8, maxHeight: 400, overflowY: 'auto' }}>
                {transcriptRef.current.map((msg, i) => (
                  <div key={i} style={{
                    padding: '8px 12px', borderRadius: 8,
                    background: msg.role === 'assistant' ? 'var(--accent)' : 'var(--bg)',
                    border: msg.role === 'user' ? '1px solid var(--border)' : 'none',
                  }}>
                    <div style={{ fontSize: '0.6rem', fontWeight: 600, letterSpacing: '1px',
                      textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 4 }}>
                      {msg.role === 'assistant' ? 'Coach' : 'You'}
                    </div>
                    <div style={{ fontSize: '0.82rem', lineHeight: 1.5, color: 'var(--text)' }}>
                      {msg.content || msg.text}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick quality review */}
          {!qualitySaved && transcriptRef.current.length > 0 && (
            <div style={{
              width: '100%', marginBottom: 24, padding: '20px',
              background: 'var(--card-bg, #f7f5f0)', borderRadius: 12,
            }}>
              <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
                textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 16 }}>
                Quick review
              </div>

              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text)', marginBottom: 8 }}>
                  Was this session helpful?
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {[true, false].map(v => (
                    <button key={String(v)} onClick={() => setQuality(q => ({ ...q, helpful: v }))}
                      style={{
                        padding: '6px 16px', fontSize: '0.78rem', borderRadius: 4, cursor: 'pointer',
                        border: quality.helpful === v ? '2px solid var(--text)' : '1px solid var(--border)',
                        background: quality.helpful === v ? 'var(--text)' : 'transparent',
                        color: quality.helpful === v ? 'var(--bg)' : 'var(--text)',
                      }}>
                      {v ? 'Yes' : 'Not really'}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text)', marginBottom: 8 }}>
                  Any commitment or action from this session?
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input type="text" value={quality.commitment}
                    onChange={e => setQuality(q => ({ ...q, commitment: e.target.value }))}
                    placeholder="e.g., Try expressing interest directly this week"
                    style={{
                      flex: 1, padding: '8px 12px', fontSize: '0.82rem',
                      border: '1px solid var(--border)', borderRadius: 6,
                      background: 'var(--bg)', color: 'var(--text)',
                    }}
                  />
                  <button onClick={() => startDictation('commitment')}
                    style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 6,
                      cursor: 'pointer', padding: '8px 10px', fontSize: '0.9rem', color: 'var(--text-mid)' }}
                    title="Speak to type">
                    🎤
                  </button>
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text)', marginBottom: 8 }}>
                  Key insight or discovery?
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input type="text" value={quality.insight}
                    onChange={e => setQuality(q => ({ ...q, insight: e.target.value }))}
                    placeholder="e.g., I equate busyness with worthwhile effort"
                    style={{
                      flex: 1, padding: '8px 12px', fontSize: '0.82rem',
                      border: '1px solid var(--border)', borderRadius: 6,
                      background: 'var(--bg)', color: 'var(--text)',
                    }}
                  />
                  <button onClick={() => startDictation('insight')}
                    style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 6,
                      cursor: 'pointer', padding: '8px 10px', fontSize: '0.9rem', color: 'var(--text-mid)' }}
                    title="Speak to type">
                    🎤
                  </button>
                </div>
              </div>

              <button onClick={saveQuality}
                style={{
                  padding: '8px 20px', fontSize: '0.78rem', borderRadius: 4,
                  background: 'var(--text)', color: 'var(--bg)',
                  border: 'none', cursor: 'pointer',
                }}>
                Save
              </button>
            </div>
          )}

          {qualitySaved && (
            <div style={{ fontSize: '0.82rem', color: 'var(--success)', marginBottom: 16 }}>
              Review saved ✓
            </div>
          )}

          <div style={{ display: 'flex', gap: 12 }}>
            <button className="btn-primary" onClick={() => navigate('/coaching')}
              style={{ padding: '14px 40px', fontSize: '0.85rem' }}>
              Back to Today
            </button>
            <button className="btn-secondary" onClick={() => navigate('/coaching/history')}
              style={{ padding: '14px 24px', fontSize: '0.85rem' }}>
              History
            </button>
          </div>
        </div>
      </Layout>
    );
  }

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

        {isSessionActive && (
          <div style={{ fontSize: '0.8rem', color: 'var(--text-mid)', marginBottom: 32 }}>
            {formatTime(elapsedTime)} · {sessionMode === 'face-to-face' ? 'Face-to-face' : 'Voice'}
          </div>
        )}

        {/* Coach identity */}
        {!isSessionActive && activeCoach && (
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem', fontWeight: 300, marginBottom: 6, color: 'var(--text)' }}>
              {activeCoach.coach_name || 'Your Coach'}
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-mid)', textTransform: 'capitalize', letterSpacing: '0.5px' }}>
              {activeCoach.coach_style || 'Transformational'} · {activeCoach.coach_intensity || 'Challenging'}
            </div>
          </div>
        )}

        {/* Session visualization — avatar or voice pulse */}
        {sessionMode === 'face-to-face' && isSessionActive && activeCoach?.avatar_id ? (
          activeCoach.avatar_provider === 'simli' ? (
            <SimliRenderer
              faceId={activeCoach.avatar_id}
              agentId="agent_3101majy0az7evc8dw6h2vcr497d"
              coachName={activeCoach.coach_name || 'Coach'}
              programName={activeCoach.name || 'Personal Mastery'}
              opening={opening}
              onReady={() => console.log('Simli avatar connected')}
              onError={(err) => { console.error('Simli error:', err); }}
              onSpeakingChange={(speaking) => {
                if (speaking) setElStatus('speaking');
                else setElStatus('listening');
              }}
              onSessionActive={() => setIsSessionActive(true)}
              onTranscriptMessage={(msg) => {
                if (msg?.text) {
                  transcriptRef.current.push({
                    role: msg.role,
                    text: msg.text,
                    timestamp: Date.now(),
                  });
                }
              }}
            />
          ) : (
            <AvatarRenderer
              personaId={activeCoach.avatar_id}
              agentId="agent_3101majy0az7evc8dw6h2vcr497d"
              coachName={activeCoach.coach_name || 'Coach'}
              programName={activeCoach.name || 'Personal Mastery'}
              onReady={() => console.log('Anam avatar connected')}
              onError={(err) => { console.error('Anam error:', err); }}
              onSpeakingChange={(speaking) => {
                if (speaking) setElStatus('speaking');
                else setElStatus('listening');
              }}
              onModeResolved={(mode) => {
                setAvatarIntegrated(mode === 'integrated');
                console.log('Avatar mode:', mode);
              }}
              onTranscriptMessage={(msg) => {
                if (msg?.text) {
                  transcriptRef.current.push({
                    role: msg.role,
                    text: msg.text,
                    timestamp: Date.now(),
                  });
                }
              }}
            />
          )
        ) : (
          <div style={{ position: 'relative', marginBottom: 40 }}>
            {/* Outer ripple ring — visible when speaking */}
            {isSessionActive && isSpeaking && (
              <div style={{
                position: 'absolute',
                top: '50%', left: '50%',
                width: isSessionActive ? 200 : 120, height: isSessionActive ? 200 : 120,
                borderRadius: '50%',
                border: '1px solid var(--accent-warm)',
                transform: 'translate(-50%, -50%)',
                animation: 'ripple 1.8s ease-out infinite',
                pointerEvents: 'none',
              }} />
            )}
            {/* Second ripple — offset timing */}
            {isSessionActive && isSpeaking && (
              <div style={{
                position: 'absolute',
                top: '50%', left: '50%',
                width: isSessionActive ? 200 : 120, height: isSessionActive ? 200 : 120,
                borderRadius: '50%',
                border: '1px solid var(--accent-warm)',
                transform: 'translate(-50%, -50%)',
                animation: 'ripple 1.8s ease-out 0.6s infinite',
                pointerEvents: 'none',
              }} />
            )}
            {/* Core orb */}
            <div style={{
              width: isSessionActive ? 180 : 120, height: isSessionActive ? 180 : 120, borderRadius: '50%',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
              background: isSessionActive
                ? isSpeaking
                  ? 'radial-gradient(circle at 40% 40%, rgba(201,169,110,0.25) 0%, rgba(201,169,110,0.08) 50%, rgba(201,169,110,0.02) 100%)'
                  : elStatus === 'thinking'
                    ? 'radial-gradient(circle at 40% 40%, rgba(184,134,11,0.15) 0%, rgba(184,134,11,0.05) 100%)'
                    : 'radial-gradient(circle at 40% 40%, rgba(74,124,89,0.18) 0%, rgba(74,124,89,0.05) 50%, rgba(74,124,89,0.01) 100%)'
                : 'radial-gradient(circle at 40% 40%, rgba(212,196,176,0.15) 0%, rgba(212,196,176,0.04) 100%)',
              border: `1.5px solid ${
                isSpeaking ? 'rgba(201,169,110,0.5)'
                : isSessionActive ? (elStatus === 'thinking' ? 'rgba(184,134,11,0.3)' : 'rgba(74,124,89,0.35)')
                : 'var(--border)'
              }`,
              animation: isSpeaking
                ? 'speakingPulse 1.5s ease-in-out infinite'
                : isSessionActive
                  ? (elStatus === 'thinking' ? 'pulse 1s ease-in-out infinite' : 'breathe 3s ease-in-out infinite')
                  : 'none',
              boxShadow: isSessionActive
                ? isSpeaking
                  ? '0 0 40px rgba(201,169,110,0.12), inset 0 0 30px rgba(201,169,110,0.06)'
                  : '0 0 30px rgba(74,124,89,0.08), inset 0 0 20px rgba(74,124,89,0.04)'
                : '0 0 20px rgba(212,196,176,0.06)',
            }}>
              <div style={{ textAlign: 'center' }}>
                {!isSessionActive && status !== 'connecting' && (
                  <>
                    <div style={{
                      fontFamily: 'var(--font-serif)', fontSize: '2rem', fontWeight: 300,
                      color: 'var(--accent-warm)', opacity: 0.8, marginBottom: 4,
                      animation: 'gentleFloat 4s ease-in-out infinite',
                    }}>
                      {(activeCoach?.coach_name || 'J')[0]}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-mid)', fontWeight: 300, letterSpacing: '1px' }}>
                      Ready
                    </div>
                  </>
                )}
                {status === 'connecting' && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', fontWeight: 300, letterSpacing: '0.5px' }}>
                    Connecting…
                  </div>
                )}
                {isSessionActive && isSpeaking && (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{
                      fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 300,
                      color: 'var(--accent-warm)', marginBottom: 4,
                    }}>
                      {(activeCoach?.coach_name || 'J')[0]}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text)', fontWeight: 400, letterSpacing: '0.5px' }}>
                      Speaking
                    </div>
                  </div>
                )}
                {isSessionActive && elStatus === 'thinking' && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--warning)', fontWeight: 400, letterSpacing: '0.5px' }}>
                    Thinking…
                  </div>
                )}
                {isSessionActive && !isSpeaking && elStatus !== 'thinking' && (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{
                      fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 300,
                      color: 'var(--success)', opacity: 0.7, marginBottom: 4,
                    }}>
                      {(activeCoach?.coach_name || 'J')[0]}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--success)', fontWeight: 400, letterSpacing: '0.5px' }}>
                      Listening
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Interim transcript */}
        {isSessionActive && interimText && !isSpeaking && (
          <div style={{ fontSize: '0.82rem', color: 'var(--text-mid)', fontStyle: 'italic', marginBottom: 24, maxWidth: 400, textAlign: 'center' }}>
            "{interimText.trim()}"
          </div>
        )}

        {/* Session mode selector + controls */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
          {!isSessionActive && status !== 'connecting' && (
            <>
              <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '2px', textTransform: 'uppercase', color: 'var(--text-mid)' }}>
                Choose your experience
              </div>
              <div style={{ display: 'flex', gap: 12 }}>
                {[
                  { mode: 'face-to-face', label: 'Face-to-face', desc: activeCoach?.avatar_id ? 'Live interactive video' : 'Experimental', disabled: false },
                  { mode: 'voice', label: 'Voice', desc: 'Natural conversation', disabled: false },
                  { mode: 'text', label: 'Text', desc: 'Written coaching', disabled: false },
                ].map(opt => (
                  <button
                    key={opt.mode}
                    onClick={() => {
                      if (opt.mode === 'text') {
                        navigate(`/coaching/chat?${new URLSearchParams({ type: sessionType || 'open', opening: opening || '', title: sessionTitle || '', duration: duration || 'standard' }).toString()}`);
                      } else {
                        setSessionMode(opt.mode);
                      }
                    }}
                    disabled={opt.disabled}
                    style={{
                      padding: '16px 20px', minWidth: 140, borderRadius: 8,
                      cursor: opt.disabled ? 'default' : 'pointer',
                      border: sessionMode === opt.mode && !opt.disabled ? '2px solid var(--text)' : '1px solid var(--border)',
                      background: sessionMode === opt.mode && !opt.disabled ? 'rgba(26,28,30,0.04)' : 'transparent',
                      opacity: opt.disabled ? 0.4 : 1,
                      textAlign: 'center',
                      fontFamily: 'var(--font-sans)',
                    }}
                  >
                    <div style={{ fontSize: '0.82rem', fontWeight: 500, marginBottom: 4, color: 'var(--text)' }}>{opt.label}</div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-mid)' }}>
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: 16 }}>
            {!isSessionActive ? (
              <button className="btn-primary" onClick={startSession}
                style={{ padding: '14px 40px', fontSize: '0.85rem' }}>
                Start session
              </button>
            ) : (
              <button className="btn-secondary" onClick={endSession}
                style={{ padding: '14px 40px', fontSize: '0.85rem' }}>
                End session
              </button>
            )}

            {!isSessionActive && (
              <button className="btn-secondary" onClick={() => navigate('/coaching')}
                style={{ padding: '14px 24px', fontSize: '0.85rem' }}>
                Back
              </button>
            )}
          </div>
        </div>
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
