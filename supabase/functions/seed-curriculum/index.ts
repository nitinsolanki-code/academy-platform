import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Get Nitin's user ID
    const { data: users } = await supabase.auth.admin.listUsers();
    const nitin = users?.users?.find(u => u.email === 'nitin.k.solanki@gmail.com' || u.email === 'nitin@solanki.co');
    if (!nitin) return new Response(JSON.stringify({ error: 'User not found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

    const userId = nitin.id;

    // Check current state
    const { data: existing, error: checkErr } = await supabase
      .from('coaching_modules')
      .select('week_number, title')
      .eq('user_id', userId)
      .eq('program_slug', 'personal-mastery')
      .order('week_number');

    if (checkErr) {
      return new Response(JSON.stringify({ error: checkErr.message, hint: 'Table may not exist' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (existing && existing.length > 0) {
      return new Response(JSON.stringify({
        status: 'already_seeded',
        weeks: existing.length,
        modules: existing
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Seed the 12-week curriculum
    const curriculum = [
      {
        week_number: 1, title: 'Interrupting Autopilot',
        subtitle: 'Becoming aware of unconscious patterns before trying to change them',
        objectives: ['Notice habitual reactions without judgment', 'Identify your top 3 autopilot behaviors', 'Practice the observer position (Self 2 watching Self 1)', 'Establish a daily awareness check-in'],
        key_principles: ['Performance = Potential - Interference (Gallwey)', 'Psychological flexibility starts with noticing (Harris)', 'Autopilot is efficient but not always effective'],
        coaching_playbook: 'COACHING APPROACH: Begin with real examples, not theory. Ask the participant to describe their most recent autopilot moment — where they acted before thinking. Help them identify the trigger-reaction pattern without trying to fix it. The goal this week is AWARENESS, not change. Use Gallwey\'s Inner Game: notice the critic (Self 1) without engaging it. Ask: "What were you aware of in that moment? What were you unaware of?"',
        exercises: ['Morning awareness intention: choose one situation to observe today', 'The Observer Log: 3x daily, note one autopilot reaction (trigger → reaction → result)', 'Evening reflection: what pattern appeared most?', 'One 5-minute silent observation practice daily'],
        daily_cards: ['Monday: Notice your first reaction when plans change', 'Tuesday: Observe your internal dialogue during a business task', 'Wednesday: Watch what happens to your attention after a disappointment', 'Thursday: Notice when you reach for your phone without intent', 'Friday: Observe your behavior in a conversation — are you listening or planning your response?', 'Saturday: Notice when effort feels productive vs when it feels like avoidance', 'Sunday: Review the week — which pattern surprised you?'],
        real_world_application: 'Choose one real situation this week where you typically react on autopilot. Instead of trying to change the behavior, simply observe it as it happens. Report what you noticed.',
        reinforcement: 'Open next session by reviewing the Observer Log. The question is not "did you change?" but "what did you notice?"',
        success_indicators: ['Participant can describe at least 3 specific autopilot patterns', 'Participant demonstrates ability to notice a reaction while it is happening (not just after)', 'Observer Log completed on at least 4 of 7 days'],
        completion_criteria: 'The participant can articulate their most significant unconscious pattern and has practiced observing it without trying to fix it.',
        source_experts: ['Timothy Gallwey', 'Russ Harris', 'Jon Kabat-Zinn'],
      },
      {
        week_number: 2, title: 'Identity Beyond Achievement',
        subtitle: 'Separating who you are from what you accomplish',
        objectives: ['Examine the relationship between outcomes and self-worth', 'Identify when confidence is conditional vs unconditional', 'Practice self-assessment that is factual, not judgmental', 'Distinguish identity from role or achievement'],
        key_principles: ['Self-efficacy comes from evidence, not affirmation (Bandura)', 'Identity drives behavior — not the reverse (Clear)', 'Conditional self-worth creates avoidance (Neff)'],
        coaching_playbook: 'COACHING APPROACH: Explore the participant\'s relationship between achievement and self-perception. Ask: "When something doesn\'t work out, what do you conclude about the situation? What do you conclude about yourself?" Look for conditional self-worth patterns. Challenge gently: "You described yourself as [label]. What evidence would change that assessment?" Build toward self-assessment that is factual and constructive rather than harsh or inflated.',
        exercises: ['The Evidence Journal: each evening, write one thing you did today that required courage', 'Conditional Worth Audit: list 5 situations where your self-perception shifts based on outcomes', 'Rewrite one harsh self-assessment as a factual observation', 'Practice one decision from "who I want to be" rather than "what I want to get"'],
        daily_cards: ['Monday: Notice when your mood depends on how productive you feel', 'Tuesday: Observe: does your confidence change based on others\' responses?', 'Wednesday: Try making one decision based on values, not expected results', 'Thursday: Notice the difference between self-criticism and self-correction', 'Friday: Ask: would I say this to my daughter in the same situation?', 'Saturday: What did you do this week that you respect yourself for, regardless of outcome?', 'Sunday: Review: how much of your self-worth was conditional this week?'],
        real_world_application: 'Choose one area where you typically judge yourself by outcomes. Practice evaluating your effort, intention, and learning instead.',
        reinforcement: 'Review the Evidence Journal at next session. Count entries. The pattern of what requires "courage" reveals what the participant is actually working on.',
        success_indicators: ['Evidence Journal maintained for 5+ days', 'Participant can distinguish harsh self-judgment from factual assessment', 'Participant identifies at least one conditional self-worth pattern'],
        completion_criteria: 'The participant has identified their primary conditional self-worth trigger and has practiced a factual alternative.',
        source_experts: ['Albert Bandura', 'Kristin Neff', 'James Clear', 'Carol Dweck'],
      },
      {
        week_number: 3, title: 'Limiting Beliefs and Self-Belief',
        subtitle: 'Testing beliefs as hypotheses, not truths',
        objectives: ['Identify beliefs that function as barriers', 'Treat beliefs as testable hypotheses', 'Design behavioral experiments to test key beliefs', 'Build self-belief through evidence, not motivation'],
        key_principles: ['Beliefs are hypotheses, not facts — test them (coaching methodology)', 'Self-efficacy builds through mastery experiences (Bandura)', 'The stories we tell ourselves shape what we attempt (Seligman)'],
        coaching_playbook: 'COACHING APPROACH: Extract the participant\'s actual beliefs by asking for specific situations, not abstract beliefs. When a belief appears: (1) quote what they said, (2) label it as hypothesis, (3) look for evidence both ways, (4) design a test. Do NOT tell them their beliefs are wrong — help them discover whether the belief is accurate through evidence.',
        exercises: ['Belief Inventory: list 5 things you believe about yourself that limit action', 'For each belief: rate evidence for (1-10) and evidence against (1-10)', 'Design one experiment to test your most consequential limiting belief', 'The 48-Hour Experiment: take one action your belief says you can\'t'],
        daily_cards: ['Monday: Notice a moment where a belief stopped you from acting', 'Tuesday: Ask: is this belief protecting me from something or preventing me from something?', 'Wednesday: Find one counterexample to your strongest limiting belief', 'Thursday: Act as if the belief were false for one situation', 'Friday: What happened when you tested the belief?', 'Saturday: Which beliefs serve you? Which are inherited?', 'Sunday: Review: has any belief shifted this week?'],
        real_world_application: 'Execute the 48-Hour Experiment. The specific action matters less than the act of testing a belief through behavior.',
        reinforcement: 'Follow up on the experiment: What did you do? What happened? Was the belief accurate?',
        success_indicators: ['Participant has identified their top limiting belief', 'At least one behavioral experiment completed', 'Participant can articulate the difference between a belief and a fact'],
        completion_criteria: 'The participant has tested at least one limiting belief through action and can evaluate beliefs as hypotheses rather than accepting them as truth.',
        source_experts: ['Albert Bandura', 'Martin Seligman', 'Carol Dweck'],
      },
      {
        week_number: 4, title: 'Courage and Uncertainty',
        subtitle: 'Acting effectively without waiting for certainty',
        objectives: ['Distinguish real risk from perceived risk', 'Practice making decisions with incomplete information', 'Build tolerance for ambiguity', 'Develop a bias toward action over analysis'],
        key_principles: ['Courage is not the absence of fear but action despite it', 'Most decisions are reversible (Duke)', 'The cost of inaction often exceeds the cost of imperfect action'],
        coaching_playbook: 'COACHING APPROACH: Explore where the participant waits for certainty before acting. Challenge: "What information would you need to decide? How long would it take to get? What is the cost of waiting?" Use The Good-Enough Decision exercise. Look for avoidance disguised as preparation.',
        exercises: ['The Good-Enough Decision: 24-hour timer on one non-critical decision', 'Comfort Zone Map: identify situations you avoid and rate actual risk 1-10', 'One deliberate step into mild discomfort each day', 'Comfortable with No: make 3 small asks where rejection is likely'],
        daily_cards: ['Monday: Make one decision you\'ve been postponing', 'Tuesday: Ask for something you normally wouldn\'t', 'Wednesday: Express one opinion without editing it first', 'Thursday: Take one action before feeling completely ready', 'Friday: What happened this week when you acted despite uncertainty?', 'Saturday: What was the actual cost of your courageous actions vs anticipated cost?', 'Sunday: Review: is your relationship with uncertainty changing?'],
        real_world_application: 'Make one professional or personal request you\'ve been avoiding. Notice the gap between anticipated pain and actual experience.',
        reinforcement: 'Compare anticipated outcomes vs actual outcomes. If the anticipated pain was greater than actual pain for most actions, that is data about the accuracy of fear.',
        success_indicators: ['At least 3 "comfortable with no" asks completed', 'One significant decision made within 24-hour window', 'Participant can distinguish avoidance from legitimate preparation'],
        completion_criteria: 'The participant has taken at least one meaningful action despite uncertainty and can evaluate the accuracy of their risk perception.',
        source_experts: ['Annie Duke', 'Steven Pressfield', 'Russ Harris'],
      },
      {
        week_number: 5, title: 'Focus and Meaningful Execution',
        subtitle: 'Directing effort toward what actually matters',
        objectives: ['Audit time allocation vs stated priorities', 'Distinguish productive activity from comfort activity', 'Practice single-tasking and deep work', 'Eliminate or delegate low-value activities'],
        key_principles: ['Essentialism: disciplined pursuit of less (McKeown)', 'The Revenue-Generating Activity Test', 'Busyness is not effectiveness (Drucker)'],
        coaching_playbook: 'COACHING APPROACH: Use The Revenue-Generating Activity Test. Have the participant audit their last week\'s activities. Challenge: "Of everything you did, which activities actually advanced your stated priorities?" Look for infrastructure building as avoidance of commercial activity.',
        exercises: ['7-day time audit: categorize each hour as A/B/C/D', 'The 4-Hour Test: if you only had 4 hours, what would you do?', 'Eliminate one recurring commitment that doesn\'t serve your priorities', 'One 90-minute focused work block daily with no interruptions'],
        daily_cards: ['Monday: Track your first 3 hours — are they high-priority?', 'Tuesday: Notice when you switch to a comfortable task instead of an important one', 'Wednesday: Complete one important task before checking email', 'Thursday: Say no to one request that doesn\'t align with priorities', 'Friday: Review: what percentage of your week was truly meaningful work?', 'Saturday: What would you stop doing if you had to choose?', 'Sunday: Plan next week with priorities first, then everything else'],
        real_world_application: 'Complete the 7-day time audit. Identify the gap between stated priorities and actual time allocation.',
        reinforcement: 'Review the time audit together. The gap between categories A+B and C+D is a measure of execution alignment.',
        success_indicators: ['Time audit completed for at least 5 days', 'Participant identifies top 3 time-wasting patterns', 'At least one low-value activity eliminated or reduced'],
        completion_criteria: 'The participant can describe their actual time allocation and has made at least one structural change to improve it.',
        source_experts: ['Greg McKeown', 'Peter Drucker', 'Dan Sullivan'],
      },
      {
        week_number: 6, title: 'Discipline and Consistency',
        subtitle: 'Building sustainable practices, not willpower marathons',
        objectives: ['Understand why willpower fails', 'Design environment for desired behavior', 'Stack new habits onto existing routines', 'Practice consistency over intensity'],
        key_principles: ['Identity-based habits (Clear)', 'Tiny Habits — make it easy to start (Fogg)', 'Environment design beats willpower'],
        coaching_playbook: 'COACHING APPROACH: Explore where the participant relies on willpower vs systems. Challenge the belief that more effort = better results. Ask: "What habit have you successfully maintained? What made that one work?" Use that success pattern to design new habits.',
        exercises: ['Identify your 3 most important daily practices', 'Reduce each to its minimum viable version (2-minute rule)', 'Stack each onto an existing habit', 'Track completion for 7 days with a simple yes/no'],
        daily_cards: ['Monday: What is the smallest version of your most important practice?', 'Tuesday: Do only the minimum viable version today', 'Wednesday: Notice: did reducing the bar make it easier to start?', 'Thursday: What environment change would make your desired behavior automatic?', 'Friday: How many days did you complete your minimum viable practices this week?', 'Saturday: Consistency check: are you doing something daily, or everything occasionally?', 'Sunday: Review and adjust: which practice needs redesigning?'],
        real_world_application: 'Maintain 3 minimum viable practices for 7 consecutive days. The measure is consistency, not intensity.',
        reinforcement: 'Review completion rate. If below 80%, the practices are too ambitious. Reduce further.',
        success_indicators: ['At least one practice maintained for 7 consecutive days', 'Participant can describe the difference between willpower and system design', 'Minimum viable versions defined for top 3 practices'],
        completion_criteria: 'The participant has established at least one sustainable daily practice using environment design rather than willpower.',
        source_experts: ['James Clear', 'BJ Fogg'],
      },
      {
        week_number: 7, title: 'Redefining Success and Failure',
        subtitle: 'Separating learning from judgment',
        objectives: ['Develop a constructive relationship with setbacks', 'Practice separating events from interpretations', 'Build resilience through reframing, not denial', 'Establish a personal standard of success beyond external validation'],
        key_principles: ['Learned optimism: explanatory style shapes behavior (Seligman)', 'Failure is information, not identity', 'Stoic separation of event and interpretation (Marcus Aurelius)'],
        coaching_playbook: 'COACHING APPROACH: Explore a recent setback in detail. Apply the PLAY framework. Ask: "What actually happened? What did you conclude? Are those the same thing?" Challenge catastrophizing gently.',
        exercises: ['Setback Reframe: take a recent failure and separate fact from interpretation', 'The Tennis Test: how do you recover after a bad point? Apply the same approach to business', 'Practice Gallwey\'s between-point reset in one non-tennis situation', 'Write down what you learned from your biggest setback this year'],
        daily_cards: ['Monday: Notice how you talk to yourself after a mistake', 'Tuesday: Practice the 3-second reset after something goes wrong', 'Wednesday: What would you tell a friend in this same situation?', 'Thursday: Find the useful information in a recent disappointment', 'Friday: How quickly did you recover from setbacks this week compared to before?', 'Saturday: What is your personal definition of success, independent of others?', 'Sunday: Review: has your relationship with failure shifted?'],
        real_world_application: 'Apply the between-point reset to one real-world setback this week. Measure recovery time.',
        reinforcement: 'Compare recovery patterns. Is recovery faster in some domains than others? What accounts for the difference?',
        success_indicators: ['Participant can separate a setback into event, interpretation, emotion, and chosen response', 'Recovery time from setbacks is measurably shorter than Week 1', 'Participant has articulated a personal definition of success'],
        completion_criteria: 'The participant responds to setbacks with factual assessment rather than identity-level judgment.',
        source_experts: ['Martin Seligman', 'Timothy Gallwey', 'Marcus Aurelius'],
      },
      {
        week_number: 8, title: 'Presence, Acceptance and Surrender',
        subtitle: 'Acting from clarity, not from anxiety or attachment',
        objectives: ['Practice present-moment awareness in daily activities', 'Distinguish acceptance from passivity', 'Release attachment to specific outcomes while maintaining ambition', 'Identify where control-seeking creates more problems than it solves'],
        key_principles: ['Surrender is not giving up — it is releasing resistance (Singer)', 'What you resist persists', 'Composure under pressure is a skill, not a personality trait (Stoics)'],
        coaching_playbook: 'COACHING APPROACH: This is where the participant\'s spiritual knowledge (Singer, Ghiyam, Tolle) meets practical application. The challenge: they know these concepts intellectually but struggle to live them under pressure.',
        exercises: ['Intentional Non-Control Practice: release one situation daily', 'Morning presence practice: 5 minutes of observation without agenda', 'The Control Audit: list 5 things you\'re trying to control and assess which are actually within your control', 'Practice acting with full effort while releasing attachment to the result'],
        daily_cards: ['Monday: Choose one situation and let it unfold without managing it', 'Tuesday: Notice when you plan your response while someone is still speaking', 'Wednesday: Practice 5 minutes of doing nothing — no phone, no planning', 'Thursday: Take action on something important while genuinely accepting any outcome', 'Friday: What happened when you released control this week?', 'Saturday: Where is the line between acceptance and passivity for you?', 'Sunday: Review: when was presence easiest? When was it hardest?'],
        real_world_application: 'Practice the Intentional Non-Control exercise daily. Record what happened vs what you feared.',
        reinforcement: 'Review: when you stopped controlling, did the feared outcome materialize? What actually happened?',
        success_indicators: ['Daily non-control practice completed for 5+ days', 'Participant can distinguish acceptance from avoidance in their own behavior', 'Participant identifies one area where releasing control produced a better outcome'],
        completion_criteria: 'The participant has practiced genuine surrender in at least one meaningful situation and can articulate the difference between acceptance and passivity.',
        source_experts: ['Michael Singer', 'Eckhart Tolle', 'Marcus Aurelius', 'Epictetus'],
      },
      {
        week_number: 9, title: 'Confidence and Authentic Connection',
        subtitle: 'Expressing yourself genuinely in relationships and professional contexts',
        objectives: ['Build confidence through evidence-based self-trust', 'Practice authentic self-expression in low-stakes situations', 'Develop comfort with vulnerability', 'Improve communication effectiveness'],
        key_principles: ['Confidence follows action (Bandura)', 'Authenticity attracts compatible people (Manson)', 'Vulnerability is not weakness — it is clarity about what matters (Brown)'],
        coaching_playbook: 'COACHING APPROACH: Explore where the participant edits themselves — in business, in dating, in friendships. Ask: "Where do you hold back? What do you think would happen if you said what you actually think?"',
        exercises: ['Authenticity Audit: identify 3 situations where you edit yourself', 'Express one genuine opinion daily without hedging', 'Comfortable with No: make 2 personal asks that require vulnerability', 'Practice one difficult conversation using NVC framework'],
        daily_cards: ['Monday: Express one opinion you\'d normally keep to yourself', 'Tuesday: Ask for something personally important without justifying it', 'Wednesday: Notice when you change your behavior based on who you\'re with', 'Thursday: Have one conversation where you listen more than you speak', 'Friday: What happened when you showed up authentically this week?', 'Saturday: Who in your life sees the real you? Who sees an edited version?', 'Sunday: Review: is authenticity becoming easier or harder?'],
        real_world_application: 'Have one conversation this week where you say something genuinely important to you. Not rehearsed, not edited.',
        reinforcement: 'Follow up: What did you say? How did they respond? Was the experience as risky as anticipated?',
        success_indicators: ['At least 3 authentic expressions completed', 'One vulnerable conversation had', 'Participant can describe the gap between edited and authentic self'],
        completion_criteria: 'The participant has practiced genuine self-expression in at least one meaningful relationship context.',
        source_experts: ['Albert Bandura', 'Mark Manson', 'Marshall Rosenberg'],
      },
      {
        week_number: 10, title: 'Designing a Meaningful Life',
        subtitle: 'Aligning daily decisions with long-term purpose',
        objectives: ['Revisit and update the personal vision from Discovery', 'Align weekly activities with stated values', 'Make deliberate choices about time, energy, and relationships', 'Practice saying no to good opportunities to protect great ones'],
        key_principles: ['Essentialism (McKeown)', 'The Lived Values Test', 'Meaning comes from engagement, not achievement (Frankl)'],
        coaching_playbook: 'COACHING APPROACH: Revisit the vision from Discovery Session 1. Ask: "Has your definition of success changed since we started? How?" Use The Lived Values Test to audit alignment.',
        exercises: ['The Lived Values Test: compare stated values to actual time allocation', 'Vision revision: update or confirm the vision from Discovery', 'Design your ideal week — then compare to your actual week', 'Identify and eliminate one commitment that conflicts with your values'],
        daily_cards: ['Monday: What would your ideal Tuesday look like?', 'Tuesday: Live as close to that ideal as possible', 'Wednesday: What is one commitment you maintain out of obligation, not choice?', 'Thursday: If you had 5 years left, what would you stop doing?', 'Friday: What did you choose this week vs what chose you?', 'Saturday: Review your Lived Values Test — are the gaps closing?', 'Sunday: What is one structural change that would better align your life with your values?'],
        real_world_application: 'Complete the Lived Values Test. Identify the largest gap between a stated value and actual behavior. Make one change.',
        reinforcement: 'Review progress on closing the values-behavior gap. This is a leading indicator of transformation.',
        success_indicators: ['Lived Values Test completed', 'Vision statement reviewed and updated', 'One structural change made to improve alignment'],
        completion_criteria: 'The participant has a clear, updated vision and has made at least one concrete change to align daily behavior with stated values.',
        source_experts: ['Greg McKeown', 'Viktor Frankl', 'James Clear'],
      },
      {
        week_number: 11, title: 'Expanding Your Potential',
        subtitle: 'Pushing beyond comfortable capability',
        objectives: ['Identify areas where current capability exceeds current ambition', 'Design a stretch challenge that is uncomfortable but achievable', 'Practice deliberate practice principles', 'Build evidence that you are capable of more than you typically attempt'],
        key_principles: ['Deliberate practice at the edge of ability (Ericsson)', 'Flow requires challenge matching skill (Csikszentmihalyi)', 'Growth happens at the boundary of comfort and discomfort'],
        coaching_playbook: 'COACHING APPROACH: At this point the participant has 10 weeks of evidence. Use it. Ask: "Looking at your Evidence Journal, your experiments, your commitments — what have you proven you\'re capable of?" Then push further.',
        exercises: ['Capability Inventory: list 10 things you\'ve proven you can do', 'Design one stretch challenge for the next 7 days', 'Practice deliberate practice: focused, effortful work at the edge of ability', 'Review the full Evidence Journal — what does the pattern tell you?'],
        daily_cards: ['Monday: What is one thing you\'re capable of but haven\'t attempted?', 'Tuesday: Take one step toward the stretch challenge', 'Wednesday: Notice: what does "edge of comfort" feel like in your body?', 'Thursday: Push 10% beyond your normal effort in one area', 'Friday: What happened when you stretched?', 'Saturday: Compare who you are now to who you were in Week 1', 'Sunday: What stretch challenge would you set for yourself next?'],
        real_world_application: 'Complete the stretch challenge. The measure is not whether you succeed but whether you attempt something beyond your usual range.',
        reinforcement: 'Review: What did the stretch teach you about your actual capability vs your assumed limitations?',
        success_indicators: ['Stretch challenge attempted', 'Evidence Journal reviewed — pattern articulated', 'Participant can describe how their self-perception has evolved'],
        completion_criteria: 'The participant has attempted something beyond their usual comfort zone and can articulate what they learned about their capability.',
        source_experts: ['Anders Ericsson', 'Mihaly Csikszentmihalyi', 'Carol Dweck'],
      },
      {
        week_number: 12, title: 'Personal Operating Model Integration',
        subtitle: 'Consolidating discoveries into a sustainable way of living',
        objectives: ['Review and finalize the personal operating model', 'Establish ongoing practices that will outlast the program', 'Create a personal development system, not a checklist', 'Define what continued growth looks like without formal coaching'],
        key_principles: ['Sustainable change requires identity shift, not just behavior change (Clear)', 'The goal of coaching is independence from the coach', 'Integration means the practices become who you are, not what you do'],
        coaching_playbook: 'COACHING APPROACH: This is the synthesis session. Review every element of the operating model. Ask: "What did we get right? What did I misunderstand? What has changed about you?" Present the transformation evidence.',
        exercises: ['Personal Operating Model Review: approve or revise every dimension', 'Practice Sustainability Audit: which of your new practices will you maintain?', 'Design your post-program routine — what stays, what adjusts?', '12-week transformation review: before vs after in each domain'],
        daily_cards: ['Monday: Review Week 1 observations — what has changed?', 'Tuesday: Which practices have become automatic?', 'Wednesday: Which practices still require effort? Why?', 'Thursday: What would you coach yourself on?', 'Friday: Write a letter to yourself from Week 1', 'Saturday: Define your ongoing personal development practice', 'Sunday: What does the next 12 weeks look like?'],
        real_world_application: 'Complete the 12-week transformation review. Identify concrete behavioral changes across all life domains.',
        reinforcement: 'Transition to integration phase: weekly or as-needed coaching, self-directed practice, reinforcement of established patterns.',
        success_indicators: ['Operating model reviewed and approved', 'At least 3 sustainable practices identified', 'Transformation evidence documented across multiple domains', 'Post-program routine designed'],
        completion_criteria: 'The participant has a reviewed, approved personal operating model and a sustainable set of practices for continued growth.',
        source_experts: ['James Clear', 'Timothy Gallwey', 'Michael Singer'],
      },
    ];

    // Insert all 12 weeks (non-destructive — ON CONFLICT DO NOTHING)
    const results = [];
    for (const week of curriculum) {
      const { data, error } = await supabase
        .from('coaching_modules')
        .upsert({
          user_id: userId,
          program_slug: 'personal-mastery',
          ...week,
        }, { onConflict: 'user_id,program_slug,week_number', ignoreDuplicates: true })
        .select('week_number, title');

      if (error) {
        results.push({ week: week.week_number, error: error.message });
      } else {
        results.push({ week: week.week_number, title: week.title, status: 'inserted' });
      }
    }

    // Verify final count
    const { data: final } = await supabase
      .from('coaching_modules')
      .select('week_number, title')
      .eq('user_id', userId)
      .eq('program_slug', 'personal-mastery')
      .order('week_number');

    return new Response(JSON.stringify({
      status: 'seeded',
      total_weeks: final?.length || 0,
      modules: final,
      details: results,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
