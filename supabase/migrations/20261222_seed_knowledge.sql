-- Seed Knowledge Library for Personal Mastery Coaching Platform
-- Curated sources across all 8 programs
-- Evidence levels: 1=peer-reviewed research, 2=clinical/professional, 3=authoritative book,
--                  4=practitioner framework, 5=popular methodology, 6=anecdotal/opinion

-- Get user ID for Nitin
DO $$
DECLARE
  v_user_id uuid;
BEGIN
  SELECT id INTO v_user_id FROM auth.users WHERE email = 'nitin@solanki.co';
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'User not found'; END IF;

  -- ============================================================
  -- EXPERTS
  -- ============================================================
  INSERT INTO knowledge_experts (user_id, name, specialty, programs, evidence_level, notes) VALUES
  -- Personal Mastery
  (v_user_id, 'Timothy Gallwey', 'Internal interference, self-judgment, performance', '{personal-mastery,mental-performance}', 3, 'The Inner Game methodology — particularly relevant because Nitin identifies parallels between tennis and life'),
  (v_user_id, 'Russ Harris', 'Psychological flexibility, acceptance, committed action', '{personal-mastery}', 2, 'ACT-based approach to working with difficult thoughts'),
  (v_user_id, 'Albert Bandura', 'Self-efficacy and mastery experiences', '{personal-mastery}', 1, 'Research on building confidence through evidence, not affirmation'),
  (v_user_id, 'Martin Seligman', 'Learned optimism, explanatory styles', '{personal-mastery}', 1, 'How interpretation of setbacks influences behavior'),
  (v_user_id, 'James Clear', 'Identity-based habits and behavioral systems', '{personal-mastery}', 5, 'Practical habit architecture'),
  (v_user_id, 'BJ Fogg', 'Tiny habits and behavioral design', '{personal-mastery}', 2, 'Making change easier to initiate'),
  (v_user_id, 'Carol Dweck', 'Growth mindset and learning orientation', '{personal-mastery}', 1, 'Beliefs about capability development'),
  (v_user_id, 'Kristin Neff', 'Self-compassion without abandoning ambition', '{personal-mastery}', 1, 'Reducing destructive self-criticism'),
  (v_user_id, 'Steven Pressfield', 'Resistance and creative discipline', '{personal-mastery}', 4, 'Recognizing and overcoming internal resistance'),
  -- Executive & Business
  (v_user_id, 'Peter Drucker', 'Effectiveness, priorities, managing oneself', '{business-mastery}', 3, 'Foundation of executive effectiveness'),
  (v_user_id, 'Jim Collins', 'Discipline, focus, strategic consistency', '{business-mastery}', 3, 'Good to Great principles'),
  (v_user_id, 'Marshall Goldsmith', 'Executive behavioral change and blind spots', '{business-mastery}', 2, 'What Got You Here Won''t Get You There'),
  (v_user_id, 'Michael Bungay Stanier', 'Effective coaching questions', '{business-mastery}', 4, 'The Coaching Habit methodology'),
  (v_user_id, 'Greg McKeown', 'Essentialism and eliminating distractions', '{business-mastery}', 5, 'Disciplined pursuit of less'),
  (v_user_id, 'Annie Duke', 'Decision-making under uncertainty', '{business-mastery,financial-mindset}', 3, 'Thinking in bets, knowing when to quit'),
  (v_user_id, 'Alex Hormozi', 'Offers, customer acquisition, commercial execution', '{business-mastery}', 4, 'Practical business growth'),
  (v_user_id, 'Steve Blank', 'Customer discovery and business validation', '{business-mastery}', 3, 'Lean startup methodology'),
  (v_user_id, 'Dan Sullivan', 'Delegation, leverage, unique ability', '{business-mastery}', 4, 'Strategic Coach concepts'),
  (v_user_id, 'Ray Dalio', 'Principles-based decision-making', '{business-mastery}', 3, 'Learning from mistakes systematically'),
  -- Spiritual
  (v_user_id, 'Michael Singer', 'Surrender, observing thoughts, releasing resistance', '{spiritual-mastery}', 4, 'The Untethered Soul — central to Nitin''s spiritual framework'),
  (v_user_id, 'David Ghiyam', 'Spiritual practice, intention, personal responsibility', '{spiritual-mastery}', 4, 'Applied spiritual development'),
  (v_user_id, 'Eckhart Tolle', 'Present-moment awareness', '{spiritual-mastery}', 4, 'The Power of Now'),
  (v_user_id, 'Marcus Aurelius', 'Composure, virtue, self-control', '{spiritual-mastery}', 3, 'Stoic philosophy — Meditations'),
  (v_user_id, 'Epictetus', 'Distinguishing what is within your control', '{spiritual-mastery}', 3, 'Stoic practical philosophy'),
  (v_user_id, 'Viktor Frankl', 'Meaning and personal responsibility', '{spiritual-mastery}', 3, 'Finding meaning in suffering'),
  (v_user_id, 'Jon Kabat-Zinn', 'Mindfulness and nonjudgmental awareness', '{spiritual-mastery}', 1, 'MBSR — research-supported mindfulness'),
  -- Dating & Relationships
  (v_user_id, 'John Gottman', 'Relationship dynamics, trust, communication', '{dating-mastery}', 1, 'Research-based relationship science'),
  (v_user_id, 'Sue Johnson', 'Emotional connection and attachment', '{dating-mastery}', 1, 'EFT — emotionally focused therapy'),
  (v_user_id, 'Esther Perel', 'Intimacy, desire, relationship dynamics', '{dating-mastery}', 2, 'Mating in Captivity'),
  (v_user_id, 'Amir Levine', 'Attachment patterns', '{dating-mastery}', 2, 'Attached — attachment theory applied'),
  (v_user_id, 'Mark Manson', 'Authenticity, vulnerability, boundaries', '{dating-mastery}', 5, 'Models — honest approach to attraction'),
  (v_user_id, 'Corey Wayne', 'Confidence and dating dynamics', '{dating-mastery}', 6, 'Practitioner perspective — evaluate critically'),
  -- Mental Performance
  (v_user_id, 'Bob Rotella', 'Golf psychology and process orientation', '{mental-performance}', 3, 'Sport psychology — applicable beyond golf'),
  (v_user_id, 'Jim Afremow', 'Competitive mindset', '{mental-performance}', 3, 'The Champion''s Mind'),
  (v_user_id, 'Mihaly Csikszentmihalyi', 'Flow and optimal experience', '{mental-performance}', 1, 'Research on flow states'),
  (v_user_id, 'Anders Ericsson', 'Deliberate practice', '{mental-performance}', 1, 'Peak performance research'),
  -- Communication
  (v_user_id, 'Chris Voss', 'Negotiation and tactical empathy', '{communication}', 3, 'Never Split the Difference'),
  (v_user_id, 'Robert Cialdini', 'Ethical persuasion principles', '{communication}', 1, 'Influence — research-based'),
  (v_user_id, 'Dale Carnegie', 'Interpersonal effectiveness', '{communication}', 3, 'How to Win Friends'),
  (v_user_id, 'Marshall Rosenberg', 'Nonviolent communication', '{communication}', 2, 'NVC methodology'),
  -- Financial Mindset
  (v_user_id, 'Morgan Housel', 'Psychology of financial decisions', '{financial-mindset}', 3, 'The Psychology of Money'),
  (v_user_id, 'Daniel Kahneman', 'Cognitive biases in decision-making', '{financial-mindset,business-mastery}', 1, 'Thinking Fast and Slow'),
  (v_user_id, 'Clayton Christensen', 'Innovation and disruption', '{financial-mindset,business-mastery}', 1, 'Innovator''s Dilemma')
  ON CONFLICT (user_id, name) DO NOTHING;

  -- ============================================================
  -- FRAMEWORKS
  -- ============================================================
  INSERT INTO knowledge_frameworks (user_id, name, description, programs, evidence_level) VALUES
  (v_user_id, 'The Inner Game', 'Performance = Potential - Interference. Self 1 (conscious critic) vs Self 2 (natural performer). Reduce interference to access existing capability.', '{personal-mastery,mental-performance}', 3),
  (v_user_id, 'ACT (Acceptance and Commitment Therapy)', 'Psychological flexibility: defusion from thoughts, acceptance of emotions, present-moment awareness, values-driven action.', '{personal-mastery,spiritual-mastery}', 1),
  (v_user_id, 'Self-Efficacy Theory', 'Confidence built through mastery experiences (small wins), vicarious learning, verbal persuasion, and physiological state management.', '{personal-mastery}', 1),
  (v_user_id, 'Identity-Based Habits', 'Behavior change starts with identity ("I am someone who..."), not outcomes. Systems over goals. Environment design over willpower.', '{personal-mastery}', 5),
  (v_user_id, 'Stoic Philosophy', 'Focus on what you control. Separate events from interpretation. Practice negative visualization. Act with virtue regardless of outcome.', '{spiritual-mastery}', 3),
  (v_user_id, 'Gottman Method', 'Four horsemen (criticism, contempt, defensiveness, stonewalling). Bids for connection. Repair attempts. Positive sentiment override.', '{dating-mastery}', 1),
  (v_user_id, 'Attachment Theory', 'Secure, anxious, avoidant attachment styles shape relationship behavior. Earned security through awareness and practice.', '{dating-mastery}', 1),
  (v_user_id, 'PLAY Framework', 'Pause (notice what''s happening), Look (separate facts from story), Act (one meaningful next move), Yield (review without judgment).', '{personal-mastery}', 4),
  (v_user_id, 'Deliberate Practice', 'Improvement through focused, effortful practice at the edge of ability with immediate feedback. Not just repetition.', '{mental-performance}', 1),
  (v_user_id, 'Flow State Model', 'Optimal experience when challenge matches skill level, clear goals, immediate feedback, deep concentration.', '{mental-performance}', 1),
  (v_user_id, 'Essentialism', 'Disciplined pursuit of less. Say no to good opportunities to make room for great ones. Trade-offs are real.', '{business-mastery}', 5),
  (v_user_id, 'Lean Customer Discovery', 'Get out of the building. Talk to customers before building. Test assumptions with minimal investment. Pivot or persevere.', '{business-mastery}', 3),
  (v_user_id, 'Tactical Empathy', 'Mirror and label emotions. Calibrated questions. Late-night FM DJ voice. Accusation audit. ''No''-oriented questions.', '{communication}', 3),
  (v_user_id, 'Mental Contrasting (WOOP)', 'Wish-Outcome-Obstacle-Plan. Combine positive visualization with realistic obstacle identification for more effective goal pursuit.', '{mental-performance}', 1),
  (v_user_id, 'Nonviolent Communication', 'Observation (not evaluation) → Feeling → Need → Request. Separating what happened from your interpretation.', '{communication,dating-mastery}', 2)
  ON CONFLICT DO NOTHING;

  -- ============================================================
  -- PRINCIPLES (coaching-ready insights)
  -- ============================================================
  INSERT INTO knowledge_principles (user_id, principle, programs, evidence_level, use_when, coaching_question, status) VALUES
  (v_user_id, 'Intellectualizing instead of acting: excessive analysis delays exposure to uncertainty', '{personal-mastery,business-mastery}', 3, 'Participant describes extended planning, research or preparation without corresponding action', 'What decision would you make if you had to act with the information available today?', 'approved'),
  (v_user_id, 'Busyness as substitute for effectiveness: confusing activity with meaningful progress', '{personal-mastery,business-mastery}', 3, 'Participant describes being busy but not advancing toward stated goals', 'Of everything you did this week, which activities actually moved you closer to what matters?', 'approved'),
  (v_user_id, 'Self-criticism as performance strategy: believing harsh self-judgment drives improvement', '{personal-mastery,mental-performance}', 1, 'Participant expresses frustration or disappointment as motivation', 'Has being hard on yourself actually improved your performance, or does it just feel like accountability?', 'approved'),
  (v_user_id, 'Waiting to feel confident before acting: treating confidence as prerequisite rather than outcome', '{personal-mastery,dating-mastery}', 2, 'Participant delays action because they don''t feel ready or confident enough', 'What if confidence is what happens after you act, not before? What small action could test that?', 'approved'),
  (v_user_id, 'Equating outcome with identity: interpreting results as evidence of personal worth', '{personal-mastery,business-mastery}', 2, 'Participant ties self-worth to business results, relationship success, or external validation', 'If this business venture succeeded tomorrow, what would it prove about you that isn''t already true?', 'approved'),
  (v_user_id, 'Starting over instead of finishing: pattern of beginning new projects before completing current ones', '{business-mastery}', 3, 'Participant has multiple incomplete initiatives or shifts focus to new ideas frequently', 'What made you stop working on the previous project? Was there a real obstacle, or did the novelty wear off?', 'approved'),
  (v_user_id, 'Knowledge without application: consuming development material without behavior change', '{personal-mastery}', 3, 'Participant has read extensively but struggles to apply insights consistently', 'You already know this principle. What specifically prevents you from living it?', 'approved'),
  (v_user_id, 'Avoidance disguised as preparation: legitimate-sounding delay as protection from failure', '{personal-mastery,business-mastery}', 2, 'Participant frames delay as due diligence, more research needed, or getting ready', 'Is this preparation genuinely necessary, or is it protecting you from something uncomfortable?', 'approved'),
  (v_user_id, 'Comparing progress to others: using external benchmarks to judge internal journey', '{personal-mastery}', 2, 'Participant expresses frustration by comparing to peers or age expectations', 'Whose timeline are you comparing yourself to? What would your own definition of meaningful progress look like?', 'approved'),
  (v_user_id, 'Spiritual bypass: using acceptance philosophy to avoid necessary action', '{spiritual-mastery}', 4, 'Participant invokes surrender, acceptance, or detachment when practical action is needed', 'Is this acceptance, or is it a comfortable way to avoid the discomfort of taking action?', 'approved'),
  (v_user_id, 'Rejection as confirmation: interpreting no as evidence of inadequacy rather than information', '{dating-mastery,business-mastery}', 2, 'Participant avoids situations where rejection is possible or dwells on past rejections', 'What if their response tells you about their situation, not your worth? What would change?', 'approved'),
  (v_user_id, 'Urgency without clarity: feeling time pressure without defining what specifically matters', '{personal-mastery}', 3, 'Participant expresses running out of time or anxiety about age and progress', 'You feel urgent. But urgent about what specifically? Let''s separate the anxiety from the actual priority.', 'approved'),
  (v_user_id, 'Control as coping: managing uncertainty through overplanning, information gathering, or system building', '{personal-mastery,business-mastery}', 2, 'Participant responds to uncertainty by increasing control behaviors', 'Building systems makes you feel in control. What would happen if you let something unfold without managing it?', 'approved'),
  (v_user_id, 'Performance interference: Self 1 judgment disrupting Self 2 natural capability', '{mental-performance}', 3, 'Participant describes overthinking during performance, choking under pressure, or loss of flow', 'What were you thinking right before the mistake? Now think about a time you performed well — what were you thinking then?', 'approved'),
  (v_user_id, 'Tolerance of ambiguity: ability to act effectively without complete information', '{business-mastery,dating-mastery}', 2, 'Participant delays decisions waiting for certainty that won''t come', 'You''ll never have perfect information. What''s the minimum you need to make this decision well enough?', 'approved')
  ON CONFLICT DO NOTHING;

  -- ============================================================
  -- INTERVENTIONS (structured coaching playbooks)
  -- ============================================================
  INSERT INTO knowledge_interventions (user_id, name, description, programs, barrier_type, exercise_instructions, real_world_application, reinforcement_strategy) VALUES
  -- 1. Intellectualizing vs Acting
  (v_user_id, 'The 48-Hour Experiment',
   'When analysis paralysis is detected, design a small, reversible experiment that can be executed within 48 hours. The goal is learning through action, not perfecting through planning.',
   '{personal-mastery,business-mastery}', 'intellectualization',
   'Identify one decision you''ve been researching. Define the smallest possible test. Set a 48-hour deadline. Execute. Report what you learned — not what you think might happen.',
   'Contact a potential business partner, send a pricing proposal, sign up for one event, make one cold outreach. Something that creates real feedback.',
   'Follow up next session: What did you do? What did you learn? Was it as difficult as you expected?'),

  -- 2. Self-Criticism Interruption
  (v_user_id, 'The Inner Game Awareness Exercise',
   'Based on Gallwey: notice the voice of Self 1 without trying to change it. Simply observe what it says and return attention to what is actually happening.',
   '{personal-mastery,mental-performance}', 'self_criticism',
   'During your next tennis match or difficult situation: (1) Notice when you criticize yourself. (2) Say internally "there''s the critic." (3) Return attention to the ball, the conversation, or the task. (4) After, note how many times the critic appeared and whether acknowledging it reduced its power.',
   'Apply during tennis, business presentations, difficult conversations, dating interactions. The pattern is the same across all domains.',
   'Track frequency over 7 days. The goal is not eliminating self-criticism but reducing the time between criticism and recovery of focus.'),

  -- 3. Confidence Through Evidence
  (v_user_id, 'The Evidence Journal',
   'Based on Bandura''s self-efficacy theory. Build confidence through documented evidence of capability, not affirmation. Record real actions taken and their outcomes.',
   '{personal-mastery}', 'low_confidence',
   'Each evening, write down one thing you did today that required courage, effort, or discomfort. Not what went well — what you actually did despite uncertainty. After 14 days, read the full list.',
   'Business outreach you made, conversations you initiated, decisions you followed through on, times you chose action over comfort.',
   'Review the journal at each coaching session. Use entries as evidence when self-doubt appears. "You said you can''t do this, but here are 14 times you did."'),

  -- 4. Busyness Audit
  (v_user_id, 'The Revenue-Generating Activity Test',
   'Separate productive activity from comfort activity. Ask: does this bring in revenue, build a relationship that leads to revenue, or directly advance a commitment?',
   '{business-mastery}', 'avoidance',
   'Review your last 7 days hour by hour. Mark each activity as: (A) directly revenue-generating, (B) relationship-building that leads to revenue, (C) infrastructure/learning that enables A or B, (D) everything else. Calculate the ratio.',
   'For Mora Sol: How much time was spent on client delivery vs platform building? For dating: How much time was spent thinking about dating vs actually meeting people?',
   'Repeat weekly. Set a target: at least 40% of professional time in categories A+B. Report the number at each session.'),

  -- 5. The Surrender Experiment
  (v_user_id, 'Intentional Non-Control Practice',
   'Based on Michael Singer. Choose one situation daily where you deliberately release the need to control the outcome. Observe what happens when you stop managing.',
   '{spiritual-mastery}', 'control',
   'Each day, identify one moment where you feel the urge to control, plan, or manage. Instead: notice the urge, take a breath, and let the situation unfold. Record what actually happened vs what you feared.',
   'A conversation you don''t steer. A decision you let someone else make. A day you don''t check the market. An interaction where you don''t rehearse your response.',
   'Share observations in coaching. The question is: when you stopped controlling, did the feared outcome materialize? What actually happened?'),

  -- 6. The Rejection Practice
  (v_user_id, 'Comfortable with No',
   'Systematic desensitization to rejection. Make small asks where "no" is likely and inconsequential. Build the muscle of making requests without attachment to outcome.',
   '{dating-mastery,business-mastery}', 'fear_of_rejection',
   'Week 1: Make 3 small requests you normally wouldn''t (ask for a discount, request a table upgrade, ask a stranger for directions). Week 2: Make 2 professional asks (propose a partnership, request a meeting). Week 3: Make 1 personal ask that feels vulnerable.',
   'The specific asks matter less than the practice of tolerating uncertainty. Notice: does the actual experience of rejection match the anticipated pain?',
   'Report at each session: What did you ask for? What happened? Was the experience as bad as you expected? What did it teach you about your relationship with rejection?'),

  -- 7. Pattern Interruption
  (v_user_id, 'The Pattern Recognition Log',
   'When a recurring unhelpful pattern is identified, create a structured awareness practice. The goal is catching the pattern while it''s happening, not after.',
   '{personal-mastery}', 'recurring_pattern',
   'Identify your top pattern (e.g., "I start researching when I should be calling"). For 7 days: (1) Record each time it happens. (2) Note what triggered it. (3) Note what you were avoiding. (4) Try the alternative action once.',
   'The log makes the unconscious pattern visible. Most people don''t realize how often they repeat the same behavior until they count.',
   'Review the log weekly. Look for triggers that consistently precede the pattern. Design one environmental change that makes the alternative easier.'),

  -- 8. The Accountability Conversation
  (v_user_id, 'Commitment Follow-Up Protocol',
   'When a commitment is made in a session, create a specific, time-bound action with a clear definition of "done." Follow up at the next session before discussing anything new.',
   '{personal-mastery}', 'accountability',
   'At the end of each session: (1) State one specific commitment. (2) Define what "done" looks like. (3) Set a deadline (before next session). (4) At next session, the first question is: "What happened with your commitment?"',
   'Not completing a commitment is not failure — it''s data. What got in the way? Was the commitment too large? Was it the wrong action? Was the barrier the same pattern we''ve been exploring?',
   'Track completion rate over time. If commitments consistently go unmet, the coaching question becomes: what is the pattern of not following through telling us?'),

  -- 9. Values Clarification
  (v_user_id, 'The Lived Values Test',
   'Based on ACT. Values are not what you say matters — they are what you consistently invest time, energy, and discomfort in. Compare stated values to actual behavior.',
   '{personal-mastery,spiritual-mastery}', 'values_conflict',
   'List your top 5 stated values. Now review your calendar, spending, and decisions from the last 30 days. Rate each value: how much time and energy did you actually invest in this? Score 1-10.',
   'The gap between stated values and lived behavior is where the real coaching work begins. Not to judge, but to choose: either change the behavior or update the stated value.',
   'Revisit quarterly. Are the gaps closing? New gaps appearing? Which value consistently gets the least investment despite being rated highest?'),

  -- 10. The Weekly Review Conversation
  (v_user_id, 'Structured Weekly Reflection',
   'A Friday coaching conversation that reviews the week through the lens of behavioral change, not activity. What patterns appeared? What was different from previous weeks?',
   '{personal-mastery}', 'lack_of_reflection',
   'Three questions: (1) What did I do this week that I respect myself for, regardless of outcome? (2) Where did my old pattern show up, and how did I respond? (3) What one thing will I practice differently next week?',
   'The weekly review replaces the tendency to only assess in terms of achievement or failure. It measures growth in awareness and intentional behavior.',
   'Compare week-over-week. Look for: patterns becoming less frequent, faster recovery from setbacks, more intentional choices. These are the real metrics of transformation.'),

  -- 11. Decisiveness Practice
  (v_user_id, 'The Good-Enough Decision',
   'Based on Annie Duke. Practice making decisions with 70% information instead of waiting for 100%. Track whether outcomes improve with additional deliberation.',
   '{business-mastery}', 'overthinking',
   'For one week, set a 24-hour decision timer on any non-critical business decision. When the timer expires, decide with what you have. Record: the decision, your confidence level, and the actual outcome after 30 days.',
   'Most decisions are reversible. The cost of delay often exceeds the cost of a suboptimal choice. This exercise builds evidence for when more analysis helps vs when it''s avoidance.',
   'After 30 days, review: How many decisions would you change? How many benefited from less deliberation? What was the actual cost of deciding faster?'),

  -- 12. Present-Moment Practice for Competition
  (v_user_id, 'Between-Point Reset',
   'Based on Gallwey + sport psychology. Develop a physical and mental routine between points/moments that resets attention to the present.',
   '{mental-performance}', 'performance_anxiety',
   'Design a 3-second reset: (1) Physical action (adjust strings, bounce ball, take breath). (2) Release the last point (happened, done, gone). (3) Focus cue for the next point (watch the ball, see the target). Practice in low-stakes settings first.',
   'Apply to tennis between points, to business between meetings, to dating between interactions. The principle is the same: release what happened, return to what is.',
   'Count the number of times you successfully reset vs the number of times the previous moment carried over. The ratio is the metric, not whether you won.')

  ON CONFLICT DO NOTHING;

END $$;
