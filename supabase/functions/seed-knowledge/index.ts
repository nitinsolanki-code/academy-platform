import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// ─── SPECIALIST INTERVENTION PLAYBOOKS ───
// Three programs currently have zero interventions: Communication & Influence,
// Financial & Entrepreneurship, Sales & Deal Mastery.
// Also enriching Dating (1→4), Spiritual (2→5), Health (1→4), Mental (3→6)

const INTERVENTIONS = [
  // ══════════════════════════════════════════════════
  // COMMUNICATION & INFLUENCE (0 → 6 interventions)
  // ══════════════════════════════════════════════════
  {
    stable_id: 'ci-int-001',
    name: 'Difficult Conversation Rehearsal',
    description: 'Structured practice for high-stakes conversations — performance reviews, boundary-setting, delivering bad news, or requesting change. Uses roleplay with progressive difficulty.',
    barrier_type: 'avoidance',
    use_when: 'The participant avoids or delays a conversation they know they need to have. Signs: "I should talk to them but...", mentions of dreading a discussion, or repeated frustration with someone they haven\'t addressed.',
    steps: JSON.stringify([
      'Identify the specific conversation and what makes it difficult',
      'Clarify the desired outcome vs. the feared outcome',
      'Draft the opening statement — name the issue without blame',
      'Rehearse the response to likely pushback or emotional reactions',
      'Practice maintaining presence when triggered (pause, breathe, restate)',
      'Identify the minimum acceptable outcome vs. ideal outcome',
      'Set a specific date and context for the real conversation',
      'Debrief after: what actually happened vs. what was feared'
    ]),
    do_not_use_when: 'The person faces genuine safety risk from the other party. When the conversation involves potential violence, abuse of power where the participant has no recourse, or situations requiring legal counsel.',
    reinforcement_strategy: 'Track conversation courage — how many difficult conversations were initiated vs. avoided. Celebrate attempts regardless of outcome.',
    programs: ['communication-influence']
  },
  {
    stable_id: 'ci-int-002',
    name: 'Listening Depth Ladder',
    description: 'Progressive listening exercise moving from surface-level hearing to empathic understanding. Based on Nichols\' levels of listening and Rogers\' active listening.',
    barrier_type: 'skill_gap',
    use_when: 'The participant reports that conversations don\'t go deep, that people don\'t open up to them, or they catch themselves planning their response while others speak.',
    steps: JSON.stringify([
      'Assess current listening habit: "What do you typically do while someone else is talking?"',
      'Introduce the four levels: hearing → understanding → evaluating → responding with empathy',
      'Practice Level 1: Repeat back what was said (content mirroring)',
      'Practice Level 2: Name the emotion behind the words (emotional attunement)',
      'Practice Level 3: Reflect the unspoken concern or need (empathic reflection)',
      'Assign a real-world practice: one conversation where the goal is zero advice, only understanding',
      'Debrief: "What did you learn that you would have missed?"'
    ]),
    do_not_use_when: 'The participant is in a situation requiring them to give clear directives or make a quick decision. Not appropriate in crisis or emergency communication contexts.',
    reinforcement_strategy: 'Ask about specific listening moments. Track whether others share more with them over time.',
    programs: ['communication-influence']
  },
  {
    stable_id: 'ci-int-003',
    name: 'Executive Presence Audit',
    description: 'Systematic assessment and development of the three dimensions of executive presence: gravitas (how you act), communication (how you speak), and appearance (how you show up).',
    barrier_type: 'awareness',
    use_when: 'The participant wants to be taken more seriously, feels overlooked in meetings, struggles to command a room, or is preparing for leadership visibility (board presentations, investor meetings, media).',
    steps: JSON.stringify([
      'Self-assess across the three dimensions: gravitas, communication, appearance',
      'Identify the gap: "Where do you lose people\'s attention or respect?"',
      'Gravitas work: Practice speaking with conviction — eliminate hedging language ("I think maybe", "sort of")',
      'Communication work: Structure messages as Headline → Evidence → Implication → Action',
      'Presence work: Identify physical habits that undermine authority (looking down, fidgeting, rushing)',
      'Practice the "first 30 seconds" — how you enter a room and open a conversation',
      'Get feedback from a trusted observer on one specific behavior change',
      'Iterate: Which dimension improved most? Which needs continued work?'
    ]),
    do_not_use_when: 'The participant is performing well but has impostor syndrome about their presence. Focus on confidence-building rather than behavioral change.',
    reinforcement_strategy: 'Track specific moments of felt presence vs. diminishment. Celebrate behavioral experiments.',
    programs: ['communication-influence']
  },
  {
    stable_id: 'ci-int-004',
    name: 'Influence Without Authority Map',
    description: 'Strategic approach to achieving outcomes when you lack positional power — through relationship mapping, stakeholder alignment, and persuasion sequence design. Based on Cohen & Bradford\'s influence model.',
    barrier_type: 'strategic',
    use_when: 'The participant needs to get buy-in, approval, or cooperation from people they don\'t manage. Common in cross-functional projects, vendor relationships, peer leadership, or upward influence.',
    steps: JSON.stringify([
      'Map the decision: Who decides? Who influences the decision? Who can block?',
      'For each stakeholder: What do they value? What are they worried about?',
      'Identify what you can offer that they need (the "currency of exchange")',
      'Design the conversation sequence — who to approach first, what to ask',
      'Practice the ask: Frame it as mutual benefit, not a favor',
      'Anticipate objections and prepare one-sentence responses',
      'Execute the influence plan with specific timelines',
      'Debrief: What worked? What resistance was unexpected?'
    ]),
    do_not_use_when: 'The participant has legitimate authority and should exercise it directly. Also inappropriate when the influence goal is manipulative or deceptive.',
    reinforcement_strategy: 'Build an ongoing stakeholder map. Track influence attempts and outcomes. Notice which currencies work with which people.',
    programs: ['communication-influence']
  },
  {
    stable_id: 'ci-int-005',
    name: 'Story Structure Sprint',
    description: 'Rapid development of a personal or professional narrative using the Story Spine framework. Transforms abstract points into memorable, persuasive stories for presentations, pitches, and leadership moments.',
    barrier_type: 'skill_gap',
    use_when: 'The participant communicates in data and bullet points but fails to engage emotionally. Preparing for a talk, pitch, or any situation where connection matters more than information transfer.',
    steps: JSON.stringify([
      'Identify the message: What one thing must the audience remember?',
      'Find the story: "What experience taught you this?"',
      'Apply Story Spine: Once upon a time... Every day... Until one day... Because of that... Until finally... And ever since then...',
      'Trim to 90 seconds — a story that takes longer loses the room',
      'Practice the emotional turn: Where does the story pivot from problem to insight?',
      'Test: Tell it to someone and ask "What did you take away?"',
      'Refine based on what landed vs. what was missed'
    ]),
    do_not_use_when: 'The situation calls for brevity and precision — financial reports, compliance communications, emergency instructions.',
    reinforcement_strategy: 'Build a personal story library. Each story is tagged by lesson and audience. The goal is 5-7 go-to stories.',
    programs: ['communication-influence']
  },
  {
    stable_id: 'ci-int-006',
    name: 'Feedback Delivery Framework',
    description: 'Structured approach to giving feedback that changes behavior without damaging relationships. Combines SBI (Situation-Behavior-Impact) with feedforward principles.',
    barrier_type: 'avoidance',
    use_when: 'The participant needs to give feedback but worries about the reaction, or has given feedback that was received poorly. Also when they receive feedback defensively.',
    steps: JSON.stringify([
      'Clarify intent: Is this about improving their performance or venting your frustration?',
      'Structure using SBI: "In [situation], when you [specific behavior], the impact was [concrete effect]"',
      'Replace judgment with observation: "You were rude" → "You interrupted three times in the meeting"',
      'Ask before telling: "Can I share an observation?" creates permission',
      'Feedforward: Suggest what to do differently, not just what went wrong',
      'Practice receiving: "What\'s your perspective?" — make it a dialogue',
      'Follow up within a week to reinforce the change you see'
    ]),
    do_not_use_when: 'The participant is not in a position where giving feedback is appropriate or safe. If the power dynamic is reversed and there is retaliation risk.',
    reinforcement_strategy: 'Track feedback given vs. avoided. Note reactions and relationship quality after feedback conversations.',
    programs: ['communication-influence']
  },

  // ══════════════════════════════════════════════════
  // FINANCIAL & ENTREPRENEURSHIP (0 → 6 interventions)
  // ══════════════════════════════════════════════════
  {
    stable_id: 'fe-int-001',
    name: 'Decision Journal Protocol',
    description: 'Systematic decision-making framework for financial and business decisions. Documents the decision context, reasoning, expected outcomes, and actual results to build calibrated judgment over time. Based on Kahneman\'s pre-mortem and Dalio\'s principles.',
    barrier_type: 'cognitive',
    use_when: 'The participant faces a significant financial or business decision and tends to either overthink (analysis paralysis) or underthink (impulse decisions). Also when they repeatedly make the same type of mistake.',
    steps: JSON.stringify([
      'Define the decision precisely: What exactly are you deciding? By when?',
      'List what you know and what you don\'t know — separate facts from assumptions',
      'Identify the 2-3 most likely outcomes and their probabilities (force a number)',
      'Pre-mortem: "If this fails in 12 months, what went wrong?"',
      'Pre-parade: "If this succeeds beyond expectations, what made it work?"',
      'Write down: What would change your mind? What evidence would make you reverse this?',
      'Make the decision and record your confidence level (1-10)',
      'Set a review date to compare actual outcome vs. prediction'
    ]),
    do_not_use_when: 'The decision is trivial or easily reversible. Also not appropriate when the participant needs to act immediately in a crisis.',
    reinforcement_strategy: 'Build a decision journal. Review quarterly: Where was your judgment accurate? Where did you systematically miscalibrate?',
    programs: ['financial-entrepreneurship']
  },
  {
    stable_id: 'fe-int-002',
    name: 'Revenue Model Stress Test',
    description: 'Systematic challenge of business model assumptions — revenue drivers, cost structure, unit economics, and growth assumptions. Forces the participant to confront the gap between aspiration and evidence.',
    barrier_type: 'cognitive',
    use_when: 'The participant is planning a business, evaluating a deal, or investing, and their projections seem based on hope rather than evidence. Signs: round numbers, hockey-stick growth, or inability to explain assumptions.',
    steps: JSON.stringify([
      'State the revenue model in one sentence: "We make money by [X] from [customer] at [price]"',
      'Identify the three biggest assumptions embedded in that sentence',
      'For each assumption: What evidence supports it? What evidence contradicts it?',
      'Calculate unit economics: What does it cost to acquire, serve, and retain one customer?',
      'Stress test: What if revenue is 50% of your projection? Can the business survive?',
      'Identify the cheapest, fastest experiment to test the riskiest assumption',
      'Design the test with a specific success/failure threshold before running it',
      'If the participant has actual revenue: analyze variance between projected and actual'
    ]),
    do_not_use_when: 'The participant is in ideation phase and needs creative freedom before validation. Wait until they\'ve committed to a direction.',
    reinforcement_strategy: 'Track assumptions tested vs. assumptions still untested. Celebrate disconfirming evidence — it\'s the most valuable kind.',
    programs: ['financial-entrepreneurship']
  },
  {
    stable_id: 'fe-int-003',
    name: 'Cash Flow Reality Check',
    description: 'Grounding exercise for personal or business financial health. Confronts the gap between perceived and actual financial position using real numbers, not feelings.',
    barrier_type: 'avoidance',
    use_when: 'The participant avoids looking at their finances, uses vague language about money ("it should be fine", "roughly okay"), or makes spending decisions without knowing their actual position.',
    steps: JSON.stringify([
      'Start with one question: "Do you know your exact monthly burn rate?"',
      'If no: "That\'s the first thing to solve. Everything else is guessing."',
      'Calculate: Monthly income (all sources) minus monthly obligations (all commitments)',
      'Identify the gap between what they think they spend and what they actually spend',
      'Find the three largest discretionary expenses — are they intentional?',
      'Calculate runway: At current burn rate, how many months before constraints bite?',
      'Set one specific financial boundary for the next 30 days',
      'Review in 30 days: Did the boundary hold? What did you learn about your relationship with money?'
    ]),
    do_not_use_when: 'The participant is in acute financial crisis (can\'t make rent, facing collections). Refer to concrete financial counseling resources instead.',
    reinforcement_strategy: 'Monthly check-in on the one number that matters most to them. Progress measured by financial clarity, not just wealth.',
    programs: ['financial-entrepreneurship']
  },
  {
    stable_id: 'fe-int-004',
    name: 'Partnership Due Diligence Conversation',
    description: 'Structured framework for evaluating potential business partners, investors, or deal counterparts. Based on the principle that most failed partnerships fail because of unasked questions, not unexpected answers.',
    barrier_type: 'strategic',
    use_when: 'The participant is considering a partnership, joint venture, investment, or any significant business relationship. Especially when excitement is high and due diligence is low.',
    steps: JSON.stringify([
      'List what you know about this person/entity — separate observed from told',
      'The five questions you must ask before committing: 1) What does success look like to you? 2) What would make you walk away? 3) How do you handle disagreements? 4) What\'s your timeline and exit plan? 5) Who else is involved and what are their expectations?',
      'Reference check: Talk to someone who has worked with them before (not someone they referred)',
      'Structure check: What happens if one party wants out? Is that written down?',
      'Incentive alignment: Do you both make money the same way? If not, where do interests diverge?',
      'The 48-hour rule: After the final meeting, wait 48 hours before committing. Write down concerns that emerge.',
      'Red flag review: Does anything feel rushed? Are questions being deflected?'
    ]),
    do_not_use_when: 'The partnership is already committed and the participant needs to make it work rather than re-evaluate. Focus on communication and alignment instead.',
    reinforcement_strategy: 'Build a dealbook: each opportunity evaluated with these questions. Review past deals against the framework — what did due diligence catch or miss?',
    programs: ['financial-entrepreneurship']
  },
  {
    stable_id: 'fe-int-005',
    name: 'Opportunity Cost Visualization',
    description: 'Exercise to make the invisible cost of decisions visible. Every yes is a no to something else. Helps participants who overcommit, chase too many opportunities, or fail to prioritize.',
    barrier_type: 'cognitive',
    use_when: 'The participant is spread across too many projects, says yes to everything, or evaluates opportunities in isolation without considering what they displace.',
    steps: JSON.stringify([
      'List every active commitment: projects, ventures, roles, obligations',
      'For each: How many hours per week does it actually consume?',
      'Total the hours. Compare to available hours. Where is the deficit?',
      'Force-rank by: Which of these creates the most value per hour invested?',
      'Identify the bottom 20%: What would happen if you stopped these tomorrow?',
      'The displacement question: "If I say yes to this new opportunity, what existing commitment suffers?"',
      'Commit to one specific "no" or "stop" this week',
      'Review: Did saying no to that actually free capacity? What did you do with it?'
    ]),
    do_not_use_when: 'The participant has capacity and needs encouragement to pursue more, not less. This intervention assumes overcommitment.',
    reinforcement_strategy: 'Weekly review of time allocation vs. priority alignment. Celebrate intentional nos.',
    programs: ['financial-entrepreneurship']
  },
  {
    stable_id: 'fe-int-006',
    name: 'Pricing Courage Workshop',
    description: 'Addresses the common entrepreneurial barrier of underpricing services, undervaluing expertise, or accepting unfavorable terms out of fear of losing the deal.',
    barrier_type: 'fear',
    use_when: 'The participant consistently undercharges, discounts without being asked, or accepts terms they resent. Signs: "I should charge more but...", comparisons to cheaper competitors, or discomfort stating their price.',
    steps: JSON.stringify([
      'State your current price/rate and what you believe it should be',
      'Calculate the evidence: What results do you deliver? What would it cost to replace you?',
      'Identify the belief: "If I charge more, [what do you fear will happen]?"',
      'Reality-test the belief: Has anyone actually said no because of price? How many?',
      'Practice saying the higher number out loud — three times, without justification',
      'Role-play: "My rate for this engagement is [X]." Full stop. No apology, no discount offer.',
      'Test with one real opportunity at the new price',
      'Debrief: What actually happened? Was the fear justified?'
    ]),
    do_not_use_when: 'The participant is genuinely overpriced for their market and skill level. If their pricing problem is lack of value delivery, address that first.',
    reinforcement_strategy: 'Track pricing experiments: price quoted, price accepted, margin. Notice the pattern between confidence and close rate.',
    programs: ['financial-entrepreneurship']
  },

  // ══════════════════════════════════════════════════
  // SALES & DEAL MASTERY (0 → 6 interventions)
  // ══════════════════════════════════════════════════
  {
    stable_id: 'sd-int-001',
    name: 'Pipeline Reality Audit',
    description: 'Honest assessment of the sales pipeline — separating real opportunities from wishful thinking. Forces qualification rigor and identifies where deals actually die.',
    barrier_type: 'cognitive',
    use_when: 'The participant has a pipeline that isn\'t converting, keeps "working" opportunities that never close, or can\'t explain why deals stall. Signs: vague deal stages, no defined next actions, or perpetual "follow-up" mode.',
    steps: JSON.stringify([
      'List every active opportunity with: prospect name, potential value, and time in pipeline',
      'For each opportunity, answer honestly: 1) Have you spoken to the actual decision-maker? 2) Do they have budget allocated? 3) Is there a compelling event (deadline, pain, trigger)?  4) Have they told you what happens if they do nothing?',
      'Score each deal: Yes to all 4 = Active. Yes to 2-3 = Developing. Yes to 0-1 = Stalled.',
      'Stalled deals: Either advance them this week (specific action) or move them out',
      'Identify your conversion bottleneck: Where do most deals die? First meeting → proposal? Proposal → close?',
      'Create one specific action for each Active deal with a date',
      'Set a "pipeline hygiene" day — weekly, remove anything that hasn\'t progressed in 30 days'
    ]),
    do_not_use_when: 'The participant is just starting sales and has no pipeline yet. Focus on prospecting and opportunity creation first.',
    reinforcement_strategy: 'Weekly pipeline review: how many advanced, how many removed, what\'s the conversion rate by stage? The pipeline never lies.',
    programs: ['sales-deals']
  },
  {
    stable_id: 'sd-int-002',
    name: 'Discovery Question Depth Drill',
    description: 'Progressive questioning technique that moves from surface problems to underlying motivations. Based on the principle that great salespeople don\'t pitch — they help buyers discover their own urgency.',
    barrier_type: 'skill_gap',
    use_when: 'The participant jumps to solutions too quickly, presents features before understanding needs, or gets positive meetings that don\'t convert because the buyer didn\'t feel understood.',
    steps: JSON.stringify([
      'Start with the presenting problem: "What prompted you to look at this now?"',
      'Go one level deeper: "What happens if you don\'t solve this?" (consequence question)',
      'Go another level: "How does that affect you personally?" (personal impact)',
      'The quantification question: "What is this costing you in time/money/opportunity right now?"',
      'The vision question: "If this were solved perfectly, what would be different?"',
      'Practice the pause: After asking, wait. Count to 5 silently. The buyer fills the silence with truth.',
      'Identify the question you\'re most afraid to ask — that\'s usually the most important one',
      'Practice in a low-stakes conversation before using in a real deal'
    ]),
    do_not_use_when: 'The buyer is already committed and asking for a proposal. Over-discovering a ready buyer frustrates them. Also not appropriate in transactional sales.',
    reinforcement_strategy: 'Track the depth of discovery conversations — how many questions deep did you get? What did you learn at level 3 that you wouldn\'t have at level 1?',
    programs: ['sales-deals']
  },
  {
    stable_id: 'sd-int-003',
    name: 'Objection Reframe Practice',
    description: 'Systematic approach to handling objections by reframing them as requests for more information rather than rejections. Transforms the most feared part of sales into the most productive.',
    barrier_type: 'fear',
    use_when: 'The participant freezes, gets defensive, or capitulates (discounts immediately) when facing objections. Common objections: "too expensive", "need to think about it", "we\'re happy with our current provider".',
    steps: JSON.stringify([
      'List the 5 objections you hear most often',
      'For each: What is the buyer actually saying? (usually not what the words say)',
      '"Too expensive" = "I don\'t see enough value" or "I need to justify this to someone"',
      '"Need to think about it" = "Something is unresolved" or "I don\'t want to say no to your face"',
      'Practice the universal response: "That makes sense. Help me understand — what specifically concerns you?"',
      'Never argue with the objection. Agree with the feeling, then explore the specifics.',
      'Role-play the top 3 objections until the response feels natural, not rehearsed',
      'After a real objection: What was the real concern underneath? How did you respond?'
    ]),
    do_not_use_when: 'The objection is legitimate and the deal is not a good fit. Pushing past a genuine mismatch damages credibility.',
    reinforcement_strategy: 'Track objections heard and how they were handled. Notice which reframes actually advanced the conversation vs. which fell flat.',
    programs: ['sales-deals']
  },
  {
    stable_id: 'sd-int-004',
    name: 'Negotiation Preparation Checklist',
    description: 'Pre-negotiation framework that ensures the participant enters every significant negotiation with clarity on their position, their counterpart\'s position, and the zone of possible agreement. Based on Fisher & Ury\'s principled negotiation.',
    barrier_type: 'strategic',
    use_when: 'The participant has an upcoming negotiation — pricing, contract terms, partnership terms, salary, vendor agreements — and either over-prepares on details while missing strategy, or under-prepares entirely.',
    steps: JSON.stringify([
      'Define your BATNA: What is your best alternative if this deal falls through?',
      'Define their BATNA: What is their best alternative if the deal falls through?',
      'Identify your must-haves vs. nice-to-haves. Be honest — most "must-haves" aren\'t.',
      'Anticipate their must-haves. What do they need to call this a win?',
      'Find the trades: What costs you little but matters to them? What costs them little but matters to you?',
      'Set your opening position and your walk-away point before the meeting starts',
      'Prepare your anchor: State your position first with confidence (the first number shapes the range)',
      'Practice one sentence: "I understand what you need. Here\'s what would work for both of us."'
    ]),
    do_not_use_when: 'The relationship is more important than the terms and a collaborative discussion serves better than structured negotiation.',
    reinforcement_strategy: 'Post-negotiation review: What did you get vs. your walk-away? Did you create value or just split it? Build a negotiation playbook.',
    programs: ['sales-deals']
  },
  {
    stable_id: 'sd-int-005',
    name: 'Prospecting Discipline System',
    description: 'Behavioral system for consistent outreach — the foundational sales habit most people avoid. Addresses the emotional resistance to rejection and the tendency to do "busy work" instead of revenue-generating activity.',
    barrier_type: 'avoidance',
    use_when: 'The participant knows they need to prospect but doesn\'t do it consistently. Signs: elaborate CRM updates, excessive research before reaching out, or a calendar full of internal meetings but no customer-facing activity.',
    steps: JSON.stringify([
      'Define your Ideal Customer Profile in one sentence: "I help [who] solve [what]"',
      'Set the daily number: How many new outreach attempts per day? Start with 5.',
      'Time-block: When exactly will you prospect? Mornings before email is best.',
      'Create 3 outreach templates: cold, warm (referral), and re-engagement',
      'The 3-touch rule: Reach out 3 times over 10 days. After 3 with no response, move on.',
      'Track inputs, not just outputs: Conversations started matters more than deals closed this week',
      'Identify your avoidance pattern: What do you do instead of prospecting? Name it.',
      'Accountability: Report your daily number to someone. The reporting is the discipline.'
    ]),
    do_not_use_when: 'The participant has a full pipeline and needs to focus on closing rather than opening. Also not appropriate if they need to fix their offering before creating more demand.',
    reinforcement_strategy: 'Daily outreach count. Weekly: how many conversations started? Monthly: pipeline growth from prospecting. The numbers don\'t lie.',
    programs: ['sales-deals']
  },
  {
    stable_id: 'sd-int-006',
    name: 'Close the Loop Protocol',
    description: 'Systematic approach to advancing deals from proposal to decision. Addresses the common failure of sending a proposal and "hoping" rather than creating a structured decision process.',
    barrier_type: 'avoidance',
    use_when: 'The participant sends proposals that go silent, struggles to ask for the decision, or doesn\'t know where deals stand because they\'re afraid to follow up.',
    steps: JSON.stringify([
      'Before sending any proposal: "When should I expect your decision?" — get a specific date',
      'At the same time: "Who else needs to review this?" — map the decision process',
      'Build a mutual action plan: What needs to happen, by when, by whom, for this to move forward?',
      'Follow up on the agreed date, not before: "We agreed to reconnect today. What questions came up?"',
      'If no response: One follow-up with new value (insight, case study, or relevant update), not "just checking in"',
      'The honest close: "Based on our conversations, do you want to move forward, or has something changed?"',
      'Practice saying: "A no is fine. What I can\'t work with is uncertainty."',
      'Win or lose: Ask "What drove your decision?" — the feedback is worth more than the deal.'
    ]),
    do_not_use_when: 'The relationship is brand new and pushing for a close would feel premature. Build trust and understanding first.',
    reinforcement_strategy: 'Track proposal-to-decision time. Track reasons for no-decision. The goal is faster, clearer outcomes — yes or no, not maybe.',
    programs: ['sales-deals']
  },

  // ══════════════════════════════════════════════════
  // DATING & RELATIONSHIPS (1 → 4: add 3 more)
  // ══════════════════════════════════════════════════
  {
    stable_id: 'dr-int-002',
    name: 'Vulnerability Gradient Exercise',
    description: 'Progressive self-disclosure practice that builds emotional intimacy without overwhelming either party. Based on Brené Brown\'s vulnerability research and Reis & Shaver\'s intimacy model.',
    barrier_type: 'fear',
    use_when: 'The participant keeps relationships at surface level, shares facts but not feelings, or attracts people then pushes them away when things get close. Signs: "I don\'t let people in", long dating history with no depth.',
    steps: JSON.stringify([
      'Assess current disclosure level: What\'s the most personal thing you\'ve shared with someone you\'re dating?',
      'Introduce the gradient: Facts → Opinions → Feelings → Fears → Needs',
      'Practice one level deeper than your comfort zone in the next conversation',
      'The reciprocity principle: Match their level of sharing, then go one step further',
      'Notice the urge to deflect with humor, change the subject, or go intellectual — that\'s the edge to work with',
      'Small vulnerability practice: Share one genuine feeling this week that you\'d normally keep to yourself',
      'Debrief: What happened when you shared? Did the connection deepen or was trust violated?'
    ]),
    do_not_use_when: 'The person the participant is dating has shown they can\'t be trusted with vulnerability — dismissing feelings, using disclosures against them, or sharing private information with others.',
    reinforcement_strategy: 'Track moments of genuine sharing vs. surface conversation. Notice how vulnerability changes the quality of connection.',
    programs: ['dating-relationships']
  },
  {
    stable_id: 'dr-int-003',
    name: 'Pattern Recognition Review',
    description: 'Structured analysis of relationship patterns — what types of people the participant is attracted to, where relationships typically fail, and what role the participant plays in the pattern.',
    barrier_type: 'awareness',
    use_when: 'The participant reports a repeated pattern — "I always pick the wrong person", "it always ends the same way", or "I keep attracting the same type". The pattern is the signal; the type is not the problem.',
    steps: JSON.stringify([
      'Map the last 3 significant relationships: What attracted you? What was the dynamic? How did it end?',
      'Identify the common thread: Not the other person\'s flaw, but your position in the pattern',
      'Common patterns: Rescuer (picking "projects"), Performer (earning love through achievement), Avoidant (leaving before being left), Merger (losing yourself)',
      'The function of the pattern: What does this pattern protect you from? What would you have to face without it?',
      'What would a healthy relationship look like? Not "who" but "how" — how would it feel?',
      'Identify one behavioral change that would break the pattern — not choosing differently, but showing up differently',
      'Practice the change in a low-stakes relationship first (friendship, colleague)'
    ]),
    do_not_use_when: 'The participant has had only one or two relationships — there isn\'t enough data for pattern recognition. Also be careful with recent breakups where grief should be processed first.',
    reinforcement_strategy: 'Notice when the old pattern impulse appears. Track moments of choosing differently. The goal is awareness, then choice.',
    programs: ['dating-relationships']
  },
  {
    stable_id: 'dr-int-004',
    name: 'Boundary Setting in Early Dating',
    description: 'Practical framework for establishing and communicating personal boundaries in new relationships. Addresses the common struggle between wanting to be liked and wanting to be respected.',
    barrier_type: 'avoidance',
    use_when: 'The participant over-accommodates in early dating, says yes when they mean no, tolerates behavior that bothers them to avoid conflict, or loses themselves to please a new partner.',
    steps: JSON.stringify([
      'Identify your three non-negotiables: What behaviors are deal-breakers regardless of how much you like someone?',
      'Distinguish preferences from boundaries: "I prefer texting" (preference) vs. "I won\'t tolerate being yelled at" (boundary)',
      'Practice stating a boundary without apology or justification: "That doesn\'t work for me"',
      'The early test: Intentionally introduce a small boundary in the first few dates. How they respond tells you everything.',
      'Notice boundary violations: canceled plans, disrespect for your time, pressure to move faster than you want',
      'Script: "I like spending time with you, and I also need [specific thing]. Can we work with that?"',
      'Debrief: Did the boundary hold? Did they respect it? How did you feel?'
    ]),
    do_not_use_when: 'The participant is using "boundaries" as emotional walls to avoid intimacy. If every boundary is about distance rather than respect, address the avoidance pattern first.',
    reinforcement_strategy: 'Track boundaries stated vs. accommodations made. Notice whether relationships with clear boundaries are actually better, not worse.',
    programs: ['dating-relationships']
  },

  // ══════════════════════════════════════════════════
  // SPIRITUAL MASTERY (2 → 5: add 3 more)
  // ══════════════════════════════════════════════════
  {
    stable_id: 'sm-int-003',
    name: 'Non-Attachment Experiment',
    description: 'Practical exercise in letting go of outcomes while maintaining committed action. Based on Stoic practice, Buddhist non-attachment, and Tolle\'s surrender teaching.',
    barrier_type: 'cognitive',
    use_when: 'The participant is consumed by an outcome they can\'t control — waiting for a response, anxious about a result, or unable to act because they\'re fixated on a specific scenario. Signs: rumination, checking behaviors, "what if" spirals.',
    steps: JSON.stringify([
      'Name the outcome you\'re attached to: "I need [X] to happen"',
      'The control test: What parts of this are within your control? What parts aren\'t?',
      'Full effort on controllables: Have you done everything within your power? If not, do it now.',
      'The release: "I have done my part. The outcome is not mine to control."',
      'Write the worst case: If the outcome you fear actually happens, then what? (usually survivable)',
      'The equanimity practice: For the next 24 hours, notice the urge to check/worry, acknowledge it, and return to the present task',
      'At the end: "What happened to my experience when I stopped trying to control the outcome?"'
    ]),
    do_not_use_when: 'The participant has not actually done their part — non-attachment is not passivity. If they\'re avoiding action and calling it surrender, address the avoidance first.',
    reinforcement_strategy: 'Track attachment spirals vs. moments of genuine equanimity. Notice the correlation between letting go and better outcomes.',
    programs: ['spiritual-mastery']
  },
  {
    stable_id: 'sm-int-004',
    name: 'Values Alignment Inventory',
    description: 'Deep exploration of the gap between stated values and lived behavior. Based on the Jungian shadow concept and Covey\'s principle-centered living.',
    barrier_type: 'awareness',
    use_when: 'The participant feels disconnected from purpose, makes decisions that don\'t feel right in retrospect, or senses a gap between who they want to be and how they actually live. Signs: restlessness, "is this all there is?", repeated compromises.',
    steps: JSON.stringify([
      'List your five most important values (without thinking too long — gut answers)',
      'For each: Score 1-10 how well your life currently reflects this value',
      'Find the biggest gap: Which value scores lowest? That\'s where the disconnect lives.',
      'The honesty question: "What am I doing regularly that contradicts this value?"',
      'The cost question: "What is this misalignment costing me — in energy, integrity, or meaning?"',
      'Identify one specific behavior change that would bring this value into daily practice',
      'The commitment: "This week, I will [specific action] because [this value] matters to me"',
      'Review: When you lived the value, how did it feel different?'
    ]),
    do_not_use_when: 'The participant is in survival mode where basic needs aren\'t met. Values work assumes a stable foundation.',
    reinforcement_strategy: 'Monthly values check: Are my actions aligned with what I say matters? Track alignment score over time.',
    programs: ['spiritual-mastery']
  },
  {
    stable_id: 'sm-int-005',
    name: 'Mortality Meditation',
    description: 'Guided reflection on impermanence as a catalyst for intentional living. Based on Stoic memento mori, Buddhist maranasati, and Yalom\'s existential confrontation with death.',
    barrier_type: 'awareness',
    use_when: 'The participant is drifting — going through motions, postponing meaningful action, or numbing themselves with busyness. Also when they face a significant life transition and need perspective.',
    steps: JSON.stringify([
      'The question: "If you had one year left, what would you stop doing immediately?"',
      'Follow up: "What would you start doing that you\'ve been postponing?"',
      'Notice what comes up: Regret (things undone), relief (things you\'d stop), or clarity (what matters)',
      'The relationship question: "Who would you call today? What would you say?"',
      'The legacy question: "What do you want to be remembered for — and are you building that now?"',
      'From the list of "things I\'d start": Pick one and begin it this week. Not dramatically — just begin.',
      'The daily practice: Each morning, "I am alive today. What is the most important use of this day?"'
    ]),
    do_not_use_when: 'The participant has recently lost someone close, is grieving, or has expressed suicidal ideation. This exercise requires emotional stability to be generative rather than destabilizing.',
    reinforcement_strategy: 'Weekly reflection: "Am I living with the urgency this exercise revealed?" Track the gap between intention and action.',
    programs: ['spiritual-mastery']
  },

  // ══════════════════════════════════════════════════
  // HEALTH & VITALITY (1 → 4: add 3 more)
  // ══════════════════════════════════════════════════
  {
    stable_id: 'hv-int-002',
    name: 'Energy Audit Protocol',
    description: 'Systematic assessment of daily energy patterns — what drains energy, what generates it, and how to restructure the day for sustained vitality rather than caffeine-fueled productivity.',
    barrier_type: 'awareness',
    use_when: 'The participant reports chronic fatigue, afternoon crashes, or the feeling that they\'re always running on empty. Signs: excessive caffeine reliance, inability to focus after lunch, weekend recovery mode.',
    steps: JSON.stringify([
      'Track energy on a 1-10 scale four times daily for 5 days (morning, midday, afternoon, evening)',
      'Identify the pattern: When is energy highest? When does it crash? What precedes each crash?',
      'Map energy drains: Which activities, people, or situations consistently lower your energy?',
      'Map energy sources: Which activities, people, or situations consistently raise your energy?',
      'The 80/20 audit: What 20% of your activities cause 80% of your energy drain?',
      'Restructure one element: Move your most important work to your peak energy window',
      'Experiment with one recovery practice: a 10-minute walk, a nap, or a breathing exercise at the crash point',
      'Retest after 2 weeks: Has the energy pattern shifted?'
    ]),
    do_not_use_when: 'The participant\'s fatigue may have a medical cause (sleep apnea, thyroid, depression). Suggest medical evaluation first if fatigue is persistent and severe.',
    reinforcement_strategy: 'Weekly energy average. Monthly: Is the baseline improving? Track what specifically changed it.',
    programs: ['health-vitality']
  },
  {
    stable_id: 'hv-int-003',
    name: 'Habit Stacking Protocol',
    description: 'Behavioral design for building health habits by attaching new behaviors to existing routines. Based on BJ Fogg\'s Tiny Habits method and James Clear\'s atomic habits framework.',
    barrier_type: 'execution',
    use_when: 'The participant knows what they should do (exercise, sleep routine, nutrition changes) but can\'t maintain consistency. The problem isn\'t knowledge — it\'s the gap between intention and behavior.',
    steps: JSON.stringify([
      'Identify the one health habit that would have the most impact if done consistently',
      'Make it tiny: Reduce it to a 2-minute version (not "exercise 30 min" but "put on gym shoes")',
      'Find the anchor: What existing daily habit can this attach to? (After I pour my coffee, I will...)',
      'Stack it: "After [anchor habit], I will [tiny new habit]"',
      'The first week: Do ONLY the tiny version. Build the neural pathway before adding intensity.',
      'Week 2: Expand slightly — from "put on shoes" to "walk for 5 minutes"',
      'If you miss a day: Never miss two. The streak matters more than the intensity.',
      'After 30 days: Was this the right habit? Is it automatic yet?'
    ]),
    do_not_use_when: 'The participant is already overwhelmed with changes. Focus on stabilizing one area before adding habits.',
    reinforcement_strategy: 'Binary tracking: Did the habit happen today? Yes/No. 30-day consistency rate is the metric. Celebrate the streak, not the workout.',
    programs: ['health-vitality']
  },
  {
    stable_id: 'hv-int-004',
    name: 'Recovery Intelligence',
    description: 'Reframing rest and recovery as a performance strategy rather than laziness. Addresses the high-achiever pattern of pushing through exhaustion until breakdown.',
    barrier_type: 'cognitive',
    use_when: 'The participant treats rest as weakness, works through exhaustion, hasn\'t taken a real break in months, or cycles between intense output and burnout. Signs: "I\'ll rest when it\'s done", guilt about downtime.',
    steps: JSON.stringify([
      'The belief challenge: "What do you believe about resting? Complete: If I rest, then..."',
      'Common beliefs to examine: "I\'ll fall behind", "people will think I\'m lazy", "I can\'t afford to stop"',
      'Reframe: "Rest is not the opposite of productivity. It is what makes sustained productivity possible."',
      'Categorize recovery: Active (walking, play, light exercise), Passive (sleep, napping, stillness), Social (connection, laughter), Solitary (reading, reflection, nature)',
      'Which category are you missing? Most high-achievers skip passive and solitary recovery.',
      'Build one recovery ritual: 20-30 minutes daily, non-negotiable. Same time each day.',
      'The 7-day challenge: Rest deliberately for 20 minutes daily. Track your output on work tasks — did it decrease? (It won\'t.)',
      'After the challenge: "What happened to your work quality and energy when rest became intentional?"'
    ]),
    do_not_use_when: 'The participant is resting too much and using recovery as avoidance of important challenges. If the problem is inaction disguised as self-care, address avoidance instead.',
    reinforcement_strategy: 'Track energy and output alongside rest. Build evidence that recovery improves performance. The data defeats the belief.',
    programs: ['health-vitality']
  },

  // ══════════════════════════════════════════════════
  // MENTAL PERFORMANCE (3 → 6: add 3 more)
  // ══════════════════════════════════════════════════
  {
    stable_id: 'mp-int-004',
    name: 'Pre-Performance Routine',
    description: 'Individualized mental preparation sequence for high-stakes situations — presentations, negotiations, competitions, difficult conversations. Based on sport psychology\'s pre-shot routine research.',
    barrier_type: 'execution',
    use_when: 'The participant performs well in practice/low stakes but underperforms when it matters. Signs: "I choke under pressure", performance anxiety, overthinking at critical moments.',
    steps: JSON.stringify([
      'Identify the 3 most common high-pressure situations in your life right now',
      'For each: What does your mind do just before? (rushing, negative self-talk, going blank)',
      'Design a 60-second reset routine: Breathe (4-7-8 count) → Cue word (one word that centers you) → Visual (see yourself executing, not the outcome)',
      'The cue word: Choose something that connects to your best performance state. Not "calm" but maybe "sharp" or "ready" or "here"',
      'Practice the routine 10 times in low-stakes situations before testing under pressure',
      'During pressure: Execute the routine, then focus only on the first 30 seconds of the task',
      'Post-performance: What worked? What was your internal state? Rate your presence 1-10'
    ]),
    do_not_use_when: 'The participant lacks actual competence in the skill area. Performance routines enhance existing skill; they don\'t replace preparation.',
    reinforcement_strategy: 'Log pressure situations: Was the routine used? Rate performance and presence. Notice the correlation between routine use and quality.',
    programs: ['mental-performance']
  },
  {
    stable_id: 'mp-int-005',
    name: 'Focus Block Architecture',
    description: 'Systematic design of deep work sessions — when, how long, what preconditions, and how to protect against interruption. Based on Cal Newport\'s deep work principles and Csikszentmihalyi\'s flow conditions.',
    barrier_type: 'execution',
    use_when: 'The participant can\'t sustain concentration, is constantly interrupted, switches tasks compulsively, or hasn\'t done focused work in weeks. Signs: "I never have time to think", reactive schedule, perpetual multitasking.',
    steps: JSON.stringify([
      'Audit your last week: How many uninterrupted 90-minute blocks did you have? (Most people: zero.)',
      'Identify your best focus window: When in the day can you think most clearly?',
      'Block it: Schedule one 90-minute focus block per day. Treat it like a meeting with your most important client.',
      'Set the conditions: Phone in another room, notifications off, door closed, one task predetermined',
      'The startup ritual: First 5 minutes, write down exactly what you will accomplish in this block',
      'The focus metric: How long can you sustain attention before your mind wanders? Time it honestly.',
      'Progressive training: Start with what you can sustain (even 20 minutes) and add 10 minutes weekly',
      'After 2 weeks: What quality of work emerged from focus blocks vs. regular fragmented work?'
    ]),
    do_not_use_when: 'The participant\'s role genuinely requires constant availability (ER doctor, air traffic controller). Some roles don\'t allow focus blocks.',
    reinforcement_strategy: 'Track focus blocks completed per week and the quality of output from each. Build evidence for the ROI of focused time.',
    programs: ['mental-performance']
  },
  {
    stable_id: 'mp-int-006',
    name: 'Post-Event Processing',
    description: 'Structured reflection after any significant performance, competition, or high-stakes event. Separates what happened from what you think happened, and extracts actionable learning. Based on the US military AAR (After Action Review) adapted for personal performance.',
    barrier_type: 'awareness',
    use_when: 'The participant either avoids reviewing performance (too painful) or obsesses about mistakes without extracting learning. Also for someone who performs well but doesn\'t understand why.',
    steps: JSON.stringify([
      'Within 24 hours: Write a factual account of what happened. No judgment, just events.',
      'What was the intended outcome? What was the actual outcome?',
      'Three things that worked well and why (most people skip this — don\'t)',
      'One thing that didn\'t work: What specifically happened? What was the root cause?',
      'The key distinction: Was the problem preparation, execution, or uncontrollable circumstances?',
      'If preparation: What would you do differently with more/better prep?',
      'If execution: What mental state were you in? What triggered the breakdown?',
      'One specific thing to practice or change before the next similar event'
    ]),
    do_not_use_when: 'Immediately after a significant failure where emotions are still raw. Wait 24 hours for the emotional charge to subside before structured analysis.',
    reinforcement_strategy: 'Build a performance journal. Before each new event, review the last AAR for the same type of event. Learning compounds.',
    programs: ['mental-performance']
  },
]

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Find the authenticated user's ID from existing data
    let userId: string | null = null

    // Try coaching_sessions first (most reliable)
    const { data: sessions } = await supabase
      .from('coaching_sessions')
      .select('user_id')
      .limit(1)
    if (sessions?.length) userId = sessions[0].user_id

    // Fallback: knowledge_principles
    if (!userId) {
      const { data: principles } = await supabase
        .from('knowledge_principles')
        .select('user_id')
        .limit(1)
      if (principles?.length) userId = principles[0].user_id
    }

    // Final fallback: admin API
    if (!userId) {
      const { data: { users } } = await supabase.auth.admin.listUsers({ perPage: 1 })
      if (users?.length) userId = users[0].id
    }

    if (!userId) {
      return new Response(JSON.stringify({ error: 'No user found' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    console.log('Using user_id:', userId)

    // ── Seed interventions ──
    // Check which interventions already exist
    const { data: existingInterventions } = await supabase
      .from('knowledge_interventions')
      .select('stable_id, name')

    const existingIds = new Set((existingInterventions || []).map((i: any) => i.stable_id))
    const existingNames = new Set((existingInterventions || []).map((i: any) => i.name?.toLowerCase()))

    const newInterventions = INTERVENTIONS.filter(i =>
      !existingIds.has(i.stable_id) && !existingNames.has(i.name.toLowerCase())
    )

    let insertedCount = 0
    let skippedCount = 0

    if (newInterventions.length > 0) {
      const toInsert = newInterventions.map(i => ({
        stable_id: i.stable_id,
        name: i.name,
        description: i.description,
        barrier_type: i.barrier_type,
        use_when: i.use_when,
        steps: i.steps,
        do_not_use_when: i.do_not_use_when,
        reinforcement_strategy: i.reinforcement_strategy,
        programs: i.programs,
        user_id: userId,
      }))

      const { data: inserted, error: insertError } = await supabase
        .from('knowledge_interventions')
        .insert(toInsert)
        .select('stable_id, name')

      if (insertError) {
        console.error('Insert error:', insertError)
        return new Response(JSON.stringify({ error: insertError.message, detail: insertError }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
      insertedCount = inserted?.length || 0
    }

    skippedCount = INTERVENTIONS.length - newInterventions.length

    // ── Report final inventory ──
    const { data: allInterventions } = await supabase
      .from('knowledge_interventions')
      .select('programs, name')

    const programCounts: Record<string, number> = {}
    for (const i of (allInterventions || [])) {
      for (const p of (i.programs || [])) {
        programCounts[p] = (programCounts[p] || 0) + 1
      }
    }

    const { count: totalPrinciples } = await supabase
      .from('knowledge_principles')
      .select('*', { count: 'exact', head: true })

    const { count: totalExperts } = await supabase
      .from('knowledge_experts')
      .select('*', { count: 'exact', head: true })

    const { count: totalFrameworks } = await supabase
      .from('knowledge_frameworks')
      .select('*', { count: 'exact', head: true })

    return new Response(JSON.stringify({
      success: true,
      interventions: {
        attempted: INTERVENTIONS.length,
        inserted: insertedCount,
        skipped: skippedCount,
      },
      inventory: {
        experts: totalExperts,
        frameworks: totalFrameworks,
        principles: totalPrinciples,
        interventions: (allInterventions || []).length,
        interventions_by_program: programCounts,
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (err) {
    console.error('Seed error:', err)
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
