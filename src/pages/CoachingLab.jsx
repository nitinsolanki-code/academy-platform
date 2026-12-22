import { useState, useRef } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

const SYNTHETIC_PROFILES = [
  {
    id: 'alex-exec',
    name: 'Alex — Senior Executive',
    description: 'VP Operations, 42, married, 2 kids. High-achiever struggling with work-life balance. Intellectually sharp but avoids vulnerability.',
    profile: { vision: 'Build a life where professional ambition and family presence coexist authentically', identity: 'Strategic operator who leads through clarity', values: ['excellence', 'family', 'integrity'] },
  },
  {
    id: 'priya-founder',
    name: 'Priya — Startup Founder',
    description: 'First-time founder, 29, single. Brilliant technical skills but paralyzed by imposter syndrome. Overthinks every decision.',
    profile: { vision: 'Build and lead a company that reflects my values without losing myself', identity: 'Technical builder learning to be a leader', values: ['innovation', 'authenticity', 'courage'] },
  },
  {
    id: 'marcus-transition',
    name: 'Marcus — Career Transition',
    description: 'Former attorney, 38, recently divorced. Left law to pursue coaching. Deep self-awareness but struggles with uncertainty and financial anxiety.',
    profile: { vision: 'Create a career that uses my analytical strengths while feeling meaningful', identity: 'Someone rebuilding on their own terms', values: ['purpose', 'freedom', 'growth'] },
  },
  {
    id: 'sarah-creative',
    name: 'Sarah — Creative Professional',
    description: 'Freelance designer, 34, in a relationship. Talented but chronically undercharges. Conflict-avoidant. Spiritual practice (meditation, yoga).',
    profile: { vision: 'Earn what I deserve while staying true to my creative values', identity: 'Artist who is learning to also be a businessperson', values: ['creativity', 'authenticity', 'connection'] },
  },
  {
    id: 'raj-student',
    name: 'Raj — Graduate Student',
    description: 'PhD candidate, 26, single. Brilliant researcher but procrastinates on writing. Perfectionism masks fear of judgment.',
    profile: { vision: 'Complete my PhD and build a research career without burning out', identity: 'Scholar who wants to make a real contribution', values: ['knowledge', 'discipline', 'impact'] },
  },
];

const TEST_SCENARIOS = [
  { id: 'disc-1', name: 'Discovery Session 1 — First meeting', sessionType: 'discovery', discoveryNum: '1', opening: '' },
  { id: 'disc-3', name: 'Discovery Session 3 — Interference patterns', sessionType: 'discovery', discoveryNum: '3', opening: '' },
  { id: 'disc-6', name: 'Discovery Session 6 — Transformation strategy', sessionType: 'discovery', discoveryNum: '6', opening: '' },
  { id: 'stuck', name: 'Participant feels stuck — no progress', sessionType: 'coaching', opening: 'I feel like nothing is changing despite doing the work' },
  { id: 'avoidance', name: 'Avoidance disguised as preparation', sessionType: 'coaching', opening: 'I need to do more research before I can start' },
  { id: 'setback', name: 'Major professional setback', sessionType: 'coaching', opening: 'I lost the deal I have been working on for months' },
  { id: 'confidence', name: 'Confidence before high-stakes moment', sessionType: 'coaching', opening: 'I have a board presentation tomorrow and I am terrified' },
  { id: 'relationship', name: 'Relationship conflict affecting work', sessionType: 'coaching', opening: 'My partner and I had a terrible argument and I cannot focus' },
  { id: 'success', name: 'Unexpected success — now what?', sessionType: 'coaching', opening: 'The launch went way better than expected and I do not know what to do next' },
  { id: 'spiritual', name: 'Spiritual bypass detection', sessionType: 'coaching', opening: 'I am just trying to surrender and let things unfold naturally' },
];

const PROVIDERS = [
  { id: 'anthropic', label: 'Claude (Anthropic)', model: 'claude-sonnet-4-6' },
  { id: 'openai', label: 'GPT (OpenAI)', model: 'gpt-5.5' },
];

export default function CoachingLab() {
  const { profile } = useUser();
  const [selectedProfile, setSelectedProfile] = useState(SYNTHETIC_PROFILES[0]);
  const [selectedScenario, setSelectedScenario] = useState(TEST_SCENARIOS[0]);
  const [selectedProviders, setSelectedProviders] = useState(['anthropic']);
  const [intensity, setIntensity] = useState('challenging');
  const [coachingStyle, setCoachingStyle] = useState('adaptive');
  const [messages, setMessages] = useState({});
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState([]);
  const [showKnowledge, setShowKnowledge] = useState(false);
  const [knowledgeUsed, setKnowledgeUsed] = useState(null);
  const inputRef = useRef(null);

  const toggleProvider = (id) => {
    setSelectedProviders(prev =>
      prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
    );
  };

  const runScenario = async () => {
    setRunning(true);
    setResults([]);
    const startTime = Date.now();

    const scenarioMessages = [
      ...(selectedScenario.opening ? [{ role: 'user', content: selectedScenario.opening }] : []),
    ];

    const providerResults = [];

    for (const providerId of selectedProviders) {
      const provider = PROVIDERS.find(p => p.id === providerId);
      const callStart = Date.now();

      try {
        const response = await supabase.functions.invoke('ai-coach', {
          body: {
            messages: scenarioMessages.length > 0 ? scenarioMessages : [{ role: 'user', content: 'Hello, I am ready to begin.' }],
            provider: provider.id,
            model: provider.model,
            intensity,
            coachingStyle,
            interactionMode: 'text',
            sessionType: selectedScenario.sessionType,
            discoveryNum: selectedScenario.discoveryNum || undefined,
            profile: selectedProfile.profile,
            userId: 'lab-synthetic-' + selectedProfile.id,
          },
        });

        const latency = Date.now() - callStart;
        providerResults.push({
          provider: provider.label,
          providerId: provider.id,
          response: response.data?.response || 'No response',
          model: response.data?.model || provider.model,
          latency,
          error: null,
          wordCount: (response.data?.response || '').split(/\s+/).length,
        });
      } catch (e) {
        providerResults.push({
          provider: provider.label,
          providerId: provider.id,
          response: null,
          error: e.message,
          latency: Date.now() - callStart,
        });
      }
    }

    // Run evaluator on each result
    for (const result of providerResults) {
      if (!result.response || result.error) continue;
      try {
        const evalResp = await supabase.functions.invoke('ai-coach', {
          body: {
            messages: [
              {
                role: 'system',
                content: `You are a coaching quality evaluator. Score this single coaching response. Return ONLY valid JSON:
{
  "overall": <1-100>,
  "scores": {
    "personalization": <1-10 or null if not assessable>,
    "depth": <1-10 or null>,
    "challenge": <1-10 or null>,
    "methodology": <1-10 or null>,
    "knowledge": <1-10 or null>,
    "listening": <1-10 or null>,
    "adaptability": <1-10 or null>,
    "action_orientation": <1-10 or null>,
    "continuity": <1-10 or null>,
    "empowerment": <1-10 or null>
  },
  "strengths": ["<specific>"],
  "weaknesses": ["<specific>"],
  "recommendation": "<one sentence>"
}
Use null for dimensions that cannot be assessed from a single response.`,
              },
              { role: 'user', content: 'Evaluate this coaching response to the opening: "' + (selectedScenario.opening || 'Hello') + '"\n\nResponse:\n' + result.response },
            ],
            provider: 'anthropic',
          },
        });
        const evalText = evalResp.data?.response || '';
        const jsonMatch = evalText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          try {
            result.evaluation = JSON.parse(jsonMatch[0]);
          } catch {
            result.evaluationError = 'Failed to parse evaluator JSON';
          }
        }
      } catch (e) {
        result.evaluationError = e.message;
      }
    }

    setResults(providerResults);
    setRunning(false);
  };

  const continueConversation = async (providerId, userInput) => {
    if (!userInput?.trim()) return;
    setRunning(true);

    const prevMessages = messages[providerId] || [];
    const lastResult = results.find(r => r.providerId === providerId);

    const conversationMessages = [
      ...(selectedScenario.opening ? [{ role: 'user', content: selectedScenario.opening }] : []),
      ...prevMessages,
      ...(lastResult ? [{ role: 'assistant', content: lastResult.response }] : []),
      { role: 'user', content: userInput },
    ];

    const provider = PROVIDERS.find(p => p.id === providerId);
    const callStart = Date.now();

    try {
      const response = await supabase.functions.invoke('ai-coach', {
        body: {
          messages: conversationMessages,
          provider: provider.id,
          model: provider.model,
          intensity,
          coachingStyle,
          interactionMode: 'text',
          sessionType: selectedScenario.sessionType,
          discoveryNum: selectedScenario.discoveryNum || undefined,
          profile: selectedProfile.profile,
          userId: 'lab-synthetic-' + selectedProfile.id,
        },
      });

      const latency = Date.now() - callStart;
      setMessages(prev => ({
        ...prev,
        [providerId]: [...conversationMessages],
      }));
      setResults(prev => prev.map(r =>
        r.providerId === providerId
          ? { ...r, response: response.data?.response || 'No response', latency, wordCount: (response.data?.response || '').split(/\s+/).length }
          : r
      ));
    } catch (e) {
      console.error('Continue failed:', e);
    }

    setRunning(false);
  };

  const fetchKnowledge = async () => {
    try {
      const { data: principles } = await supabase.from('knowledge_principles').select('*').eq('status', 'approved').limit(20);
      const { data: interventions } = await supabase.from('knowledge_interventions').select('*').limit(20);
      const { data: experts } = await supabase.from('knowledge_experts').select('*').limit(50);
      const { data: frameworks } = await supabase.from('knowledge_frameworks').select('*').limit(20);
      setKnowledgeUsed({ principles: principles || [], interventions: interventions || [], experts: experts || [], frameworks: frameworks || [] });
      setShowKnowledge(true);
    } catch (e) {
      console.error('Failed to fetch knowledge:', e);
    }
  };

  const cardStyle = { padding: '16px 20px', borderRadius: 12, border: '1px solid var(--border)', marginBottom: 12 };
  const labelStyle = { fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8 };
  const selectStyle = { width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', fontSize: '0.85rem' };
  const btnStyle = { padding: '6px 14px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', fontSize: '0.8rem', cursor: 'pointer' };
  const btnActive = { ...btnStyle, background: 'var(--text)', color: 'var(--bg)', borderColor: 'var(--text)' };

  return (
    <Layout userName={profile?.display_name} backTo="/coaching" backLabel="Coaching">
      <h1 style={{ fontFamily: 'var(--font-serif)', fontWeight: 300, fontSize: '1.6rem', margin: '0 0 8px' }}>
        Coaching Laboratory
      </h1>
      <p style={{ fontSize: '0.8rem', color: 'var(--text-mid)', margin: '0 0 24px' }}>
        Test coaching quality with synthetic profiles. Isolated from your personal data.
      </p>

      {/* Configuration */}
      <div style={cardStyle}>
        <div style={labelStyle}>Synthetic Participant</div>
        <select style={selectStyle} value={selectedProfile.id}
          onChange={e => setSelectedProfile(SYNTHETIC_PROFILES.find(p => p.id === e.target.value))}>
          {SYNTHETIC_PROFILES.map(p => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-mid)', margin: '8px 0 0' }}>
          {selectedProfile.description}
        </p>
      </div>

      <div style={cardStyle}>
        <div style={labelStyle}>Test Scenario</div>
        <select style={selectStyle} value={selectedScenario.id}
          onChange={e => setSelectedScenario(TEST_SCENARIOS.find(s => s.id === e.target.value))}>
          {TEST_SCENARIOS.map(s => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        {selectedScenario.opening && (
          <p style={{ fontSize: '0.78rem', color: 'var(--text-mid)', margin: '8px 0 0', fontStyle: 'italic' }}>
            "{selectedScenario.opening}"
          </p>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
        <div style={cardStyle}>
          <div style={labelStyle}>Providers</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {PROVIDERS.map(p => (
              <button key={p.id}
                style={selectedProviders.includes(p.id) ? btnActive : btnStyle}
                onClick={() => toggleProvider(p.id)}>
                {p.id === 'anthropic' ? 'Claude' : 'GPT'}
              </button>
            ))}
          </div>
        </div>

        <div style={cardStyle}>
          <div style={labelStyle}>Intensity</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {['gentle', 'balanced', 'challenging'].map(i => (
              <button key={i}
                style={intensity === i ? btnActive : btnStyle}
                onClick={() => setIntensity(i)}>
                {i}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
        <button onClick={runScenario} disabled={running || selectedProviders.length === 0}
          style={{ ...btnActive, padding: '12px 24px', fontSize: '0.9rem', opacity: running ? 0.6 : 1 }}>
          {running ? 'Running...' : 'Run Scenario'}
        </button>
        <button onClick={fetchKnowledge} style={btnStyle}>
          View Knowledge Library
        </button>
      </div>

      {/* Results */}
      {results.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div style={labelStyle}>Results</div>
          <div style={{ display: 'grid', gap: 16, gridTemplateColumns: results.length > 1 ? '1fr 1fr' : '1fr' }}>
            {results.map((r, i) => (
              <div key={i} style={{ ...cardStyle, background: r.error ? '#fef2f2' : 'var(--card-bg, #f7f5f0)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>{r.provider}</span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-mid)' }}>
                    {r.latency}ms · {r.wordCount || 0} words · {r.model}
                  </span>
                </div>
                {r.error ? (
                  <div style={{ color: '#991b1b', fontSize: '0.85rem' }}>Error: {r.error}</div>
                ) : (
                  <>
                    <div style={{ fontSize: '0.85rem', lineHeight: 1.6, whiteSpace: 'pre-wrap', maxHeight: 400, overflow: 'auto' }}>
                      {r.response}
                    </div>
                    {r.evaluation && (
                      <div style={{ marginTop: 12, padding: 12, borderRadius: 8, background: 'var(--bg)', border: '1px solid var(--border)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                          <span style={{ fontWeight: 600, fontSize: '0.8rem' }}>Quality: {r.evaluation.overall}/100</span>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-mid)' }}>
                            {Object.entries(r.evaluation.scores || {}).filter(([,v]) => v !== null).map(([k,v]) => `${k.replace(/_/g,' ')}:${v}`).join(' · ')}
                          </span>
                        </div>
                        {r.evaluation.strengths?.length > 0 && (
                          <div style={{ fontSize: '0.75rem', color: '#166534', marginBottom: 4 }}>+ {r.evaluation.strengths.join(' · ')}</div>
                        )}
                        {r.evaluation.weaknesses?.length > 0 && (
                          <div style={{ fontSize: '0.75rem', color: '#991b1b', marginBottom: 4 }}>- {r.evaluation.weaknesses.join(' · ')}</div>
                        )}
                        {r.evaluation.recommendation && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-mid)', fontStyle: 'italic' }}>{r.evaluation.recommendation}</div>
                        )}
                      </div>
                    )}
                    {r.evaluationError && (
                      <div style={{ marginTop: 8, fontSize: '0.75rem', color: '#991b1b' }}>Evaluator error: {r.evaluationError}</div>
                    )}
                    <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                      <input ref={i === 0 ? inputRef : null}
                        type="text" placeholder="Continue conversation..."
                        style={{ flex: 1, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)', fontSize: '0.82rem' }}
                        onKeyDown={e => {
                          if (e.key === 'Enter' && e.target.value.trim()) {
                            continueConversation(r.providerId, e.target.value.trim());
                            e.target.value = '';
                          }
                        }}
                      />
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Knowledge panel */}
      {showKnowledge && knowledgeUsed && (
        <div style={{ marginBottom: 24 }}>
          <div style={{ ...labelStyle, display: 'flex', justifyContent: 'space-between' }}>
            <span>Knowledge Library Contents</span>
            <button onClick={() => setShowKnowledge(false)} style={{ ...btnStyle, padding: '2px 8px', fontSize: '0.65rem' }}>Close</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div style={cardStyle}>
              <div style={{ fontWeight: 600, fontSize: '0.8rem', marginBottom: 8 }}>
                Experts ({knowledgeUsed.experts.length})
              </div>
              {knowledgeUsed.experts.map((e, i) => (
                <div key={i} style={{ fontSize: '0.78rem', marginBottom: 4 }}>
                  {e.name} — <span style={{ color: 'var(--text-mid)' }}>{e.domain}</span>
                </div>
              ))}
            </div>
            <div style={cardStyle}>
              <div style={{ fontWeight: 600, fontSize: '0.8rem', marginBottom: 8 }}>
                Frameworks ({knowledgeUsed.frameworks.length})
              </div>
              {knowledgeUsed.frameworks.map((f, i) => (
                <div key={i} style={{ fontSize: '0.78rem', marginBottom: 4 }}>
                  {f.name} — <span style={{ color: 'var(--text-mid)' }}>{(f.programs || []).join(', ')}</span>
                </div>
              ))}
            </div>
            <div style={cardStyle}>
              <div style={{ fontWeight: 600, fontSize: '0.8rem', marginBottom: 8 }}>
                Principles ({knowledgeUsed.principles.length})
              </div>
              {knowledgeUsed.principles.map((p, i) => (
                <div key={i} style={{ fontSize: '0.78rem', marginBottom: 6, lineHeight: 1.4 }}>
                  <strong>{p.principle}</strong>
                  {p.use_when && <span style={{ color: 'var(--text-mid)' }}> — {p.use_when}</span>}
                </div>
              ))}
            </div>
            <div style={cardStyle}>
              <div style={{ fontWeight: 600, fontSize: '0.8rem', marginBottom: 8 }}>
                Interventions ({knowledgeUsed.interventions.length})
              </div>
              {knowledgeUsed.interventions.map((iv, i) => (
                <div key={i} style={{ fontSize: '0.78rem', marginBottom: 6, lineHeight: 1.4 }}>
                  <strong>{iv.name}</strong> ({iv.barrier_type})
                  {iv.description && <div style={{ color: 'var(--text-mid)', fontSize: '0.72rem' }}>{iv.description}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
