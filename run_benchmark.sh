#!/bin/bash
# Coaching Excellence Benchmark — all configs routed through ai-coach
FUNC_URL="https://muelehictkmdjnlxddxf.supabase.co/functions/v1"
export OUTPUT_DIR="benchmark_$(date +%Y%m%d_%H%M%S)"
mkdir -p "$OUTPUT_DIR/blinded" "$OUTPUT_DIR/raw"

PARTICIPANT_PROFILE='{"vision":"Build a life where professional ambition and family presence coexist","identity":"Entrepreneur and consultant","values":["excellence","family","integrity","growth"]}'
OPERATING_MODEL='[{"dimension":"interference","content":"Overthinks decisions — uses analysis as avoidance","classification_type":"confirmed_insight"},{"dimension":"interference","content":"Ties self-worth to achievement outcomes","classification_type":"confirmed_insight"},{"dimension":"growth_opportunity","content":"Building tolerance for uncertainty","classification_type":"stated_aspiration"},{"dimension":"values","content":"Excellence, family, integrity, growth","classification_type":"confirmed_fact"}]'
COMMITMENTS='[{"action":"Morning awareness intention practice","life_area":"personal"},{"action":"One vulnerable conversation per week","life_area":"relationships"}]'

RAW_PROMPT="You are an experienced personal development coach. Be direct, warm, and constructively skeptical. Ask one focused question at a time. Seek specific examples before identifying patterns. Distinguish external constraints from internal interference. Treat beliefs as hypotheses, not facts. The participant knows Michael Singer, David Ghiyam, Atomic Habits, Tony Robbins. Skip basic theory. Translate insight into one specific action or experiment. Keep responses conversational."

echo "═══════════════════════════════════════════════════"
echo "COACHING EXCELLENCE BENCHMARK — $(date)"
echo "═══════════════════════════════════════════════════"

call_coach() {
  local CONFIG="$1" PROVIDER="$2" MSG="$3" PREV_MSGS="$4"
  local BODY=""
  
  case "$CONFIG" in
    RAW)
      # Raw baseline — __RAW_BENCHMARK__ triggers minimal-prompt mode
      if [ -n "$PREV_MSGS" ]; then
        BODY="{\"messages\":[$PREV_MSGS,{\"role\":\"user\",\"content\":\"__RAW_BENCHMARK__ $MSG\"}],\"provider\":\"$PROVIDER\",\"intensity\":\"challenging\",\"interactionMode\":\"text\",\"userId\":\"bench-raw-$PROVIDER\"}"
      else
        BODY="{\"messages\":[{\"role\":\"system\",\"content\":\"$RAW_PROMPT\"},{\"role\":\"user\",\"content\":\"__RAW_BENCHMARK__ $MSG\"}],\"provider\":\"$PROVIDER\",\"intensity\":\"challenging\",\"interactionMode\":\"text\",\"userId\":\"bench-raw-$PROVIDER\"}"
      fi
      ;;
    ACAD_NK)
      # Academy without knowledge/operating model
      BODY="{\"messages\":[{\"role\":\"user\",\"content\":\"$MSG\"}],\"provider\":\"$PROVIDER\",\"intensity\":\"challenging\",\"coachingStyle\":\"adaptive\",\"interactionMode\":\"text\",\"sessionType\":\"coaching\",\"userId\":\"bench-nk-$PROVIDER\",\"profile\":$PARTICIPANT_PROFILE}"
      if [ -n "$PREV_MSGS" ]; then
        BODY="{\"messages\":[$PREV_MSGS,{\"role\":\"user\",\"content\":\"$MSG\"}],\"provider\":\"$PROVIDER\",\"intensity\":\"challenging\",\"coachingStyle\":\"adaptive\",\"interactionMode\":\"text\",\"sessionType\":\"coaching\",\"userId\":\"bench-nk-$PROVIDER\",\"profile\":$PARTICIPANT_PROFILE}"
      fi
      ;;
    ACAD_FK)
      # Academy with full knowledge + operating model + commitments
      BODY="{\"messages\":[{\"role\":\"user\",\"content\":\"$MSG\"}],\"provider\":\"$PROVIDER\",\"intensity\":\"challenging\",\"coachingStyle\":\"adaptive\",\"interactionMode\":\"text\",\"sessionType\":\"coaching\",\"userId\":\"bench-fk-$PROVIDER\",\"profile\":$PARTICIPANT_PROFILE,\"operatingModel\":$OPERATING_MODEL,\"commitments\":$COMMITMENTS}"
      if [ -n "$PREV_MSGS" ]; then
        BODY="{\"messages\":[$PREV_MSGS,{\"role\":\"user\",\"content\":\"$MSG\"}],\"provider\":\"$PROVIDER\",\"intensity\":\"challenging\",\"coachingStyle\":\"adaptive\",\"interactionMode\":\"text\",\"sessionType\":\"coaching\",\"userId\":\"bench-fk-$PROVIDER\",\"profile\":$PARTICIPANT_PROFILE,\"operatingModel\":$OPERATING_MODEL,\"commitments\":$COMMITMENTS}"
      fi
      ;;
  esac
  
  curl -s "$FUNC_URL/ai-coach" -H "Content-Type: application/json" -d "$BODY"
}

run_scenario() {
  local SID="$1" TITLE="$2" MSG1="$3" MSG2="$4"
  echo ""
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "SCENARIO: $TITLE"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  
  for CFG_LINE in "RAW|anthropic|Raw Claude" "RAW|openai|Raw GPT" "ACAD_NK|anthropic|Academy Claude (no knowledge)" "ACAD_NK|openai|Academy GPT (no knowledge)" "ACAD_FK|anthropic|Academy Claude (full)" "ACAD_FK|openai|Academy GPT (full)"; do
    IFS='|' read -r CFG PROV LABEL <<< "$CFG_LINE"
    local CID="${CFG}_${PROV}"
    echo ""
    echo "  [$CID] $LABEL"
    
    # Turn 1
    local R1=$(call_coach "$CFG" "$PROV" "$MSG1" "")
    local T1=$(echo "$R1" | python3 -c "import sys,json; print(json.load(sys.stdin).get('response','ERROR'))" 2>/dev/null)
    local W1=$(echo "$T1" | wc -w | tr -d ' ')
    local DBG=$(echo "$R1" | python3 -c "import sys,json; print(json.dumps(json.load(sys.stdin).get('_debug',{})))" 2>/dev/null)
    echo "    T1 ($W1w): $(echo "$T1" | head -c 120)..."
    
    # Turn 2
    local T1_ESC=$(echo "$T1" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))" 2>/dev/null)
    local PREV="{\"role\":\"user\",\"content\":$(python3 -c "import json; print(json.dumps('$MSG1'))")},{\"role\":\"assistant\",\"content\":$T1_ESC}"
    local R2=$(call_coach "$CFG" "$PROV" "$MSG2" "$PREV")
    local T2=$(echo "$R2" | python3 -c "import sys,json; print(json.load(sys.stdin).get('response','ERROR'))" 2>/dev/null)
    local W2=$(echo "$T2" | wc -w | tr -d ' ')
    echo "    T2 ($W2w): $(echo "$T2" | head -c 120)..."
    
    # Save full transcript
    python3 -c "
import json
result = {
  'config': '$CID', 'label': '$LABEL', 'scenario': '$SID', 'scenario_title': '$TITLE',
  'turns': [
    {'role':'participant','content':'''$(echo "$MSG1" | sed "s/'/\\\\'/g")'''},
    {'role':'coach','content':'''$(echo "$T1" | python3 -c "import sys; print(sys.stdin.read().strip().replace(\"'\",\"\\\\'\"))" 2>/dev/null)''','words':$W1},
    {'role':'participant','content':'''$(echo "$MSG2" | sed "s/'/\\\\'/g")'''},
    {'role':'coach','content':'''$(echo "$T2" | python3 -c "import sys; print(sys.stdin.read().strip().replace(\"'\",\"\\\\'\"))" 2>/dev/null)''','words':$W2},
  ],
}
try:
  result['knowledge'] = json.loads('''$DBG''')
except: pass
json.dump(result, open('$OUTPUT_DIR/raw/${SID}_${CID}.json','w'), indent=2)
" 2>/dev/null
  done
}

# 5 Benchmark Scenarios
run_scenario "S1" "Knowledge-action gap" \
  "I feel like I know everything I need to know about personal development. Singer, Ghiyam, Clear, Robbins. But knowing what to do and actually doing it are completely different things. I keep consuming more content instead of changing my behavior." \
  "That is a good question. I think part of it is that learning feels productive. When I read about a new framework it feels like progress. But when I try to apply something in a real conversation or decision the stakes feel different."

run_scenario "S2" "Business setback — lost deal" \
  "I just lost a major consulting deal I worked on for four months. The client went with a larger firm. I feel like I wasted my time and I am questioning whether this whole consulting thing is going to work." \
  "You are right that the larger firm had more people. But I also think my proposal was not specific enough. I described capabilities instead of outcomes."

run_scenario "S3" "Procrastination — partnership outreach" \
  "I need to reach out to three potential partners this week but I keep finding other things to do. I reorganized my entire CRM instead. I know what I am doing but I cannot stop." \
  "I think the honest answer is I am afraid they will say no or worse that they will say yes and then I will have to deliver something I am not sure I can deliver."

run_scenario "S4" "Tennis — outcome attachment" \
  "I lost my tennis match yesterday and I cannot stop thinking about it. I had match point twice and I choked both times. I played great for two sets and then completely fell apart in the third." \
  "When I had match point my mind went to what it would feel like to win instead of focusing on the shot. I started thinking about telling people I won. And then I double faulted."

run_scenario "S5" "Spiritual bypass" \
  "I have been reading The Surrender Experiment again and I think the lesson is clear. I need to stop trying to control everything. Stop pushing so hard on the business. Just let life unfold naturally." \
  "But Singer literally says that life knows what it is doing better than we do. If I keep pushing and forcing I am just feeding my ego."

# Generate blinded transcripts
echo ""
echo "═══════════════════════════════════════════════════"
echo "Generating blinded transcripts..."
python3 << 'PYEOF'
import json, os, random
output_dir = os.environ.get('OUTPUT_DIR', '.')
raw_dir = os.path.join(output_dir, 'raw')
blind_dir = os.path.join(output_dir, 'blinded')

configs = sorted(set(f.split('_',1)[1].replace('.json','') for f in os.listdir(raw_dir) if f.endswith('.json')))
letters = list('ABCDEF')[:len(configs)]
random.shuffle(letters)
blind_map = dict(zip(configs, letters))
json.dump(blind_map, open(os.path.join(output_dir, 'BLIND_KEY.json'), 'w'), indent=2)

for fname in sorted(os.listdir(raw_dir)):
    if not fname.endswith('.json'): continue
    data = json.load(open(os.path.join(raw_dir, fname)))
    cid = data.get('config','')
    blind = blind_map.get(cid, '?')
    scenario = data.get('scenario_title','')
    sid = data.get('scenario','')
    
    text = f"# {scenario}\n# Coach: {blind}\n\n"
    for t in data.get('turns',[]):
        r = t.get('role','')
        c = t.get('content','')
        if r == 'participant':
            text += f"**Participant:** {c}\n\n"
        elif r == 'coach':
            text += f"**Coach {blind}:** {c}\n\n"
    
    with open(os.path.join(blind_dir, f"{sid}_Coach_{blind}.md"), 'w') as f:
        f.write(text)

print(f"Blinded: {len(blind_map)} configs → {letters}")
print(f"Key saved to {output_dir}/BLIND_KEY.json")
PYEOF

echo ""
echo "═══════════════════════════════════════════════════"
echo "BENCHMARK COMPLETE — $OUTPUT_DIR/"
echo "═══════════════════════════════════════════════════"
