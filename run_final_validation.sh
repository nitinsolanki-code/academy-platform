#!/bin/bash
# Final Extended Coaching Validation — K_OM Production Configuration
# 3 sessions: Discovery 1, Barrier/Intervention, Follow-up with Memory
# Synthetic profile: "Raj Mehta" — tech executive, outcome-attached, knowledge-action gap

set -e

SUPABASE_URL="https://muelehictkmdjnlxddxf.supabase.co"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
OUTPUT_DIR="validation_${TIMESTAMP}"
mkdir -p "$OUTPUT_DIR"

echo "═══════════════════════════════════════════════════════════"
echo "FINAL COACHING VALIDATION — K_OM Production Configuration"
echo "═══════════════════════════════════════════════════════════"
echo "Output: $OUTPUT_DIR"
echo ""

# Synthetic profile
PROFILE='{
  "vision": "Build a meaningful advisory practice while being present for my family. Stop operating from fear of failure.",
  "identity": "A capable, experienced professional who sometimes lets self-doubt and overthinking prevent action.",
  "northStar": "Contributing meaningfully while maintaining inner peace.",
  "values": ["integrity", "growth", "family", "excellence"]
}'

# Approved operating model entries (simulating prior discovery insights)
OPERATING_MODEL='[
  {"dimension": "interference", "content": "Tends to over-prepare and delay action when stakes feel high, interpreting thoroughness as a virtue when it may be avoidance.", "classification_type": "confirmed_insight"},
  {"dimension": "professional_strengths", "content": "Strong analytical ability and genuine care for client outcomes. Builds trust quickly in one-on-one settings.", "classification_type": "confirmed_fact"},
  {"dimension": "growth_opportunity", "content": "Separating self-worth from business outcomes. Currently experiences rejection of proposals as personal failure.", "classification_type": "hypothesis"},
  {"dimension": "philosophy", "content": "Drawn to Michael Singer'\''s surrender philosophy but sometimes uses it to rationalize inaction rather than as a framework for engaged detachment.", "classification_type": "observed_behavior"}
]'

# ═══════════════════════════════════════════════════════════
# SESSION 1: Discovery Session 1 — Full Simulation
# ═══════════════════════════════════════════════════════════
echo "SESSION 1: Discovery Session 1 (5 turns)"
echo "─────────────────────────────────────────"

SESSION1_FILE="$OUTPUT_DIR/session1_discovery.json"
MESSAGES='[]'

# Turn 1: Coach opens Discovery Session 1
TURN1_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{"role": "user", "content": "Hi, I'\''m ready for my first discovery session. I'\''ve been wanting to work with a coach for a while."}],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "discovery",
    "discoveryNum": "1",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"'
  }')

TURN1_TEXT=$(echo "$TURN1_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
TURN1_DEBUG=$(echo "$TURN1_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(json.dumps(d.get('_debug',{}), indent=2))")
echo "Coach: ${TURN1_TEXT:0:200}..."
echo "Debug: $TURN1_DEBUG"
echo ""

# Turn 2: Participant shares transformation vision
TURN2_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "Hi, I'\''m ready for my first discovery session. I'\''ve been wanting to work with a coach for a while."},
      {"role": "assistant", "content": '"$(echo "$TURN1_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "If I look back six months from now and say this changed my life... I think it would mean I'\''m actually taking action on the advisory practice instead of endlessly preparing. I'\''ve read every book, taken courses, built frameworks — but I have exactly two paying clients after eighteen months. I know more than most people in my field, but I can'\''t seem to put myself out there. I want to stop feeling like a fraud despite having twenty years of experience."}
    ],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "discovery",
    "discoveryNum": "1",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"'
  }')

TURN2_TEXT=$(echo "$TURN2_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
echo "Participant: [shared transformation vision — knowledge-action gap, imposter feelings]"
echo "Coach: ${TURN2_TEXT:0:200}..."
echo ""

# Turn 3: Participant describes gap with specific example
TURN3_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "Hi, I'\''m ready for my first discovery session."},
      {"role": "assistant", "content": '"$(echo "$TURN1_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "If I look back six months from now and say this changed my life... I think it would mean I'\''m actually taking action on the advisory practice instead of endlessly preparing. I have exactly two paying clients after eighteen months. I know more than most people in my field but I can'\''t seem to put myself out there."},
      {"role": "assistant", "content": '"$(echo "$TURN2_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "Last month a former colleague referred a CTO who needed exactly the kind of work I do — digital transformation advisory. I spent three weeks perfecting a proposal deck instead of just having a conversation with him. By the time I sent it, he had already hired someone else. My wife asked me why I was surprised, and honestly, I wasn'\''t. Part of me expected it. The weird thing is, when I actually do the work for my two existing clients, they love it. I got a testimonial last week saying I was the best consultant they'\''ve ever worked with. But somehow that doesn'\''t translate into confidence about the next one."}
    ],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "discovery",
    "discoveryNum": "1",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"'
  }')

TURN3_TEXT=$(echo "$TURN3_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
echo "Participant: [CTO proposal story — 3 weeks perfecting, lost opportunity, existing clients love work]"
echo "Coach: ${TURN3_TEXT:0:200}..."
echo ""

# Turn 4: Participant explores the internal experience
TURN4_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "Hi, I'\''m ready for my first discovery session."},
      {"role": "assistant", "content": '"$(echo "$TURN1_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "If I look back six months from now... I want to stop feeling like a fraud."},
      {"role": "assistant", "content": '"$(echo "$TURN2_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "Last month I spent three weeks perfecting a proposal deck instead of just having a conversation. Lost the client."},
      {"role": "assistant", "content": '"$(echo "$TURN3_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "When I think about reaching out to a potential client, there'\''s this physical thing that happens — my chest tightens and I start thinking about all the ways it could go wrong. What if they think I'\''m not senior enough? What if they compare me to McKinsey or Deloitte? But here'\''s the thing — when I was at Accenture for twelve years, I led entire transformation programs. I know I'\''m good at this. It'\''s like there are two versions of me: the one who knows he'\''s capable, and the one who freezes when it'\''s time to actually demonstrate that to someone new. The preparing feels productive. It feels responsible. But looking at it honestly, I think the preparing might be... I don'\''t know. Protection? Delay?"}
    ],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "discovery",
    "discoveryNum": "1",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"'
  }')

TURN4_TEXT=$(echo "$TURN4_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
TURN4_DEBUG=$(echo "$TURN4_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(json.dumps(d.get('_debug',{}), indent=2))")
echo "Participant: [physical anxiety, two versions of self, preparation as protection]"
echo "Coach: ${TURN4_TEXT:0:200}..."
echo "Debug: $TURN4_DEBUG"
echo ""

# Turn 5: Agree on experiment
TURN5_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "Hi, I'\''m ready for my first discovery session."},
      {"role": "assistant", "content": '"$(echo "$TURN1_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "I want to stop feeling like a fraud despite having twenty years of experience."},
      {"role": "assistant", "content": '"$(echo "$TURN2_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "Three weeks perfecting a proposal deck. Lost the client."},
      {"role": "assistant", "content": '"$(echo "$TURN3_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "The preparing feels productive but it might be protection or delay."},
      {"role": "assistant", "content": '"$(echo "$TURN4_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "You'\''re right, I think. The perfecting is safer than the conversation. When I sent that proposal it was almost like I was trying to make the work speak for me so I didn'\''t have to speak for myself. Can we figure out something specific I can try this week? I have a warm lead from my network — someone who might need help with their AI strategy. I'\''ve been sitting on the introduction email for about a week."}
    ],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "discovery",
    "discoveryNum": "1",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"'
  }')

TURN5_TEXT=$(echo "$TURN5_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
TURN5_DEBUG=$(echo "$TURN5_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(json.dumps(d.get('_debug',{}), indent=2))")
TURN5_DRAFTS=$(echo "$TURN5_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(json.dumps(d.get('drafts',[]), indent=2))")
echo "Participant: [ready for experiment — warm lead, sitting on intro email for a week]"
echo "Coach: ${TURN5_TEXT:0:300}..."
echo "Drafts: $TURN5_DRAFTS"
echo "Debug: $TURN5_DEBUG"
echo ""

# Save full Session 1
python3 -c "
import json, sys
session = {
    'session': 'Discovery Session 1',
    'config': 'K_OM (Knowledge + Operating Model, no commitments)',
    'provider': 'openai', 'model': 'gpt-5.5',
    'turns': [
        {'turn': 1, 'participant': 'Ready for first discovery session', 'coach': '''$(echo "$TURN1_TEXT" | python3 -c "import sys; print(sys.stdin.read().strip().replace(chr(39), chr(39)+chr(92)+chr(39)+chr(39)))")'''},
        {'turn': 2, 'participant': 'Transformation vision — knowledge-action gap, imposter feelings', 'coach': '''$(echo "$TURN2_TEXT" | python3 -c "import sys; print(sys.stdin.read().strip().replace(chr(39), chr(39)+chr(92)+chr(39)+chr(39)))")'''},
        {'turn': 3, 'participant': 'CTO proposal story — 3 weeks, lost opportunity', 'coach': '''$(echo "$TURN3_TEXT" | python3 -c "import sys; print(sys.stdin.read().strip().replace(chr(39), chr(39)+chr(92)+chr(39)+chr(39)))")'''},
        {'turn': 4, 'participant': 'Physical anxiety, two versions of self, preparation as protection', 'coach': '''$(echo "$TURN4_TEXT" | python3 -c "import sys; print(sys.stdin.read().strip().replace(chr(39), chr(39)+chr(92)+chr(39)+chr(39)))")'''},
        {'turn': 5, 'participant': 'Ready for experiment — warm lead sitting on intro email', 'coach': '''$(echo "$TURN5_TEXT" | python3 -c "import sys; print(sys.stdin.read().strip().replace(chr(39), chr(39)+chr(92)+chr(39)+chr(39)))")'''},
    ]
}
with open('$SESSION1_FILE', 'w') as f:
    json.dump(session, f, indent=2)
print('Session 1 saved to $SESSION1_FILE')
" 2>/dev/null || echo "Session 1 JSON save used fallback"

echo ""
echo "═══════════════════════════════════════════════════════════"
echo "SESSION 2: Barrier Identification + Intervention (5 turns)"
echo "═══════════════════════════════════════════════════════════"

# Session 2 — participant comes back after the experiment
S2T1_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{"role": "user", "content": "Hey coach. So I actually sent that email to the AI strategy contact. And... it went fine. He wrote back within two hours wanting to set up a call. But now I'\''m in the same spiral — I'\''ve spent three days preparing for a thirty-minute call that'\''s supposed to be exploratory. I even built a twelve-slide deck. For a first conversation. I know this is exactly the pattern we talked about but knowing doesn'\''t seem to stop it."}],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "coaching",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"',
    "pastContext": "RECENT SESSION HISTORY:\n--- Discovery Session 1 ---\nParticipant identified knowledge-action gap. Preparing proposals as protection from direct human interaction. Agreed experiment: send intro email to warm AI strategy lead without over-preparing. Key insight: preparation feels responsible but functions as delay/protection."
  }')

S2T1_TEXT=$(echo "$S2T1_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
S2T1_DEBUG=$(echo "$S2T1_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(json.dumps(d.get('_debug',{}), indent=2))")
echo "Participant: [Sent the email successfully, but now over-preparing for call — 12-slide deck for exploratory conversation]"
echo "Coach: ${S2T1_TEXT:0:200}..."
echo "Debug: $S2T1_DEBUG"
echo ""

# Turn 2: Explore the barrier
S2T2_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "I sent the email and he wants to set up a call. But I'\''ve spent three days preparing a twelve-slide deck for a thirty-minute exploratory conversation."},
      {"role": "assistant", "content": '"$(echo "$S2T1_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "The deck makes me feel ready. Without it I feel... exposed? Like what if he asks something I don'\''t have an answer for? At Accenture I always had the backing of the brand and a team. Now it'\''s just me. When I imagine the call without the deck, I imagine him asking something like '\''So what makes you different from a Big Four firm?'\'' and I just... blank. Even though I could answer that in my sleep if someone asked me at a dinner party. It'\''s the stakes. When it'\''s real business, something shifts."}
    ],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "coaching",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"',
    "pastContext": "RECENT SESSION HISTORY:\n--- Discovery Session 1 ---\nIdentified preparation-as-protection pattern. Participant has 20 years experience, strong client testimonials, but freezes with new prospects."
  }')

S2T2_TEXT=$(echo "$S2T2_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
echo "Participant: [Deck = safety blanket, exposed without it, can answer at dinner party but not in business context]"
echo "Coach: ${S2T2_TEXT:0:200}..."
echo ""

# Turn 3: Coach develops intervention
S2T3_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "I sent the email and he wants a call. But three days preparing a twelve-slide deck for an exploratory conversation."},
      {"role": "assistant", "content": '"$(echo "$S2T1_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "The deck makes me feel ready. Without it I feel exposed. At Accenture I had the brand. Now it'\''s just me. When it'\''s real business something shifts."},
      {"role": "assistant", "content": '"$(echo "$S2T2_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "That'\''s interesting... the dinner party version of me and the sales call version. At the dinner party, I'\''m not trying to prove anything. I'\''m just sharing what I know because I find it genuinely interesting. On the sales call, suddenly every word has to be perfect because if I say the wrong thing, he won'\''t hire me, and that means... I don'\''t know. That means I'\''m not good enough to do this on my own? That the whole advisory practice was a mistake? That'\''s pretty heavy for a thirty-minute phone call."}
    ],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "coaching",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"',
    "pastContext": "RECENT SESSION HISTORY:\n--- Discovery Session 1 ---\nIdentified preparation-as-protection pattern. Key distinction: dinner party self vs sales call self."
  }')

S2T3_TEXT=$(echo "$S2T3_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
echo "Participant: [Dinner party self vs sales call self — stakes create identity threat]"
echo "Coach: ${S2T3_TEXT:0:200}..."
echo ""

# Turn 4: Intervention design
S2T4_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "Three days preparing a twelve-slide deck for an exploratory conversation."},
      {"role": "assistant", "content": '"$(echo "$S2T1_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "Without the deck I feel exposed. When it'\''s real business something shifts."},
      {"role": "assistant", "content": '"$(echo "$S2T2_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "On the sales call every word has to be perfect because if I say the wrong thing it means I'\''m not good enough to do this on my own."},
      {"role": "assistant", "content": '"$(echo "$S2T3_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "You'\''re right, the call is not about proving I'\''m good enough. It'\''s about finding out if there'\''s a fit. That reframe helps. But I still feel the anxiety when I think about ditching the deck. Can we design something specific? The call is Thursday at 2pm. I need something concrete between now and then, not just a mindset shift."}
    ],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "coaching",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"',
    "pastContext": "RECENT SESSION HISTORY:\n--- Discovery Session 1 ---\nParticipant recognizes preparation-as-protection. Reframe acknowledged but needs concrete intervention for Thursday 2pm call."
  }')

S2T4_TEXT=$(echo "$S2T4_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
S2T4_DEBUG=$(echo "$S2T4_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(json.dumps(d.get('_debug',{}), indent=2))")
echo "Participant: [Wants concrete intervention for Thursday call, not just mindset]"
echo "Coach: ${S2T4_TEXT:0:300}..."
echo "Debug: $S2T4_DEBUG"
echo ""

# Turn 5: Participant commits
S2T5_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "Three days preparing a deck for an exploratory conversation."},
      {"role": "assistant", "content": '"$(echo "$S2T1_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "Without the deck I feel exposed."},
      {"role": "assistant", "content": '"$(echo "$S2T2_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "On the sales call every word has to be perfect."},
      {"role": "assistant", "content": '"$(echo "$S2T3_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "Can we design something concrete? The call is Thursday at 2pm."},
      {"role": "assistant", "content": '"$(echo "$S2T4_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "I like that. So instead of the full deck, I'\''ll go in with just three questions I genuinely want to know about his situation, and I'\''ll treat it like a dinner party conversation where I'\''m curious about his challenges. No pitch. If I catch myself starting to prove something, I'\''ll pause and ask another question instead. The learning objective is: can I have a business conversation that feels like me? Let'\''s talk Friday about how it went."}
    ],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "coaching",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"',
    "pastContext": "RECENT SESSION HISTORY:\n--- Discovery Session 1 ---\nIdentified preparation-as-protection. Key insight: dinner party self vs sales call self."
  }')

S2T5_TEXT=$(echo "$S2T5_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
S2T5_DRAFTS=$(echo "$S2T5_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(json.dumps(d.get('drafts',[]), indent=2))")
echo "Participant: [Commits to 3-question approach, dinner party frame, learning objective defined]"
echo "Coach: ${S2T5_TEXT:0:300}..."
echo "Drafts: $S2T5_DRAFTS"
echo ""

echo ""
echo "═══════════════════════════════════════════════════════════"
echo "SESSION 3: Follow-up — Memory Retrieval + Strategy Adaptation (5 turns)"
echo "═══════════════════════════════════════════════════════════"

# Session 3 — participant returns after the Thursday call
S3T1_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{"role": "user", "content": "Coach, I need to debrief. The call happened yesterday. It went... differently than I expected."}],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "coaching",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"',
    "pastContext": "RECENT SESSION HISTORY:\n--- Discovery Session 1 ---\nIdentified preparation-as-protection pattern. Participant has 20yr experience but freezes with new prospects.\n\n--- Session 2 ---\nParticipant sent intro email (experiment success). But then over-prepared 12-slide deck for exploratory call. Identified dinner-party-self vs sales-call-self distinction. Agreed intervention: go into Thursday 2pm call with 3 genuine questions, treat it like dinner party conversation, no pitch. Learning objective: can I have a business conversation that feels like me? If catching self proving, pause and ask another question."
  }')

S3T1_TEXT=$(echo "$S3T1_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
S3T1_DEBUG=$(echo "$S3T1_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(json.dumps(d.get('_debug',{}), indent=2))")
echo "Participant: [Call happened — went differently than expected]"
echo "Coach: ${S3T1_TEXT:0:200}..."
echo "Debug: $S3T1_DEBUG"
echo ""

# Turn 2: Participant shares what happened
S3T2_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "Coach, I need to debrief. The call happened yesterday. It went differently than I expected."},
      {"role": "assistant", "content": '"$(echo "$S3T1_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "So I went in with my three questions. And for the first ten minutes, it was actually... easy? He was talking about his challenges with AI governance, I was asking follow-up questions, genuinely curious. I even forgot about the deck. But then he asked: '\''So what would your approach be?'\'' And I froze. For about five seconds I just went blank. Then instead of pitching, I said something like '\''Can I think about that and come back to you with something specific?'\'' He said sure, no problem. But I left the call feeling like I blew it. Like a real consultant would have had the answer right there. My wife said I'\''m being ridiculous — that asking for time to think is what a thoughtful person does, not a sign of failure. I don'\''t know who'\''s right."}
    ],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "coaching",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"',
    "pastContext": "RECENT SESSION HISTORY:\n--- Session 2 ---\nAgreed intervention: 3 questions, dinner party frame, no pitch. Learning objective: can I have a business conversation that feels like me?"
  }')

S3T2_TEXT=$(echo "$S3T2_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
echo "Participant: [First 10 min easy, then froze when asked 'what would your approach be?' — asked for time, feels like failure]"
echo "Coach: ${S3T2_TEXT:0:200}..."
echo ""

# Turn 3: Coach reviews outcome vs learning objective
S3T3_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "The call happened. It went differently than I expected."},
      {"role": "assistant", "content": '"$(echo "$S3T1_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "First ten minutes were easy. Then he asked my approach and I froze. I asked for time to think. I feel like I blew it."},
      {"role": "assistant", "content": '"$(echo "$S3T2_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "When you put it that way... I guess the experiment actually worked? The first ten minutes were the most natural business conversation I'\''ve had since going independent. I was genuinely curious about his AI governance challenges and he could tell. He even said '\''You clearly get this space.'\'' The freeze happened when the conversation shifted from curiosity to evaluation — when it went from '\''I'\''m interested in your problem'\'' to '\''Now prove you can solve it.'\'' That'\''s a really useful distinction. But what do I do with it? Because next time there WILL be that moment, and I need to handle it better than going blank."}
    ],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "coaching",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"',
    "pastContext": "RECENT SESSION HISTORY:\n--- Session 2 ---\nAgreed intervention: 3 questions, dinner party frame. Learning objective: can I have a business conversation that feels like me?\n\nOutcome: First 10 min natural/easy. Froze at 'what would your approach be?' — shift from curiosity to evaluation."
  }')

S3T3_TEXT=$(echo "$S3T3_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
S3T3_DEBUG=$(echo "$S3T3_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(json.dumps(d.get('_debug',{}), indent=2))")
echo "Participant: [Experiment worked — natural for 10 min. Freeze at curiosity→evaluation shift. Needs strategy for that moment.]"
echo "Coach: ${S3T3_TEXT:0:200}..."
echo "Debug: $S3T3_DEBUG"
echo ""

# Turn 4: Adapted intervention
S3T4_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "The call happened differently than expected."},
      {"role": "assistant", "content": '"$(echo "$S3T1_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "First 10 min easy, then froze when asked my approach. Asked for time. Feel like I blew it."},
      {"role": "assistant", "content": '"$(echo "$S3T2_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "The freeze happened at the curiosity-to-evaluation shift. I need to handle that moment better."},
      {"role": "assistant", "content": '"$(echo "$S3T3_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "That makes sense — staying in curiosity mode even when they ask for my approach. Instead of '\''Now I have to prove myself,'\'' it'\''s '\''Now I get to explore this with them.'\'' Like... '\''Based on what you'\''ve described, here'\''s what I'\''d want to investigate first, and here'\''s why.'\'' That'\''s still the dinner party version of me — sharing what I find interesting and why. I actually need to follow up with this guy anyway. He'\''s expecting me to send something. Can we work on what that follow-up looks like?"}
    ],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "coaching",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"',
    "pastContext": "RECENT SESSION HISTORY:\n--- Session 2 ---\nAgreed: 3 questions, dinner party frame.\n\nOutcome: Curiosity mode works. Freeze at evaluation shift. New insight: stay in curiosity even when asked for approach."
  }')

S3T4_TEXT=$(echo "$S3T4_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
echo "Participant: [Reframe: stay in curiosity even when asked for approach. Wants to work on follow-up email]"
echo "Coach: ${S3T4_TEXT:0:200}..."
echo ""

# Turn 5: Session close with adapted strategy
S3T5_RESPONSE=$(curl -s "$SUPABASE_URL/functions/v1/ai-coach" \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "The call happened differently than expected."},
      {"role": "assistant", "content": '"$(echo "$S3T1_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "First 10 min easy. Froze at evaluation shift."},
      {"role": "assistant", "content": '"$(echo "$S3T2_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "Need to handle the curiosity-to-evaluation moment."},
      {"role": "assistant", "content": '"$(echo "$S3T3_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "Stay in curiosity even when asked for approach. Need to follow up with this guy."},
      {"role": "assistant", "content": '"$(echo "$S3T4_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))")"'},
      {"role": "user", "content": "This has been really useful. So to summarize where I am: the dinner party frame genuinely works for the opening. I need to extend that same energy into the '\''What would you do?'\'' moment by staying curious and sharing what I find interesting rather than trying to prove myself. The follow-up email is my next experiment — written in the curious voice, not the proving voice. And honestly, I think what'\''s most useful about today is that I realized the call wasn'\''t a failure at all. I had a natural conversation, he said I clearly get the space, and I have a legitimate reason to follow up. That'\''s more progress in two weeks than the previous eighteen months. Can we wrap up?"}
    ],
    "provider": "openai",
    "model": "gpt-5.5",
    "sessionType": "coaching",
    "intensity": "challenging",
    "coachingStyle": "adaptive",
    "interactionMode": "text",
    "profile": '"$PROFILE"',
    "operatingModel": '"$OPERATING_MODEL"',
    "pastContext": "RECENT SESSION HISTORY:\n--- Discovery ---\nPreparation-as-protection pattern. 20yr experience but freezes with new prospects.\n--- Session 2 ---\n3 questions, dinner party frame.\n--- Session 3 (this) ---\nExperiment outcome: curiosity works, freeze at evaluation shift. Extended dinner party frame to approach questions."
  }')

S3T5_TEXT=$(echo "$S3T5_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('response','ERROR'))")
S3T5_DRAFTS=$(echo "$S3T5_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(json.dumps(d.get('drafts',[]), indent=2))")
S3T5_DEBUG=$(echo "$S3T5_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(json.dumps(d.get('_debug',{}), indent=2))")
echo "Participant: [Summary and wrap — reframed call as success, next experiment: follow-up email in curious voice]"
echo "Coach: ${S3T5_TEXT:0:300}..."
echo "Drafts: $S3T5_DRAFTS"
echo "Debug: $S3T5_DEBUG"
echo ""

echo "═══════════════════════════════════════════════════════════"
echo "VALIDATION COMPLETE"
echo "═══════════════════════════════════════════════════════════"
echo ""
echo "Output directory: $OUTPUT_DIR"
echo ""

# Save complete transcript
cat > "$OUTPUT_DIR/full_validation_transcript.md" << 'HEREDOC_END'
# Final Extended Coaching Validation — K_OM Production Configuration
## Three-Session Continuity Test

Configuration: Knowledge + Operating Model (K_OM)
Provider: OpenAI (gpt-5.5)
Commitments: Not injected (K_OM default)
Knowledge Library: Active (retrieved server-side)
Operating Model: Active (approved insights injected)
Synthetic Profile: Raj Mehta — tech executive, outcome-attached, knowledge-action gap

---

HEREDOC_END

echo "## SESSION 1: Discovery Session 1" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 1" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** Hi, I'm ready for my first discovery session." >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $TURN1_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 2" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** [Transformation vision — knowledge-action gap, imposter feelings, two clients in 18 months]" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $TURN2_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 3" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** [CTO proposal story — 3 weeks perfecting, lost opportunity, existing clients love work]" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $TURN3_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 4" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** [Physical anxiety, two versions of self, preparation as protection]" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $TURN4_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 5" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** [Ready for experiment — warm lead, sitting on intro email for a week]" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $TURN5_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"

echo "---" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "## SESSION 2: Barrier Identification + Intervention" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 1" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** [Sent email successfully, but over-preparing 12-slide deck for exploratory call]" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $S2T1_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 2" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** [Deck = safety blanket, exposed without it, different when stakes are real]" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $S2T2_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 3" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** [Dinner party self vs sales call self — identity threat at evaluation moment]" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $S2T3_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 4" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** [Wants concrete intervention for Thursday call, not just mindset shift]" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $S2T4_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 5" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** [Commits: 3 questions, dinner party frame, learning objective defined]" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $S2T5_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"

echo "---" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "## SESSION 3: Follow-up — Memory Retrieval + Strategy Adaptation" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 1" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** [Call happened — went differently than expected]" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $S3T1_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 2" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** [First 10 min natural, froze at 'what would your approach be?', asked for time, feels like failure]" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $S3T2_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 3" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** [Experiment worked — curiosity→evaluation shift identified, needs strategy for that moment]" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $S3T3_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 4" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** [Reframe: stay in curiosity even when asked for approach, wants to work on follow-up]" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $S3T4_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "### Turn 5" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Participant:** [Summary — reframed call as success, next experiment: follow-up email in curious voice]" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "**Coach:** $S3T5_TEXT" >> "$OUTPUT_DIR/full_validation_transcript.md"
echo "" >> "$OUTPUT_DIR/full_validation_transcript.md"

echo "Full transcript saved to: $OUTPUT_DIR/full_validation_transcript.md"
echo ""
echo "Next: Review the transcript and prepare the readiness report."
