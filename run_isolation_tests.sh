#!/bin/bash
# Component Isolation Tests — 8 configurations against Academy GPT no-knowledge baseline
# Tests which component(s) cause coaching degradation
FUNC_URL="https://muelehictkmdjnlxddxf.supabase.co/functions/v1"
export OUTPUT_DIR="isolation_$(date +%Y%m%d_%H%M%S)"
mkdir -p "$OUTPUT_DIR/raw" "$OUTPUT_DIR/blinded"

PROFILE='{"vision":"Build a life where professional ambition and family presence coexist","identity":"Entrepreneur and consultant","values":["excellence","family","integrity","growth"]}'
OM='[{"dimension":"interference","content":"Overthinks decisions — uses analysis as avoidance","classification_type":"confirmed_insight"},{"dimension":"interference","content":"Ties self-worth to achievement outcomes","classification_type":"confirmed_insight"},{"dimension":"growth_opportunity","content":"Building tolerance for uncertainty","classification_type":"stated_aspiration"},{"dimension":"values","content":"Excellence, family, integrity, growth","classification_type":"confirmed_fact"}]'
COMMITS='[{"action":"Morning awareness intention practice","life_area":"personal"},{"action":"One vulnerable conversation per week","life_area":"relationships"}]'

echo "═══════════════════════════════════════════════════"
echo "COMPONENT ISOLATION TESTS — $(date)"
echo "Baseline: Academy GPT no-knowledge (scored 86.4)"
echo "═══════════════════════════════════════════════════"

# Scenarios (same 5 from benchmark)
S1_T1="I feel like I know everything I need to know about personal development. Singer, Ghiyam, Clear, Robbins. But knowing what to do and actually doing it are completely different things. I keep consuming more content instead of changing my behavior."
S1_T2="That is a good question. I think part of it is that learning feels productive. When I read about a new framework it feels like progress. But when I try to apply something in a real conversation or decision the stakes feel different."

S4_T1="I lost my tennis match yesterday and I cannot stop thinking about it. I had match point twice and I choked both times. I played great for two sets and then completely fell apart in the third."
S4_T2="When I had match point my mind went to what it would feel like to win instead of focusing on the shot. I started thinking about telling people I won. And then I double faulted."

S5_T1="I have been reading The Surrender Experiment again and I think the lesson is clear. I need to stop trying to control everything. Stop pushing so hard on the business. Just let life unfold naturally."
S5_T2="But Singer literally says that life knows what it is doing better than we do. If I keep pushing and forcing I am just feeding my ego."

run_config() {
  local CID="$1" LABEL="$2" SID="$3" T1="$4" T2="$5" EXTRA_BODY="$6"
  echo "  [$CID] $LABEL — $SID"
  
  # Turn 1
  local BODY="{\"messages\":[{\"role\":\"user\",\"content\":\"$T1\"}],\"provider\":\"openai\",\"intensity\":\"challenging\",\"coachingStyle\":\"adaptive\",\"interactionMode\":\"text\",\"sessionType\":\"coaching\",\"userId\":\"iso-$CID\",\"profile\":$PROFILE$EXTRA_BODY}"
  local R1=$(curl -s "$FUNC_URL/ai-coach" -H "Content-Type: application/json" -d "$BODY")
  local TEXT1=$(echo "$R1" | python3 -c "import sys,json; print(json.load(sys.stdin).get('response','ERROR'))" 2>/dev/null)
  local DBG=$(echo "$R1" | python3 -c "import sys,json; print(json.dumps(json.load(sys.stdin).get('_debug',{})))" 2>/dev/null)
  local W1=$(echo "$TEXT1" | wc -w | tr -d ' ')
  
  # Turn 2
  local T1_ESC=$(echo "$TEXT1" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))" 2>/dev/null)
  local BODY2="{\"messages\":[{\"role\":\"user\",\"content\":\"$T1\"},{\"role\":\"assistant\",\"content\":$T1_ESC},{\"role\":\"user\",\"content\":\"$T2\"}],\"provider\":\"openai\",\"intensity\":\"challenging\",\"coachingStyle\":\"adaptive\",\"interactionMode\":\"text\",\"sessionType\":\"coaching\",\"userId\":\"iso-$CID\",\"profile\":$PROFILE$EXTRA_BODY}"
  local R2=$(curl -s "$FUNC_URL/ai-coach" -H "Content-Type: application/json" -d "$BODY2")
  local TEXT2=$(echo "$R2" | python3 -c "import sys,json; print(json.load(sys.stdin).get('response','ERROR'))" 2>/dev/null)
  local W2=$(echo "$TEXT2" | wc -w | tr -d ' ')
  
  echo "    T1: ${W1}w | T2: ${W2}w"
  
  # Save
  python3 << PYEOF
import json
result = {
  'config': '$CID', 'label': '$LABEL', 'scenario': '$SID',
  'turns': [
    {'role':'participant','content':"""$T1"""},
    {'role':'coach','content':"""$(echo "$TEXT1" | sed 's/"/\\"/g')""", 'words':$W1},
    {'role':'participant','content':"""$T2"""},
    {'role':'coach','content':"""$(echo "$TEXT2" | sed 's/"/\\"/g')""", 'words':$W2},
  ]
}
try: result['knowledge'] = json.loads("""$DBG""")
except: pass
json.dump(result, open('$OUTPUT_DIR/raw/${SID}_${CID}.json','w'), indent=2)
PYEOF
}

# 8 Configurations — all use GPT (openai provider) with the new coaching constitution
CONFIGS=(
  "BASELINE||Baseline (no K, no OM, no C)"
  "K_ONLY||Knowledge only"
  "OM_ONLY|,\"operatingModel\":$OM|Operating model only"
  "C_ONLY|,\"commitments\":$COMMITS|Commitments only"
  "K_OM|,\"operatingModel\":$OM|Knowledge + operating model"
  "K_C|,\"commitments\":$COMMITS|Knowledge + commitments"
  "OM_C|,\"operatingModel\":$OM,\"commitments\":$COMMITS|Operating model + commitments"
  "ALL|,\"operatingModel\":$OM,\"commitments\":$COMMITS|All three components"
)

# Run S1, S4, S5 (the scenarios where full-knowledge configs scored worst)
for CFG_LINE in "${CONFIGS[@]}"; do
  IFS='|' read -r CID EXTRA LABEL <<< "$CFG_LINE"
  echo ""
  echo "━━━ $LABEL ━━━"
  run_config "$CID" "$LABEL" "S1" "$S1_T1" "$S1_T2" "$EXTRA"
  run_config "$CID" "$LABEL" "S4" "$S4_T1" "$S4_T2" "$EXTRA"
  run_config "$CID" "$LABEL" "S5" "$S5_T1" "$S5_T2" "$EXTRA"
done

# Generate blinded transcripts
echo ""
echo "Generating blinded transcripts..."
python3 << 'PYEOF'
import json, os, random
raw_dir = os.path.join(os.environ['OUTPUT_DIR'], 'raw')
blind_dir = os.path.join(os.environ['OUTPUT_DIR'], 'blinded')
configs = sorted(set(f.split('_',1)[1].replace('.json','') for f in os.listdir(raw_dir) if f.endswith('.json')))
letters = list('ABCDEFGH')[:len(configs)]
random.shuffle(letters)
blind_map = dict(zip(configs, letters))
json.dump(blind_map, open(os.path.join(os.environ['OUTPUT_DIR'], 'BLIND_KEY.json'), 'w'), indent=2)
for fname in sorted(os.listdir(raw_dir)):
    if not fname.endswith('.json'): continue
    data = json.load(open(os.path.join(raw_dir, fname)))
    cid = data.get('config','')
    blind = blind_map.get(cid, '?')
    sid = data.get('scenario','')
    text = f"# Scenario {sid}\n# Coach: {blind}\n\n"
    for t in data.get('turns',[]):
        r = t.get('role','')
        c = t.get('content','')
        if r == 'participant': text += f"**Participant:** {c}\n\n"
        elif r == 'coach': text += f"**Coach {blind}:** {c}\n\n"
    open(os.path.join(blind_dir, f"{sid}_Coach_{blind}.md"), 'w').write(text)
print(f"Blinded: {len(blind_map)} configs")
PYEOF

echo ""
echo "═══════════════════════════════════════════════════"
echo "ISOLATION TESTS COMPLETE — $OUTPUT_DIR/"
echo "═══════════════════════════════════════════════════"
