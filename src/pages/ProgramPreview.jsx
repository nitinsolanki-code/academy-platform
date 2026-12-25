import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../services/supabase';
import { useUser } from '../hooks/useUser';

const PROGRAM_CONTENT = {
  'personal-mastery': {
    title: 'Personal Mastery',
    subtitle: 'Identity · Self-belief · Awareness · Agency · Resilience',
    duration: '12 weeks + ongoing integration',
    methodology: 'The Inner Game (Gallwey), ACT (Russ Harris), Self-Efficacy Theory (Bandura), Identity-Based Habits (Clear), PLAY Framework',
    description: 'The foundation program. Develops self-awareness, challenges limiting beliefs, builds evidence-based confidence, and closes the gap between what you know and how you act.',
    objectives: [
      'Identify and reduce internal interference (Self 1 vs Self 2)',
      'Build self-efficacy through mastery experiences, not affirmation',
      'Develop psychological flexibility — act on values despite difficult thoughts',
      'Close the knowing-doing gap through structured behavioral experiments',
      'Establish a personal operating model that evolves with coaching',
    ],
    weeklyStructure: 'Mon: Deep development (30-45 min) · Wed: Application and accountability (10-15 min) · Fri: Weekly review (20-30 min)',
    exercises: [
      'The 48-Hour Experiment — test a decision through action instead of analysis',
      'The Evidence Journal — document capability through real actions, not affirmation',
      'The Pattern Recognition Log — catch unhelpful patterns while they happen',
      'The Lived Values Test — compare stated values to actual behavior',
      'Structured Weekly Reflection — what you respect yourself for, patterns, priorities',
    ],
    experts: ['Timothy Gallwey', 'Russ Harris', 'Albert Bandura', 'Martin Seligman', 'James Clear', 'BJ Fogg', 'Carol Dweck', 'Kristin Neff', 'Steven Pressfield'],
    outcomes: 'You recognize unhelpful patterns in real time. You act despite uncertainty. You build confidence from evidence, not motivation. You stop confusing busyness with progress.',
  },
  'executive-business': {
    title: 'Executive & Business Mastery',
    subtitle: 'Leadership · Partnerships · Execution · Commercial Results',
    duration: '12 weeks',
    methodology: 'Essentialism (McKeown), Customer Discovery (Blank), Thinking in Bets (Duke), Strategic Coach (Sullivan), Principles (Dalio)',
    description: 'Transforms how you approach business — from building infrastructure to generating commercial results. Focuses on execution, partnerships, and disciplined prioritization.',
    objectives: [
      'Shift time allocation from infrastructure to revenue-generating activity',
      'Develop partnership-led growth instead of solo execution',
      'Make faster decisions with imperfect information',
      'Distinguish legitimate preparation from avoidance',
      'Complete important initiatives before starting new ones',
    ],
    weeklyStructure: 'Applied through situational coaching when business challenges arise',
    exercises: [
      'The Revenue-Generating Activity Test — audit time allocation weekly',
      'The Good-Enough Decision — 24-hour decision timer on non-critical choices',
      'The 48-Hour Experiment — contact a partner before building another feature',
      'Commercial Execution Sprint — one outbound action daily for 5 days',
    ],
    experts: ['Peter Drucker', 'Jim Collins', 'Marshall Goldsmith', 'Greg McKeown', 'Annie Duke', 'Alex Hormozi', 'Steve Blank', 'Dan Sullivan', 'Ray Dalio'],
    outcomes: 'You spend more time on customers and partnerships than platforms. You make decisions faster. You finish what you start.',
  },
  'dating-relationships': {
    title: 'Dating & Relationship Mastery',
    subtitle: 'Confidence · Connection · Authenticity · Partnership',
    duration: '12 weeks',
    methodology: 'Gottman Method, Attachment Theory (Levine), NVC (Rosenberg), Authenticity (Manson)',
    description: 'Builds confidence in initiating and developing authentic relationships. Not about techniques — about becoming someone who expresses interest naturally and respects outcomes.',
    objectives: [
      'Express interest confidently without attachment to outcome',
      'Tolerate uncertainty and ambiguity in early-stage interactions',
      'Recognize compatibility signals vs pursuing validation',
      'Develop authentic communication habits',
      'Build self-trust in relationship decisions',
    ],
    weeklyStructure: 'Applied through situational coaching when relationship situations arise',
    exercises: [
      'Comfortable with No — systematic desensitization to rejection',
      'The Authenticity Practice — express one genuine opinion daily without editing',
      'Attachment Style Awareness — recognize anxious/avoidant patterns in real time',
      'The Connection Experiment — initiate one meaningful conversation with a stranger weekly',
    ],
    experts: ['John Gottman', 'Sue Johnson', 'Esther Perel', 'Amir Levine', 'Mark Manson'],
    outcomes: 'You confidently initiate connections. You handle ambiguity without overthinking. You recognize and pursue genuine compatibility.',
  },
  'spiritual-mastery': {
    title: 'Spiritual Mastery',
    subtitle: 'Presence · Surrender · Acceptance · Fulfillment',
    duration: 'Ongoing',
    methodology: 'The Untethered Soul (Singer), Stoic Philosophy (Aurelius, Epictetus), Mindfulness (Kabat-Zinn), Bhagavad Gita',
    description: 'Applies spiritual philosophy to daily life. The challenge is not understanding these principles — you already do. It is living them consistently, especially under pressure.',
    objectives: [
      'Distinguish genuine acceptance from spiritual bypass',
      'Practice presence during difficult situations, not just meditation',
      'Release the need to control outcomes without becoming passive',
      'Develop composure that strengthens rather than replaces action',
      'Integrate spiritual understanding with practical ambition',
    ],
    weeklyStructure: 'Woven into all other programs as a foundational lens',
    exercises: [
      'Intentional Non-Control Practice — release one situation daily',
      'The Observer Practice — watch thoughts without engaging for 5 minutes',
      'Stoic Evening Review — what was in my control today, what was not',
      'The Surrender Experiment — let one outcome unfold without managing it',
    ],
    experts: ['Michael Singer', 'David Ghiyam', 'Eckhart Tolle', 'Marcus Aurelius', 'Epictetus', 'Viktor Frankl', 'Jon Kabat-Zinn'],
    outcomes: 'You maintain composure under pressure. You act from clarity, not anxiety. You hold ambition and acceptance simultaneously.',
  },
  'communication-influence': {
    title: 'Communication & Influence',
    subtitle: 'Charisma · Persuasion · Negotiation · Storytelling',
    duration: '8 weeks',
    methodology: 'Tactical Empathy (Voss), Ethical Persuasion (Cialdini), NVC (Rosenberg)',
    description: 'Develops the ability to communicate with impact in business, relationships, and high-stakes conversations.',
    objectives: [
      'Master calibrated questions and tactical empathy',
      'Develop compelling narratives for business proposals',
      'Navigate difficult conversations without damaging relationships',
      'Build rapport quickly and authentically',
    ],
    exercises: ['Mirror and label practice', 'The accusation audit', 'Calibrated question design', 'Storytelling structure for pitches'],
    experts: ['Chris Voss', 'Robert Cialdini', 'Dale Carnegie', 'Marshall Rosenberg'],
    outcomes: 'You communicate with clarity and impact. You negotiate effectively. You handle conflict constructively.',
  },
  'financial-entrepreneurship': {
    title: 'Financial Mindset & Entrepreneurship',
    subtitle: 'Risk · Wealth Psychology · Opportunity · Decision Quality',
    duration: '8 weeks',
    methodology: 'Psychology of Money (Housel), Thinking Fast and Slow (Kahneman), Quit (Duke)',
    description: 'Addresses the psychological dimensions of financial decisions — cognitive biases, risk tolerance, and the relationship between money and self-worth.',
    objectives: [
      'Separate financial decisions from identity and self-worth',
      'Recognize cognitive biases in investment and business decisions',
      'Develop a healthy relationship with risk and uncertainty',
      'Make financial decisions from clarity, not anxiety',
    ],
    exercises: ['Pre-mortem analysis for financial decisions', 'Cognitive bias journal', 'Risk tolerance calibration'],
    experts: ['Morgan Housel', 'Daniel Kahneman', 'Annie Duke', 'Clayton Christensen'],
    outcomes: 'You make financial decisions from strategy, not emotion. You distinguish real risk from perceived risk.',
  },
  'mental-performance': {
    title: 'Mental Performance',
    subtitle: 'Focus · Composure · Flow · Competition',
    duration: '8 weeks',
    methodology: 'The Inner Game (Gallwey), Flow (Csikszentmihalyi), Deliberate Practice (Ericsson), WOOP (Oettingen)',
    description: 'Applies performance psychology to tennis, business, and any domain requiring sustained focus under pressure.',
    objectives: [
      'Reduce Self 1 interference during performance',
      'Develop pre-performance and between-point reset routines',
      'Access flow states more consistently',
      'Separate performance evaluation from identity',
    ],
    exercises: ['Between-Point Reset routine', 'The Inner Game Awareness Exercise', 'Deliberate Practice session design', 'Flow trigger identification'],
    experts: ['Timothy Gallwey', 'Bob Rotella', 'Jim Afremow', 'Mihaly Csikszentmihalyi', 'Anders Ericsson'],
    outcomes: 'You perform with less interference. You recover faster from mistakes. You access flow more often.',
  },
  'health-vitality': {
    title: 'Health & Vitality',
    subtitle: 'Energy · Recovery · Sustainable Well-being',
    duration: 'Ongoing',
    methodology: 'Evidence-based exercise science, nutrition fundamentals, recovery practices',
    description: 'Prioritizes reputable clinical guidance and evidence-supported practices over influencer claims. Knows when something requires a physician rather than a coach.',
    objectives: [
      'Establish sustainable exercise and recovery habits',
      'Develop awareness of energy management',
      'Build consistency through identity-based habits, not willpower',
      'Recognize when professional medical guidance is needed',
    ],
    exercises: ['Energy audit — when are you most/least effective?', 'Recovery protocol design', 'Movement habit stacking'],
    experts: [],
    outcomes: 'You have sustainable energy. You recover well. You exercise consistently without burnout.',
  },
};

// Program-specific discovery sessions — Personal Mastery has 6 deep sessions;
// other programs have shorter discovery aligned to their domain.
const DISCOVERY_SESSIONS_MAP = {
  'personal-mastery': [
    { num: 1, title: 'Understanding the Participant', desc: 'Explore what transformation would look like in behavior and experience.' },
    { num: 2, title: 'Identity & Self-Image', desc: 'Examine self-concept versus observable behavior.' },
    { num: 3, title: 'Potential & Internal Interference', desc: 'Separate event from interpretation; identify what gets in the way.' },
    { num: 4, title: 'Success & Failure', desc: 'How do you evaluate setbacks? What patterns emerge?' },
    { num: 5, title: 'Personal Power & Action', desc: 'What meaningful action is being avoided and why?' },
    { num: 6, title: 'Transformation Strategy', desc: 'Synthesize findings and agree on priorities going forward.' },
  ],
  'executive-business': [
    { num: 1, title: 'Leadership & Decision-Making', desc: 'Explore how you approach business decisions and what drives your leadership.' },
    { num: 2, title: 'Execution Patterns', desc: 'Identify what you prioritize, what you avoid, and where preparation becomes procrastination.' },
    { num: 3, title: 'Growth Strategy', desc: 'Define your commercial priorities and build an execution plan.' },
  ],
  'dating-relationships': [
    { num: 1, title: 'Relationship Foundations', desc: 'Explore your relationship history, patterns, and what authentic connection means to you.' },
    { num: 2, title: 'Confidence & Vulnerability', desc: 'Examine how you show up in social and romantic contexts and what holds you back.' },
    { num: 3, title: 'Connection Strategy', desc: 'Define what you want in a relationship and build a natural approach to pursuing it.' },
  ],
  'spiritual-mastery': [
    { num: 1, title: 'Spiritual Foundations', desc: 'Explore your relationship with presence, surrender, and inner peace.' },
    { num: 2, title: 'Practice & Integration', desc: 'Identify where spiritual principles strengthen or conflict with daily life.' },
  ],
  'communication-influence': [
    { num: 1, title: 'Communication Baseline', desc: 'Explore your current communication strengths, habits, and areas for growth.' },
    { num: 2, title: 'Influence Strategy', desc: 'Build your approach to persuasion, negotiation, and high-stakes conversations.' },
  ],
  'financial-entrepreneurship': [
    { num: 1, title: 'Financial Mindset', desc: 'Explore your relationship with money, risk, and financial decision-making.' },
    { num: 2, title: 'Entrepreneurial Strategy', desc: 'Identify opportunities and build a disciplined approach to wealth creation.' },
  ],
  'mental-performance': [
    { num: 1, title: 'Performance Baseline', desc: 'Assess your current focus, composure under pressure, and flow access.' },
    { num: 2, title: 'Performance Strategy', desc: 'Design routines and mental frameworks for consistent high performance.' },
  ],
  'health-vitality': [
    { num: 1, title: 'Health Foundations', desc: 'Explore your current energy, exercise, and recovery patterns.' },
    { num: 2, title: 'Vitality Strategy', desc: 'Build sustainable habits for long-term health and performance.' },
  ],
  'sales-deals': [
    { num: 1, title: 'Sales Foundations', desc: 'Explore your approach to prospecting, negotiation, and closing.' },
    { num: 2, title: 'Deal Strategy', desc: 'Identify your sales strengths and build a systematic approach to closing.' },
    { num: 3, title: 'Pipeline Mastery', desc: 'Design a repeatable process from first contact to closed deal.' },
  ],
};

// Get discovery sessions for a program, falling back to a generic set
const getDiscoverySessions = (slug, programName, dbCount) => {
  if (DISCOVERY_SESSIONS_MAP[slug]) return DISCOVERY_SESSIONS_MAP[slug];
  // Fallback: generate generic sessions based on count from DB
  const count = dbCount || 2;
  const area = programName || slug.replace(/-/g, ' ');
  const generic = [
    { num: 1, title: `Understanding Your ${area}`, desc: `Explore your starting point, goals, and what transformation looks like in ${area.toLowerCase()}.` },
    { num: 2, title: 'Patterns & Beliefs', desc: `Identify the patterns, habits, and beliefs that shape your approach to ${area.toLowerCase()}.` },
    { num: 3, title: 'Development Strategy', desc: `Synthesize findings and agree on priorities for ${area.toLowerCase()}.` },
  ];
  return generic.slice(0, count);
};

export default function ProgramPreview() {
  const { slug } = useParams();
  const { profile } = useUser();
  const navigate = useNavigate();
  const [program, setProgram] = useState(null);
  const [experts, setExperts] = useState([]);
  const [modules, setModules] = useState([]);
  const [discoveryProgress, setDiscoveryProgress] = useState(null);
  const [loaded, setLoaded] = useState(false);

  // Map database slugs to content keys (programs table uses different slugs than knowledge library)
  const SLUG_MAP = {
    'personal-mastery': 'personal-mastery',
    'executive-business': 'executive-business',
    'dating-relationships': 'dating-relationships',
    'spiritual-mastery': 'spiritual-mastery',
    'mental-performance': 'mental-performance',
    'communication-influence': 'communication-influence',
    'financial-entrepreneurship': 'financial-entrepreneurship',
    'sales-deals': 'sales-deals',
    'health-vitality': 'health-vitality',
  };
  // WS3: Map canonical slugs to knowledge library program tags
  // Experts already use canonical slugs. Principles/interventions use a mix of legacy and canonical.
  // We query with BOTH canonical and legacy slugs to find all matching knowledge.
  const KNOWLEDGE_SLUG_VARIANTS = {
    'personal-mastery': ['personal-mastery'],
    'executive-business': ['executive-business', 'business-mastery'],
    'dating-relationships': ['dating-relationships', 'dating-mastery'],
    'spiritual-mastery': ['spiritual-mastery'],
    'mental-performance': ['mental-performance'],
    'communication-influence': ['communication-influence', 'communication-mastery'],
    'financial-entrepreneurship': ['financial-entrepreneurship', 'financial-mastery'],
    'health-vitality': ['health-vitality'],
    'sales-deals': ['sales-deals', 'sales-deal-mastery'],
  };
  const content = PROGRAM_CONTENT[slug];
  const knowledgeSlugs = KNOWLEDGE_SLUG_VARIANTS[slug] || [slug];
  const knowledgeSlug = knowledgeSlugs[0]; // Primary slug for experts query

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: prog } = await supabase
        .from('coaching_programs')
        .select('*')
        .eq('user_id', user.id)
        .eq('slug', slug)
        .maybeSingle();
      setProgram(prog);

      // WS3: Load experts for this program — try all slug variants and deduplicate
      let allExps = [];
      const seenExpIds = new Set();
      for (const ks of knowledgeSlugs) {
        const { data: exps } = await supabase
          .from('knowledge_experts')
          .select('id, name, specialty, evidence_level, notes')
          .eq('user_id', user.id)
          .contains('programs', [ks]);
        (exps || []).forEach(e => {
          if (!seenExpIds.has(e.id)) { seenExpIds.add(e.id); allExps.push(e); }
        });
      }
      setExperts(allExps);

      // Load curriculum from coaching_curricula table
      // Table has: curriculum_weeks (array of {week, theme, focus}), objectives, exercises, expert_names
      // Try canonical slug first, then known aliases (e.g. sales-deals → sales-deal-mastery)
      const CURRICULA_ALIASES = {
        'sales-deals': 'sales-deal-mastery',
        'executive-business': 'business-mastery',
        'dating-relationships': 'dating-mastery',
        'communication-influence': 'communication',
        'financial-entrepreneurship': 'financial-mindset',
        'mental-performance': 'mental-performance',
      };
      const REVERSE_ALIASES = Object.fromEntries(Object.entries(CURRICULA_ALIASES).map(([k, v]) => [v, k]));
      const slugsToTry = [slug, CURRICULA_ALIASES[slug], REVERSE_ALIASES[slug]].filter(Boolean);

      let curricula = null;
      for (const trySlug of slugsToTry) {
        const { data } = await supabase
          .from('coaching_curricula')
          .select('curriculum_weeks, objectives, exercises, expert_names, outcomes')
          .eq('user_id', user.id)
          .eq('program_slug', trySlug)
          .maybeSingle();
        if (data?.curriculum_weeks?.length) { curricula = data; break; }
        if (data && !curricula) curricula = data;
      }

      if (curricula?.curriculum_weeks?.length) {
        const weeks = curricula.curriculum_weeks.map((w, i) => ({
          week_number: w.week || i + 1,
          title: w.theme || `Week ${i + 1}`,
          description: w.focus || '',
        }));
        setModules(weeks);
      } else {
        // Fallback to coaching_modules table
        const { data: mods } = await supabase
          .from('coaching_modules')
          .select('week_number, title, description, coaching_playbook')
          .eq('user_id', user.id)
          .eq('program_slug', slug)
          .order('week_number');
        setModules(mods || []);
      }

      // Load discovery progress for this program
      const { data: progress } = await supabase
        .from('coaching_progress')
        .select('discovery_completed, discovery_sessions_done')
        .eq('user_id', user.id)
        .eq('program_slug', slug)
        .maybeSingle();
      setDiscoveryProgress(progress);

      setLoaded(true);
    };
    load();
  }, [slug]);

  if (!content) {
    // No hardcoded content — render from DB data
    if (!loaded) {
      return (
        <Layout userName={profile?.display_name} backTo="/coaching/programs" backLabel="Programs">
          <div className="loading"><div className="loading-spinner" /></div>
        </Layout>
      );
    }
    if (!program) {
      return (
        <Layout userName={profile?.display_name} backTo="/coaching/programs" backLabel="Programs">
          <h1 className="page-title" style={{ fontWeight: 300 }}>Program Not Found</h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-mid)', marginBottom: 24 }}>
            This program may not be configured yet or the slug "{slug}" doesn't match any program in your account.
          </p>
          <button className="btn-secondary" onClick={() => navigate('/coaching/programs')} style={{ padding: '8px 16px', fontSize: '0.75rem' }}>
            &larr; Back to Programs
          </button>
        </Layout>
      );
    }
    return (
      <Layout userName={profile?.display_name} backTo="/coaching/programs" backLabel="Programs">
        <h1 className="page-title" style={{ fontWeight: 300, marginBottom: 4 }}>{program.name}</h1>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-mid)', marginBottom: 32 }}>{program.description}</p>
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>Program Details</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: '0.82rem' }}>
            <div><span style={{ color: 'var(--text-mid)' }}>Focus:</span> {program.focus}</div>
            <div><span style={{ color: 'var(--text-mid)' }}>Duration:</span> {program.duration_weeks ? `${program.duration_weeks} weeks` : 'Ongoing'}</div>
            <div><span style={{ color: 'var(--text-mid)' }}>Coach:</span> {program.coach_name || '—'}</div>
            <div><span style={{ color: 'var(--text-mid)' }}>Style:</span> {program.coach_style || '—'}</div>
            <div><span style={{ color: 'var(--text-mid)' }}>Discovery:</span> {program.discovery_sessions || 0} sessions</div>
            <div><span style={{ color: 'var(--text-mid)' }}>Status:</span> {program.status}</div>
          </div>
        </div>
        {/* Discovery Sessions */}
        {(() => {
          const sessions = getDiscoverySessions(slug, program?.name, program?.discovery_sessions);
          return (
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="eyebrow" style={{ marginBottom: 12 }}>Discovery Sessions ({sessions.length})</div>
              {sessions.map((ds, i) => {
                const done = discoveryProgress?.discovery_sessions_done || [];
                const completed = done.includes(ds.num);
                return (
                  <div key={ds.num} style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: i < sessions.length - 1 ? '1px solid var(--border)' : 'none', alignItems: 'flex-start' }}>
                    <div style={{ width: 28, height: 28, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 600, background: completed ? 'var(--accent)' : 'rgba(26,28,30,0.04)', color: completed ? 'white' : 'var(--text-mid)', border: completed ? 'none' : '1px solid var(--border)' }}>
                      {completed ? '✓' : ds.num}
                    </div>
                    <div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{ds.title}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-mid)', lineHeight: 1.4 }}>{ds.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* Curriculum Modules */}
        {modules.length > 0 ? (
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="eyebrow" style={{ marginBottom: 12 }}>Curriculum ({modules.length} weeks)</div>
            {modules.map((mod, i) => (
              <div key={mod.week_number} style={{ padding: '12px 0', borderBottom: i < modules.length - 1 ? '1px solid var(--border)' : 'none' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>Week {mod.week_number}: {mod.title}</div>
                {mod.description && <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', marginTop: 3, lineHeight: 1.5 }}>{mod.description}</div>}
                {mod.framework && <div style={{ fontSize: '0.72rem', color: 'var(--text-light)', marginTop: 3 }}>Framework: {mod.framework}</div>}
                {mod.expert_references?.length > 0 && (
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-light)', marginTop: 2 }}>Experts: {mod.expert_references.join(', ')}</div>
                )}
                {mod.exercises?.length > 0 && (
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-light)', marginTop: 2 }}>
                    {mod.exercises.length} exercise{mod.exercises.length > 1 ? 's' : ''}: {mod.exercises.slice(0, 2).join(', ')}{mod.exercises.length > 2 ? '...' : ''}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : content ? null : (
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="eyebrow" style={{ marginBottom: 8 }}>Curriculum</div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-mid)', margin: 0, fontStyle: 'italic' }}>
              {program?.status === 'active' ? 'Curriculum is delivered through coaching sessions — your coach adapts to your progress.' : 'Curriculum details available when program is activated.'}
            </p>
          </div>
        )}

        {experts.length > 0 && (
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="eyebrow" style={{ marginBottom: 12 }}>Expert Faculty ({experts.length})</div>
            {experts.map((exp, i) => (
              <div key={i} style={{ padding: '8px 0', borderBottom: i < experts.length - 1 ? '1px solid var(--border)' : 'none', fontSize: '0.82rem' }}>
                <span style={{ fontWeight: 500 }}>{exp.name}</span>
                {exp.specialty && <span style={{ color: 'var(--text-mid)' }}> — {exp.specialty}</span>}
              </div>
            ))}
          </div>
        )}
        <div style={{ marginTop: 24, textAlign: 'center' }}>
          <button className="btn-secondary" onClick={() => navigate('/coaching/programs')} style={{ fontSize: '0.75rem' }}>
            Back to Programs
          </button>
        </div>
      </Layout>
    );
  }

  const evidenceLabel = (level) => {
    const labels = { 1: 'Research', 2: 'Clinical', 3: 'Authoritative', 4: 'Practitioner', 5: 'Popular', 6: 'Anecdotal' };
    return labels[level] || '';
  };

  return (
    <Layout userName={profile?.display_name} backTo="/coaching/programs" backLabel="Programs">
      <h1 className="page-title" style={{ fontWeight: 300, marginBottom: 4 }}>{content.title}</h1>
      <p style={{ fontSize: '0.85rem', color: 'var(--text-mid)', marginBottom: 32 }}>{content.subtitle}</p>

      {/* Overview */}
      <div className="card" style={{ marginBottom: 16 }}>
        <p style={{ fontSize: '0.9rem', lineHeight: 1.7, margin: 0 }}>{content.description}</p>
        <div style={{ marginTop: 16, display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: '0.75rem', color: 'var(--text-mid)' }}>
          <span>Duration: {modules.length > 0 ? `${modules.length} weeks` : content.duration}</span>
        </div>
      </div>

      {/* Objectives */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
          textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 12 }}>
          Learning Objectives
        </div>
        {content.objectives.map((obj, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8, fontSize: '0.85rem', lineHeight: 1.5 }}>
            <span style={{ color: 'var(--text-mid)', flexShrink: 0 }}>{i + 1}.</span>
            <span>{obj}</span>
          </div>
        ))}
      </div>

      {/* Methodology */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
          textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8 }}>
          Methodology
        </div>
        <p style={{ fontSize: '0.85rem', lineHeight: 1.6, margin: 0 }}>{content.methodology}</p>
      </div>

      {/* Exercises */}
      {content.exercises?.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
            textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 12 }}>
            Practical Exercises
          </div>
          {content.exercises.map((ex, i) => (
            <div key={i} style={{ padding: '8px 0', fontSize: '0.85rem', lineHeight: 1.5,
              borderBottom: i < content.exercises.length - 1 ? '1px solid var(--border)' : 'none' }}>
              {ex}
            </div>
          ))}
        </div>
      )}

      {/* Discovery Sessions */}
      {(() => {
        const sessions = getDiscoverySessions(slug, content?.title, null);
        return (
          <div className="card" style={{ marginBottom: 16 }}>
            <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
              textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 12 }}>
              Discovery Sessions ({sessions.length})
            </div>
            {sessions.map((ds, i) => {
              const done = discoveryProgress?.discovery_sessions_done || [];
              const completed = done.includes(ds.num);
              return (
                <div key={ds.num} style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: i < sessions.length - 1 ? '1px solid var(--border)' : 'none', alignItems: 'flex-start' }}>
                  <div style={{ width: 28, height: 28, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 600, background: completed ? 'var(--accent)' : 'rgba(26,28,30,0.04)', color: completed ? 'white' : 'var(--text-mid)', border: completed ? 'none' : '1px solid var(--border)' }}>
                    {completed ? '✓' : ds.num}
                  </div>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{ds.title}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-mid)', lineHeight: 1.4 }}>{ds.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* Curriculum — show from DB modules, or from content weekly structure */}
      {modules.length > 0 ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
            textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 12 }}>
            Curriculum ({modules.length} weeks)
          </div>
          {modules.map((mod, i) => (
            <div key={mod.week_number} style={{ padding: '12px 0', borderBottom: i < modules.length - 1 ? '1px solid var(--border)' : 'none' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>Week {mod.week_number}: {mod.title}</div>
              {mod.description && <div style={{ fontSize: '0.78rem', color: 'var(--text-mid)', marginTop: 3, lineHeight: 1.5 }}>{mod.description}</div>}
              {mod.framework && <div style={{ fontSize: '0.72rem', color: 'var(--text-light)', marginTop: 3 }}>Framework: {mod.framework}</div>}
              {mod.expert_references?.length > 0 && (
                <div style={{ fontSize: '0.72rem', color: 'var(--text-light)', marginTop: 2 }}>Experts: {mod.expert_references.join(', ')}</div>
              )}
              {mod.exercises?.length > 0 && (
                <div style={{ fontSize: '0.72rem', color: 'var(--text-light)', marginTop: 2 }}>
                  {mod.exercises.length} exercise{mod.exercises.length > 1 ? 's' : ''}: {mod.exercises.slice(0, 2).join(', ')}{mod.exercises.length > 2 ? '...' : ''}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {/* Source Material */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
          textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 12 }}>
          Source Material
        </div>
        {(experts.length > 0 ? experts : content.experts.map(name => ({ name, specialty: '', evidence_level: 3 }))).map((exp, i) => (
          <div key={i} style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '8px 0',
            borderBottom: i < (experts.length || content.experts.length) - 1 ? '1px solid var(--border)' : 'none',
          }}>
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 400 }}>{exp.name}</div>
              {exp.specialty && <div style={{ fontSize: '0.75rem', color: 'var(--text-mid)' }}>{exp.specialty}</div>}
            </div>
            {exp.evidence_level && (
              <span style={{ fontSize: '0.6rem', padding: '2px 8px', borderRadius: 10,
                border: '1px solid var(--border)', color: 'var(--text-mid)' }}>
                {evidenceLabel(exp.evidence_level)}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Expected Outcomes */}
      {content.outcomes && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '1.5px',
            textTransform: 'uppercase', color: 'var(--text-mid)', marginBottom: 8 }}>
            Expected Development Outcomes
          </div>
          <p style={{ fontSize: '0.9rem', lineHeight: 1.7, margin: 0, fontStyle: 'italic' }}>
            {content.outcomes}
          </p>
        </div>
      )}

      {/* Action */}
      <div style={{ display: 'flex', gap: 12 }}>
        {program?.status === 'active' ? (
          <button className="btn-primary" onClick={() => navigate('/coaching')}
            style={{ padding: '14px 32px', fontSize: '0.85rem' }}>
            Go to Coaching
          </button>
        ) : (
          <button className="btn-primary" onClick={async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user && program) {
              await supabase.from('coaching_programs')
                .update({ status: 'active', started_at: new Date().toISOString() })
                .eq('id', program.id);
              navigate('/coaching');
            }
          }} style={{ padding: '14px 32px', fontSize: '0.85rem' }}>
            Activate Program
          </button>
        )}
        <button className="btn-secondary" onClick={() => navigate('/coaching/programs')}
          style={{ padding: '14px 24px', fontSize: '0.85rem' }}>
          Back to Programs
        </button>
      </div>
    </Layout>
  );
}
