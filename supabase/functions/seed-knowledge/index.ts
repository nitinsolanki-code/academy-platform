import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Comprehensive seed: experts, frameworks, 9th program, coach profiles
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const sb = createClient(supabaseUrl, serviceKey)
  const results: string[] = []

  // Find Nitin's user ID
  let userId = ''
  const adminResp = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=10`, {
    headers: { 'apikey': serviceKey, 'Authorization': `Bearer ${serviceKey}` }
  })
  if (adminResp.ok) {
    const adminData = await adminResp.json()
    const nitinUser = (adminData.users || adminData).find((u: any) => u.email === 'nitin@solanki.co')
    if (nitinUser) userId = nitinUser.id
  }
  if (!userId) return new Response(JSON.stringify({ error: 'User not found' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  results.push('User: ' + userId)

  // ═══════════════════════════════════════════════════════════
  // 1. SEED EXPERTS
  // ═══════════════════════════════════════════════════════════
  // Clean ALL expert records to prevent duplicates from multiple user accounts
  await sb.from('knowledge_experts').delete().neq('id', '00000000-0000-0000-0000-000000000000')

  const experts = [
    // Core coaching faculty
    { name: 'Tony Robbins', specialty: 'Personal power, transformation, peak performance', programs: ['personal-mastery'], evidence_level: 4, notes: 'Challenging limiting beliefs, interrupting patterns, raising standards, converting emotional energy into action. Essential: Awaken the Giant Within, Unlimited Power.' },
    { name: 'Marshall Goldsmith', specialty: 'Executive coaching, measurable behavioral change', programs: ['personal-mastery','executive-business'], evidence_level: 2, notes: 'Behavioral blind spots, stakeholder-centered change, feedforward, triggers. Essential: What Got You Here Won\'t Get You There, Triggers, The Earned Life.' },
    { name: 'Timothy Gallwey', specialty: 'Internal interference, performance psychology', programs: ['personal-mastery','mental-performance'], evidence_level: 3, notes: 'Self 1/Self 2, nonjudgmental awareness, directed attention, natural learning. Essential: The Inner Game of Tennis, The Inner Game of Work.' },
    { name: 'Robert Kegan & Lisa Lahey', specialty: 'Adult development, competing commitments', programs: ['personal-mastery'], evidence_level: 1, notes: 'Immunity to Change methodology — why capable people fail to change. Hidden assumptions as testable hypotheses. Essential: Immunity to Change.' },
    { name: 'Albert Bandura', specialty: 'Self-efficacy, human agency', programs: ['personal-mastery'], evidence_level: 1, notes: 'Mastery experiences build confidence better than affirmation. Four properties of agency. Essential: Self-Efficacy: The Exercise of Control.' },
    { name: 'Brendon Burchard', specialty: 'Sustained high performance, courage', programs: ['personal-mastery'], evidence_level: 4, notes: 'Six high-performance habits: clarity, energy, necessity, productivity, influence, courage. Essential: High Performance Habits, The Motivation Manifesto.' },
    { name: 'Sir John Whitmore', specialty: 'GROW coaching methodology', programs: ['personal-mastery','executive-business'], evidence_level: 3, notes: 'Goal-Reality-Options-Will framework. Raising awareness and responsibility. Essential: Coaching for Performance.' },
    { name: 'Nancy Kline', specialty: 'Listening, independent thinking', programs: ['personal-mastery'], evidence_level: 3, notes: 'Thinking Environment — quality of attention determines quality of thought. Essential: Time to Think.' },
    { name: 'Martha Beck', specialty: 'Life direction, authenticity', programs: ['personal-mastery'], evidence_level: 3, notes: 'Navigating transitions, finding authentic direction. Wayfinder methodology. Essential: Finding Your Own North Star, The Way of Integrity.' },
    { name: 'Michael Bungay Stanier', specialty: 'Questioning, coaching conversations', programs: ['personal-mastery'], evidence_level: 3, notes: 'Resisting the advice trap, identifying the real challenge. Essential: The Coaching Habit, The Advice Trap.' },

    // Behavioral scientists
    { name: 'Steven Hayes', specialty: 'Psychological flexibility (ACT)', programs: ['personal-mastery'], evidence_level: 1, notes: 'Acceptance and Commitment Therapy adapted for coaching. Cognitive defusion, values-based action.' },
    { name: 'Carol Dweck', specialty: 'Growth mindset', programs: ['personal-mastery'], evidence_level: 1, notes: 'Fixed vs growth mindset. Learning orientation toward challenges.' },
    { name: 'Martin Seligman', specialty: 'Explanatory style, resilience', programs: ['personal-mastery'], evidence_level: 1, notes: 'Optimistic vs pessimistic explanatory style. Learned helplessness and learned optimism.' },
    { name: 'BJ Fogg', specialty: 'Behavior design, Tiny Habits', programs: ['personal-mastery','health-vitality'], evidence_level: 1, notes: 'B=MAP model. Make behavior tiny, anchor to routines, celebrate. Essential: Tiny Habits.' },
    { name: 'James Clear', specialty: 'Habit systems, identity-based change', programs: ['personal-mastery','health-vitality'], evidence_level: 3, notes: 'Four laws of behavior change. Systems over goals. Essential: Atomic Habits.' },
    { name: 'Kristin Neff', specialty: 'Self-compassion', programs: ['personal-mastery'], evidence_level: 1, notes: 'Self-kindness, common humanity, mindfulness. Not self-indulgence.' },
    { name: 'Daniel Kahneman', specialty: 'Decision-making, cognitive biases', programs: ['personal-mastery','executive-business','financial-entrepreneurship'], evidence_level: 1, notes: 'System 1/System 2. Decision quality vs outcome quality.' },
    { name: 'Annie Duke', specialty: 'Decision quality under uncertainty', programs: ['personal-mastery','executive-business','financial-entrepreneurship'], evidence_level: 3, notes: 'Resulting, quit decisions, thinking in bets. Essential: Thinking in Bets, Quit.' },
    { name: 'Peter Gollwitzer', specialty: 'Implementation intentions', programs: ['personal-mastery'], evidence_level: 1, notes: 'If-then planning dramatically increases follow-through.' },
    { name: 'Gabriele Oettingen', specialty: 'Mental contrasting (WOOP)', programs: ['personal-mastery'], evidence_level: 1, notes: 'Wish-Outcome-Obstacle-Plan. Mental contrasting outperforms positive visualization.' },
    { name: 'Anders Ericsson', specialty: 'Deliberate practice, expertise', programs: ['personal-mastery','mental-performance'], evidence_level: 1, notes: 'Focused practice on weaknesses with immediate feedback. Essential: Peak.' },
    { name: 'William Miller & Stephen Rollnick', specialty: 'Motivational interviewing', programs: ['personal-mastery'], evidence_level: 1, notes: 'Exploring ambivalence without pushing. Resisting the righting reflex.' },

    // Spiritual faculty
    { name: 'Michael Singer', specialty: 'Consciousness, surrender, non-attachment', programs: ['spiritual-mastery','personal-mastery'], evidence_level: 5, notes: 'Witnessing thoughts, releasing stored energy, surrender as practice. Essential: The Untethered Soul, The Surrender Experiment.' },
    { name: 'Eckhart Tolle', specialty: 'Present-moment awareness', programs: ['spiritual-mastery'], evidence_level: 5, notes: 'The pain body, ego transcendence, presence. Essential: The Power of Now, A New Earth.' },
    { name: 'Viktor Frankl', specialty: 'Meaning, responsibility', programs: ['spiritual-mastery','personal-mastery'], evidence_level: 3, notes: 'Meaning as the primary human drive. Choice in suffering. Essential: Man\'s Search for Meaning.' },
    { name: 'Marcus Aurelius', specialty: 'Stoic philosophy, agency', programs: ['spiritual-mastery'], evidence_level: 5, notes: 'Control the controllable, accept the rest. Judgment and perception. Essential: Meditations.' },

    // Executive & Business
    { name: 'Peter Drucker', specialty: 'Management effectiveness', programs: ['executive-business'], evidence_level: 3, notes: 'Focus on contribution, priorities, effective decision-making. Essential: The Effective Executive.' },
    { name: 'Jim Collins', specialty: 'Enduring greatness, Level 5 leadership', programs: ['executive-business'], evidence_level: 3, notes: 'Good to Great, the flywheel, hedgehog concept. Essential: Good to Great.' },
    { name: 'Ben Horowitz', specialty: 'Leadership under pressure', programs: ['executive-business'], evidence_level: 4, notes: 'The hard thing about hard things. Wartime vs peacetime CEO. Essential: The Hard Thing About Hard Things.' },

    // Relationship
    { name: 'John & Julie Gottman', specialty: 'Relationship science', programs: ['dating-relationships'], evidence_level: 1, notes: 'Four Horsemen, bids for connection, Sound Relationship House. 40+ years of relationship research.' },
    { name: 'Sue Johnson', specialty: 'Attachment theory, emotional bonding', programs: ['dating-relationships'], evidence_level: 1, notes: 'Emotionally Focused Therapy adapted for coaching. Essential: Hold Me Tight.' },
    { name: 'Esther Perel', specialty: 'Desire, intimacy, modern relationships', programs: ['dating-relationships'], evidence_level: 3, notes: 'Tension between security and desire. Essential: Mating in Captivity, The State of Affairs.' },

    // Communication & Influence
    { name: 'Chris Voss', specialty: 'Tactical empathy, negotiation', programs: ['communication-influence','sales-deals'], evidence_level: 3, notes: 'Mirroring, labeling, calibrated questions, accusation audit. Essential: Never Split the Difference.' },
    { name: 'Robert Cialdini', specialty: 'Principles of influence', programs: ['communication-influence','sales-deals'], evidence_level: 1, notes: 'Reciprocity, commitment, social proof, authority, liking, scarcity. Essential: Influence.' },
    { name: 'Oren Klaff', specialty: 'Pitch and frame control', programs: ['communication-influence','sales-deals'], evidence_level: 4, notes: 'Frame control, status alignment, prizing. Essential: Pitch Anything.' },

    // Financial & Entrepreneurship
    { name: 'Morgan Housel', specialty: 'Psychology of money, behavioral finance', programs: ['financial-entrepreneurship'], evidence_level: 3, notes: 'Relationship between money and self-worth. Essential: The Psychology of Money.' },
    { name: 'Alex Hormozi', specialty: 'Value creation, offer design', programs: ['financial-entrepreneurship','sales-deals'], evidence_level: 4, notes: 'Grand slam offers, value equation. Essential: $100M Offers.' },
    { name: 'Dan Sullivan', specialty: 'Entrepreneurial thinking', programs: ['financial-entrepreneurship','executive-business'], evidence_level: 4, notes: '10x vs 2x thinking, strategic coach principles. Essential: 10x Is Easier Than 2x.' },

    // Mental Performance
    { name: 'Bob Rotella', specialty: 'Confidence, process focus', programs: ['mental-performance'], evidence_level: 3, notes: 'Pre-performance routines, trusting your swing. Essential: Golf is Not a Game of Perfect.' },
    { name: 'Jim Afremow', specialty: 'Peak performance psychology', programs: ['mental-performance'], evidence_level: 2, notes: 'Mental skills training for athletes and performers. Essential: The Champion\'s Mind.' },
    { name: 'Mihaly Csikszentmihalyi', specialty: 'Flow states', programs: ['mental-performance'], evidence_level: 1, notes: 'Conditions for flow: clear goals, immediate feedback, challenge-skill balance. Essential: Flow.' },

    // Sales & Deals
    { name: 'Neil Rackham', specialty: 'Consultative selling (SPIN)', programs: ['sales-deals'], evidence_level: 1, notes: 'Situation-Problem-Implication-Need-Payoff questioning. Essential: SPIN Selling.' },
    { name: 'Blair Enns', specialty: 'Value-based positioning', programs: ['sales-deals'], evidence_level: 3, notes: 'Win without pitching, positioning over prospecting. Essential: The Win Without Pitching Manifesto.' },

    // Health & Vitality
    { name: 'Peter Attia', specialty: 'Longevity science, exercise as medicine', programs: ['health-vitality'], evidence_level: 2, notes: 'Evidence-based approach to healthspan and lifespan. Essential: Outlive.' },
  ]

  for (const e of experts) {
    const { error } = await sb.from('knowledge_experts').insert({ ...e, user_id: userId })
    if (error) results.push(`EXPERT ERROR ${e.name}: ${error.message}`)
  }
  results.push(`Inserted ${experts.length} experts`)

  // ═══════════════════════════════════════════════════════════
  // 2. SEED FRAMEWORKS
  // ═══════════════════════════════════════════════════════════
  // Clean ALL framework records to prevent duplicates
  await sb.from('knowledge_frameworks').delete().neq('id', '00000000-0000-0000-0000-000000000000')

  const frameworks = [
    { name: 'PLAY Framework', description: 'Pause (notice), Look (facts vs story), Act (one proportionate move), Yield (review without judgment). Academy\'s core coaching methodology.', programs: ['personal-mastery'], source_expert: 'Academy Original' },
    { name: 'GROW Model', description: 'Goal-Reality-Options-Will. Structured coaching conversation framework.', programs: ['personal-mastery','executive-business'], source_expert: 'Sir John Whitmore' },
    { name: 'Immunity to Change', description: 'Map competing commitments and hidden assumptions that sustain unwanted behavior.', programs: ['personal-mastery'], source_expert: 'Robert Kegan & Lisa Lahey' },
    { name: 'Inner Game', description: 'Performance = Potential minus Interference. Self 1 (critic) vs Self 2 (performer).', programs: ['personal-mastery','mental-performance'], source_expert: 'Timothy Gallwey' },
    { name: 'Tiny Habits (B=MAP)', description: 'Behavior = Motivation + Ability + Prompt. Make it tiny, anchor to routine, celebrate.', programs: ['personal-mastery','health-vitality'], source_expert: 'BJ Fogg' },
    { name: 'ACT (Acceptance & Commitment)', description: 'Psychological flexibility — act on values despite uncomfortable thoughts. Cognitive defusion.', programs: ['personal-mastery'], source_expert: 'Steven Hayes' },
    { name: 'WOOP (Mental Contrasting)', description: 'Wish-Outcome-Obstacle-Plan. Combine visualization with obstacle identification.', programs: ['personal-mastery'], source_expert: 'Gabriele Oettingen' },
    { name: 'Explanatory Style', description: 'Permanent/temporary, pervasive/specific, personal/external. Reframe pessimistic explanations.', programs: ['personal-mastery'], source_expert: 'Martin Seligman' },
    { name: 'Feedforward', description: 'Request future-oriented suggestions instead of past-oriented feedback.', programs: ['personal-mastery','executive-business'], source_expert: 'Marshall Goldsmith' },
    { name: 'Implementation Intentions', description: 'If [situation], then I will [specific behavior]. Dramatically increases follow-through.', programs: ['personal-mastery'], source_expert: 'Peter Gollwitzer' },
    { name: 'Motivational Interviewing', description: 'Explore ambivalence without pushing. Resist the righting reflex.', programs: ['personal-mastery'], source_expert: 'William Miller & Stephen Rollnick' },
    { name: 'Gottman Method', description: 'Four Horsemen, bids for connection, Sound Relationship House. Evidence-based relationship science.', programs: ['dating-relationships'], source_expert: 'John & Julie Gottman' },
    { name: 'SPIN Selling', description: 'Situation-Problem-Implication-Need-Payoff questioning for consultative sales.', programs: ['sales-deals'], source_expert: 'Neil Rackham' },
    { name: 'Tactical Empathy', description: 'Mirroring, labeling, calibrated questions, accusation audit. Negotiation methodology.', programs: ['communication-influence','sales-deals'], source_expert: 'Chris Voss' },
    { name: 'Deliberate Practice', description: 'Focused effort on specific weaknesses, with immediate feedback, outside the comfort zone.', programs: ['mental-performance','personal-mastery'], source_expert: 'Anders Ericsson' },
    { name: 'Self-Determination Theory', description: 'Intrinsic motivation from autonomy, competence, and relatedness.', programs: ['personal-mastery'], source_expert: 'Edward Deci & Richard Ryan' },
  ]

  for (const f of frameworks) {
    const { error } = await sb.from('knowledge_frameworks').insert({ ...f, user_id: userId })
    if (error) results.push(`FRAMEWORK ERROR ${f.name}: ${error.message}`)
  }
  results.push(`Inserted ${frameworks.length} frameworks`)

  // ═══════════════════════════════════════════════════════════
  // 3. ADD 9TH PROGRAM: Sales & Deal Mastery
  // ═══════════════════════════════════════════════════════════
  const { data: existingSales } = await sb.from('coaching_programs')
    .select('id').eq('user_id', userId).eq('slug', 'sales-deals')

  if (!existingSales?.length) {
    const { error } = await sb.from('coaching_programs').insert({
      user_id: userId,
      slug: 'sales-deals',
      name: 'Sales & Deal Mastery',
      description: 'Master positioning, pitching, negotiation, objection handling and closing through practice-based coaching.',
      focus: 'Positioning, discovery, pitching, negotiation, objections and closing',
      duration_weeks: 8,
      structure: 'program',
      priority: 'medium',
      discovery_sessions: 3,
      status: 'draft',
    })
    if (error) results.push(`SALES PROGRAM ERROR: ${error.message}`)
    else results.push('Added Sales & Deal Mastery program')
  } else {
    results.push('Sales & Deal Mastery already exists')
  }

  // ═══════════════════════════════════════════════════════════
  // 4. ADD COACH PROFILES TO PROGRAMS
  // ═══════════════════════════════════════════════════════════
  const coachProfiles: Record<string, any> = {
    'personal-mastery': { coach_name: 'Janet', coach_personality: 'Perceptive, empowering, challenging', coach_style: 'adaptive', coach_intensity: 'challenging' },
    'executive-business': { coach_name: 'Marcus', coach_personality: 'Strategic, analytical, decisive', coach_style: 'executive', coach_intensity: 'challenging' },
    'dating-relationships': { coach_name: 'Sofia', coach_personality: 'Emotionally intelligent, candid, intuitive', coach_style: 'adaptive', coach_intensity: 'balanced' },
    'spiritual-mastery': { coach_name: 'Maya', coach_personality: 'Grounded, reflective, compassionate', coach_style: 'spiritual', coach_intensity: 'balanced' },
    'communication-influence': { coach_name: 'Alexander', coach_personality: 'Articulate, persuasive, engaging', coach_style: 'performance', coach_intensity: 'challenging' },
    'financial-entrepreneurship': { coach_name: 'David', coach_personality: 'Commercial, pragmatic, ambitious', coach_style: 'performance', coach_intensity: 'challenging' },
    'mental-performance': { coach_name: 'Jordan', coach_personality: 'Competitive, focused, energetic', coach_style: 'performance', coach_intensity: 'challenging' },
    'health-vitality': { coach_name: 'Elena', coach_personality: 'Supportive, encouraging, grounded', coach_style: 'adaptive', coach_intensity: 'balanced' },
    'sales-deals': { coach_name: 'Victor', coach_personality: 'Direct, confident, commercially astute', coach_style: 'performance', coach_intensity: 'challenging' },
  }

  // Check if coaching_programs has the coach columns
  for (const [slug, profile] of Object.entries(coachProfiles)) {
    const { error } = await sb.from('coaching_programs')
      .update(profile)
      .eq('user_id', userId)
      .eq('slug', slug)
    if (error) {
      // Columns may not exist — that's expected, we'll add them via migration
      if (error.message.includes('column')) {
        results.push(`Coach profile columns not yet in coaching_programs table — need migration`)
        break
      }
      results.push(`COACH PROFILE ${slug}: ${error.message}`)
    }
  }
  results.push('Coach profiles applied')


  // ═══════════════════════════════════════════════════════════
  // 4B. SEED MISSING PROGRAM PRINCIPLES (Communication, Financial, Sales, + enrich thin programs)
  // ═══════════════════════════════════════════════════════════
  const missingPrinciples = [
    // Communication & Influence
    { principle: "Labeling the other person's emotions explicitly creates rapport faster than agreeing or sympathizing", use_when: "Participant needs to build trust in a difficult conversation", coaching_question: "What emotion do you think they were actually feeling in that moment?", programs: ['communication-influence'], status: 'approved', stable_id: 'CI-P01' },
    { principle: "The person who controls the frame controls the conversation — reframing is more powerful than arguing", use_when: "Participant is losing control of a negotiation or pitch", coaching_question: "What frame is the other person operating in, and what frame would serve you better?", programs: ['communication-influence'], status: 'approved', stable_id: 'CI-P02' },
    { principle: "Calibrated questions give the other person the illusion of control while keeping you in the driver's seat", use_when: "Participant faces an unreasonable demand", coaching_question: "What open-ended question could you ask that makes them solve your problem for you?", programs: ['communication-influence'], status: 'approved', stable_id: 'CI-P03' },
    { principle: "Most people prepare what they want to say, not what they want to learn — the best communicators listen for what isn't being said", use_when: "Participant over-prepares scripts instead of learning to read the room", coaching_question: "In that conversation, what do you think they were trying to tell you without saying it directly?", programs: ['communication-influence'], status: 'approved', stable_id: 'CI-P04' },
    { principle: "Stories persuade where logic informs — a concrete example beats a perfect argument", use_when: "Participant relies on data and logic when trying to influence", coaching_question: "What specific story from your experience would illustrate your point better than the data?", programs: ['communication-influence'], status: 'approved', stable_id: 'CI-P05' },
    
    // Financial & Entrepreneurship
    { principle: "Decision quality and outcome quality are independent — a good decision can produce a bad outcome", use_when: "Participant judges past decisions by their outcomes rather than their process", coaching_question: "Given what you knew at the time, was it a reasonable decision?", programs: ['financial-entrepreneurship'], status: 'approved', stable_id: 'FE-P01' },
    { principle: "The difference between what you do and the value you create is the entire basis of pricing", use_when: "Participant underprices their work", coaching_question: "What is the actual financial impact your work creates for the person paying you?", programs: ['financial-entrepreneurship'], status: 'approved', stable_id: 'FE-P02' },
    { principle: "Tail events drive almost everything — a few decisions create most of the results", use_when: "Participant is spread thin across many opportunities", coaching_question: "Which one or two things could realistically produce 80% of your results?", programs: ['financial-entrepreneurship'], status: 'approved', stable_id: 'FE-P03' },
    { principle: "Every successful business solves a problem people are willing to pay to have solved", use_when: "Participant has a business idea but no clear value proposition", coaching_question: "Who has this problem badly enough to pay you to solve it?", programs: ['financial-entrepreneurship'], status: 'approved', stable_id: 'FE-P04' },
    { principle: "The purpose of a financial plan is not to predict the future but to give yourself room for error", use_when: "Participant seeks certainty in financial planning", coaching_question: "What would your financial life look like if this didn't go as planned?", programs: ['financial-entrepreneurship'], status: 'approved', stable_id: 'FE-P05' },
    
    // Sales & Deals
    { principle: "People buy from people they trust — discovery conversations build more pipeline than presentations", use_when: "Participant leads with features instead of understanding the buyer", coaching_question: "In your last sales conversation, what percentage of the time were you talking versus listening?", programs: ['sales-deals'], status: 'approved', stable_id: 'SD-P01' },
    { principle: "The real objection is rarely the stated objection — 'too expensive' usually means 'not enough value'", use_when: "Participant takes objections at face value", coaching_question: "What do you think they were actually worried about underneath that objection?", programs: ['sales-deals'], status: 'approved', stable_id: 'SD-P02' },
    { principle: "Closing is the natural conclusion of a conversation where both parties have confirmed the value", use_when: "Participant struggles with asking for the commitment", coaching_question: "At what point did they signal they saw the value? What stopped you from moving forward?", programs: ['sales-deals'], status: 'approved', stable_id: 'SD-P03' },
    { principle: "Status alignment determines who leads the conversation — entering as a supplicant guarantees you leave as one", use_when: "Participant positions themselves below the buyer", coaching_question: "In that meeting, who set the agenda? Who ended it?", programs: ['sales-deals'], status: 'approved', stable_id: 'SD-P04' },
    { principle: "The best salespeople are genuinely willing to walk away — desperation is visible and repulsive", use_when: "Participant chases deals out of fear", coaching_question: "What would happen if you lost this deal? Would you be okay?", programs: ['sales-deals'], status: 'approved', stable_id: 'SD-P05' },
    
    // Spiritual Mastery enrichment
    { principle: "The voice in your head is not you — you are the one who hears it", use_when: "Participant identifies with their internal narrative", coaching_question: "When you notice that thought, who is the one noticing it?", programs: ['spiritual-mastery'], status: 'approved', stable_id: 'SM-P05' },
    { principle: "Resistance to what is happening costs more energy than the event itself", use_when: "Participant is fighting circumstances they cannot change", coaching_question: "What would it feel like to stop fighting this for just one minute?", programs: ['spiritual-mastery'], status: 'approved', stable_id: 'SM-P06' },
    { principle: "Spiritual practice that avoids necessary action is spiritual bypass, not genuine acceptance", use_when: "Participant uses acceptance as an excuse to avoid difficult decisions", coaching_question: "Is your acceptance coming from clarity, or from not wanting to deal with something uncomfortable?", programs: ['spiritual-mastery'], status: 'approved', stable_id: 'SM-P07' },
    
    // Health & Vitality enrichment
    { principle: "Behavior happens when motivation, ability, and prompt converge — if any one is missing, the behavior won't happen", use_when: "Participant can't sustain a health habit", coaching_question: "Which is missing — your motivation, your ability, or the trigger that reminds you?", programs: ['health-vitality'], status: 'approved', stable_id: 'HV-P03' },
    { principle: "Exercise reduces all-cause mortality more than any drug — it is the most powerful longevity intervention we have", use_when: "Participant doesn't exercise and treats it as optional", coaching_question: "If exercise were a prescription medication with these benefits, would you take it?", programs: ['health-vitality'], status: 'approved', stable_id: 'HV-P04' },
    { principle: "Sleep is not a luxury — consistently poor sleep undermines every other health behavior and cognitive function", use_when: "Participant sacrifices sleep for productivity", coaching_question: "What would change if you protected your sleep the way you protect your work calendar?", programs: ['health-vitality'], status: 'approved', stable_id: 'HV-P05' },
  ]

  // Insert only principles that don't already exist (by stable_id)
  let seededPrinciples = 0
  for (const p of missingPrinciples) {
    const { data: existing } = await sb.from('knowledge_principles').select('id').eq('stable_id', p.stable_id).maybeSingle()
    if (!existing) {
      const { error } = await sb.from('knowledge_principles').insert({ ...p, user_id: userId })
      if (!error) seededPrinciples++
      else results.push(`Principle ${p.stable_id} error: ${error.message}`)
    }
  }
  results.push(`Seeded ${seededPrinciples} new principles (${missingPrinciples.length - seededPrinciples} already existed)`)


  // Fix user_id on any principles that have a different user_id
  // This handles the case where the admin API returns a different user ID
  const { data: wrongUserPrinciples } = await sb.from('knowledge_principles')
    .select('id')
    .neq('user_id', userId)
  if (wrongUserPrinciples?.length) {
    const { error: fixError } = await sb.from('knowledge_principles')
      .update({ user_id: userId })
      .neq('user_id', userId)
    if (!fixError) results.push(`Fixed user_id on ${wrongUserPrinciples.length} principles`)
    else results.push(`user_id fix error: ${fixError.message}`)
  }


  // ═══════════════════════════════════════════════════════════
  // 4C. DEDUPLICATE PRINCIPLES AND INTERVENTIONS
  // ═══════════════════════════════════════════════════════════
  
  // Deduplicate principles by text (first 60 chars)
  const { data: allPrinciples } = await sb.from('knowledge_principles').select('id,principle,programs,status,use_when,coaching_question,stable_id')
  if (allPrinciples) {
    const byText: Record<string, typeof allPrinciples> = {}
    for (const p of allPrinciples) {
      const key = (p.principle || '').substring(0, 60).toLowerCase().trim()
      if (!byText[key]) byText[key] = []
      byText[key].push(p)
    }
    let deduped = 0
    for (const [text, group] of Object.entries(byText)) {
      if (group.length <= 1) continue
      // Keep the record with the most programs or approved status
      let keep = group[0]
      for (const g of group.slice(1)) {
        if ((g.programs?.length || 0) > (keep.programs?.length || 0)) keep = g
        if (g.status === 'approved' && keep.status !== 'approved') keep = g
      }
      // Merge all programs into the keeper
      const allProgs = [...new Set(group.flatMap(g => g.programs || []))]
      await sb.from('knowledge_principles').update({ programs: allProgs }).eq('id', keep.id)
      // Delete duplicates
      for (const g of group) {
        if (g.id !== keep.id) {
          await sb.from('knowledge_principles').delete().eq('id', g.id)
          deduped++
        }
      }
    }
    if (deduped > 0) results.push(`Deduplicated ${deduped} principle records`)
  }
  
  // Deduplicate interventions by name
  const { data: allInterventions } = await sb.from('knowledge_interventions').select('id,name,programs,barrier_type')
  if (allInterventions) {
    const byName: Record<string, typeof allInterventions> = {}
    for (const i of allInterventions) {
      const key = (i.name || '').toLowerCase().trim()
      if (!byName[key]) byName[key] = []
      byName[key].push(i)
    }
    let iDeduped = 0
    for (const [name, group] of Object.entries(byName)) {
      if (group.length <= 1) continue
      let keep = group[0]
      for (const g of group.slice(1)) {
        if ((g.programs?.length || 0) > (keep.programs?.length || 0)) keep = g
      }
      const allProgs = [...new Set(group.flatMap(g => g.programs || []))]
      await sb.from('knowledge_interventions').update({ programs: allProgs }).eq('id', keep.id)
      for (const g of group) {
        if (g.id !== keep.id) {
          await sb.from('knowledge_interventions').delete().eq('id', g.id)
          iDeduped++
        }
      }
    }
    if (iDeduped > 0) results.push(`Deduplicated ${iDeduped} intervention records`)
  }

  // ═══════════════════════════════════════════════════════════
  // 5. VERIFY KNOWLEDGE INTEGRITY
  // ═══════════════════════════════════════════════════════════
  const { count: expertCount } = await sb.from('knowledge_experts').select('id', { count: 'exact', head: true }).eq('user_id', userId)
  const { count: fwCount } = await sb.from('knowledge_frameworks').select('id', { count: 'exact', head: true }).eq('user_id', userId)
  const { count: prCount } = await sb.from('knowledge_principles').select('id', { count: 'exact', head: true })
  const { count: intCount } = await sb.from('knowledge_interventions').select('id', { count: 'exact', head: true })
  const { count: progCount } = await sb.from('coaching_programs').select('id', { count: 'exact', head: true }).eq('user_id', userId)

  results.push(`\nKNOWLEDGE INVENTORY:`)
  results.push(`Experts: ${expertCount}`)
  results.push(`Frameworks: ${fwCount}`)
  results.push(`Principles: ${prCount}`)
  results.push(`Interventions: ${intCount}`)
  results.push(`Programs: ${progCount}`)

  return new Response(JSON.stringify({ results }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
})
