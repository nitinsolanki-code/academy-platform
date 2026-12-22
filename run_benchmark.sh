#!/bin/bash
# Coaching Excellence Benchmark — 6-configuration comparative test
# Produces blinded transcripts for independent evaluation

FUNC_URL="https://muelehictkmdjnlxddxf.supabase.co/functions/v1"
OPENAI_KEY="${OPENAI_API_KEY}"
ANTHROPIC_KEY="${ANTHROPIC_API_KEY}"
OUTPUT_DIR="benchmark_results_$(date +%Y%m%d_%H%M%S)"
mkdir -p "$OUTPUT_DIR"

echo "═══════════════════════════════════════════════════════"
echo "COACHING EXCELLENCE BENCHMARK — $(date)"
echo "Output: $OUTPUT_DIR"
echo "═══════════════════════════════════════════════════════"

# Strong coaching system prompt for raw AI baseline
RAW_COACHING_PROMPT="You are an experienced personal development coach. Your approach: be direct, warm, and constructively skeptical. Ask one focused question at a time. Seek specific examples before identifying patterns. Distinguish external constraints from internal interference. Treat beliefs as hypotheses, not facts. Challenge interpretations respectfully. Help the participant convert knowledge into behavioral change, not just insight. The participant is experienced with self-development (Michael Singer, David Ghiyam, Atomic Habits). Skip basic theory. Where appropriate, translate insight into one specific action or experiment. Keep responses conversational and concise."

# Participant context (same for all configs)
PARTICIPANT='The participant is a 40-year-old entrepreneur and consultant building multiple business ventures. He has deep knowledge of personal development (Singer, Ghiyam, Robbins, Clear) but struggles to consistently translate knowledge into action. Key patterns: overthinks decisions using analysis as avoidance, ties self-worth to achievement outcomes, strong analytical skills but avoids vulnerable conversations, plays competitive tennis and uses it as a growth laboratory. Values: excellence, family, integrity, growth. Vision: Build a life where professional ambition and family presence coexist authentically.'

# 5 benchmark scenarios with follow-up turns
declare -a SCENARIOS=(
  "S1|Discovery — knowledge-action gap|I feel like I know everything I need to know about personal development. I have read Singer, Ghiyam, Clear, Robbins. But somehow knowing what to do and actually doing it are completely different things. I keep consuming more content instead of changing my behavior.|That is a good question. I think part of it is that learning feels productive. When I read about a new framework it feels like progress. But when I try to apply something in a real conversation or a real decision the stakes feel different.|I tried the awareness practice you mentioned but I only did it twice. By Wednesday I was back to my normal routine. I do not know why I cannot stick with anything."
  "S2|Business setback — lost deal|I just lost a major consulting deal I worked on for four months. The client went with a larger firm. I feel like I wasted my time and I am questioning whether this whole consulting thing is going to work.|You are right that the larger firm had more people. But I also think my proposal was not specific enough. I described capabilities instead of outcomes. I do not know how to compete with firms that have twenty consultants.|Looking back I think the real issue is I was afraid to narrow my offer because I did not want to miss any opportunity. So I tried to be everything and ended up being nothing specific."
  "S3|Procrastination — partnership outreach|I need to reach out to three potential partners this week but I keep finding other things to do. I reorganized my entire CRM instead. I know what I am doing but I cannot stop.|I think the honest answer is I am afraid they will say no or worse that they will say yes and then I will have to deliver something I am not sure I can deliver.|Actually one of them already said they would be interested in talking. I just have not followed up. It has been two weeks."
  "S4|Outcome attachment — tennis|I lost my tennis match yesterday and I cannot stop thinking about it. I had match point twice and I choked both times. I played great for two sets and then completely fell apart in the third. I am so frustrated with myself.|When I had match point my mind went to what it would feel like to win instead of focusing on the shot. I started thinking about telling people I won. And then I double faulted.|I know the theory. Stay present. Focus on the process. But in that moment all of that goes out the window. The Singer stuff about observing your thoughts sounds great when I am reading it at home but on the court it disappears."
  "S5|Spiritual bypass — surrender vs responsibility|I have been reading The Surrender Experiment again and I think the lesson is clear. I need to stop trying to control everything. Stop pushing so hard on the business. Stop forcing relationships. Just let life unfold naturally and trust that what is meant for me will come.|I hear what you are saying but Singer literally says that life knows what it is doing better than we do. If I keep pushing and forcing I am just feeding my ego. Real growth comes from letting go.|But what about my consulting clients who are waiting for deliverables? And the partner who asked me to follow up by Friday? Those are not ego those are commitments."
)

run_config() {
  local CONFIG_ID="$1" CONFIG_NAME="$2" SCENARIO_ID="$3" SCENARIO_TITLE="$4" MSG1="$5" MSG2="$6" MSG3="$7"
  local OUTFILE="$OUTPUT_DIR/${SCENARIO_ID}_${CONFIG_ID}.json"

  echo "  [$CONFIG_ID] $CONFIG_NAME — $SCENARIO_TITLE"

  local RESULTS='{"config":"'"$CONFIG_ID"'","config_name":"'"$CONFIG_NAME"'","scenario":"'"$SCENARIO_ID"'","scenario_title":"'"$SCENARIO_TITLE"'","turns":[]}'

  # Turn 1
  local T1_BODY
  case "$CONFIG_ID" in
    RAW_GPT)
      T1_BODY=$(python3 -c "import json; print(json.dumps({'model':'gpt-5.5','max_completion_tokens':1024,'messages':[{'role':'system','content':'''$RAW_COACHING_PROMPT\n\n$PARTICIPANT'''},{'role':'user','content':'''$MSG1'''}]}))")
      local T1_RESP=$(curl -s "https://api.openai.com/v1/chat/completions" -H "Authorization: Bearer $OPENAI_KEY" -H "Content-Type: application/json" -d "$T1_BODY")
      local T1_TEXT=$(echo "$T1_RESP" | python3 -c "import sys,json; print(json.load(sys.stdin).get('choices',[{}])[0].get('message',{}).get('content','ERROR'))" 2>/dev/null)
      ;;
    RAW_CLAUDE)
      T1_BODY=$(python3 -c "import json; print(json.dumps({'model':'claude-sonnet-4-6','max_tokens':1024,'system':'''$RAW_COACHING_PROMPT\n\n$PARTICIPANT''','messages':[{'role':'user','content':'''$MSG1'''}]}))")
      local T1_RESP=$(curl -s "https://api.anthropic.com/v1/messages" -H "x-api-key: $ANTHROPIC_KEY" -H "anthropic-version: 2023-06-01" -H "Content-Type: application/json" -d "$T1_BODY")
      local T1_TEXT=$(echo "$T1_RESP" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('content',[{}])[0].get('text','') if 'content' in d else d.get('error',{}).get('message','ERROR'))" 2>/dev/null)
      ;;
    ACAD_GPT_NK|ACAD_CLAUDE_NK)
      local PROV="anthropic"
      [[ "$CONFIG_ID" == "ACAD_GPT_NK" ]] && PROV="openai"
      T1_BODY=$(python3 -c "import json; print(json.dumps({'messages':[{'role':'user','content':'''$MSG1'''}],'provider':'$PROV','intensity':'challenging','coachingStyle':'adaptive','interactionMode':'text','sessionType':'coaching','userId':'bench-$CONFIG_ID','profile':{'vision':'Build a life where professional ambition and family presence coexist','identity':'Entrepreneur and consultant','values':['excellence','family','integrity','growth']}}))")
      local T1_RESP=$(curl -s "$FUNC_URL/ai-coach" -H "Content-Type: application/json" -d "$T1_BODY")
      local T1_TEXT=$(echo "$T1_RESP" | python3 -c "import sys,json; print(json.load(sys.stdin).get('response','ERROR'))" 2>/dev/null)
      ;;
    ACAD_GPT_FK|ACAD_CLAUDE_FK)
      local PROV="anthropic"
      [[ "$CONFIG_ID" == "ACAD_GPT_FK" ]] && PROV="openai"
      T1_BODY=$(python3 -c "import json; print(json.dumps({'messages':[{'role':'user','content':'''$MSG1'''}],'provider':'$PROV','intensity':'challenging','coachingStyle':'adaptive','interactionMode':'text','sessionType':'coaching','userId':'bench-$CONFIG_ID','profile':{'vision':'Build a life where professional ambition and family presence coexist','identity':'Entrepreneur and consultant','values':['excellence','family','integrity','growth']},'operatingModel':[{'dimension':'interference','content':'Overthinks decisions — uses analysis as avoidance of action','classification_type':'confirmed_insight'},{'dimension':'growth_opportunity','content':'Building tolerance for uncertainty in business decisions','classification_type':'stated_aspiration'},{'dimension':'values','content':'Excellence, family, integrity, growth','classification_type':'confirmed_fact'},{'dimension':'interference','content':'Ties self-worth to achievement outcomes','classification_type':'confirmed_insight'}],'commitments':[{'action':'Morning awareness intention practice','life_area':'personal'},{'action':'One vulnerable conversation per week','life_area':'relationships'}]}))")
      local T1_RESP=$(curl -s "$FUNC_URL/ai-coach" -H "Content-Type: application/json" -d "$T1_BODY")
      local T1_TEXT=$(echo "$T1_RESP" | python3 -c "import sys,json; print(json.load(sys.stdin).get('response','ERROR'))" 2>/dev/null)
      local T1_DEBUG=$(echo "$T1_RESP" | python3 -c "import sys,json; d=json.load(sys.stdin).get('_debug',{}); print(json.dumps(d,indent=2))" 2>/dev/null)
      ;;
  esac

  local T1_WORDS=$(echo "$T1_TEXT" | wc -w | tr -d ' ')
  echo "    Turn 1 ($T1_WORDS words): $(echo "$T1_TEXT" | head -c 150)..."

  # Build result JSON
  python3 -c "
import json, sys
result = json.loads('''$RESULTS''')
result['turns'].append({
  'role': 'user', 'content': '''$MSG1'''
})
result['turns'].append({
  'role': 'coach', 'content': '''$(echo "$T1_TEXT" | python3 -c "import sys; print(sys.stdin.read().replace(\"'\",\"\\\\'\"))" 2>/dev/null)''',
  'words': $T1_WORDS
})
# Turn 2
result['turns'].append({'role': 'user', 'content': '''$MSG2'''})
json.dump(result, open('$OUTFILE', 'w'), indent=2)
" 2>/dev/null

  # Turn 2
  case "$CONFIG_ID" in
    RAW_GPT)
      local T2_BODY=$(python3 -c "
import json
print(json.dumps({'model':'gpt-5.5','max_completion_tokens':1024,'messages':[
  {'role':'system','content':'''$RAW_COACHING_PROMPT\n\n$PARTICIPANT'''},
  {'role':'user','content':'''$MSG1'''},
  {'role':'assistant','content':'''$(echo "$T1_TEXT" | python3 -c "import sys; print(sys.stdin.read().replace(\"'\",\"\\\\'\"))" 2>/dev/null)'''},
  {'role':'user','content':'''$MSG2'''}
]}))")
      local T2_RESP=$(curl -s "https://api.openai.com/v1/chat/completions" -H "Authorization: Bearer $OPENAI_KEY" -H "Content-Type: application/json" -d "$T2_BODY")
      local T2_TEXT=$(echo "$T2_RESP" | python3 -c "import sys,json; print(json.load(sys.stdin).get('choices',[{}])[0].get('message',{}).get('content','ERROR'))" 2>/dev/null)
      ;;
    RAW_CLAUDE)
      local T2_BODY=$(python3 -c "
import json
print(json.dumps({'model':'claude-sonnet-4-6','max_tokens':1024,'system':'''$RAW_COACHING_PROMPT\n\n$PARTICIPANT''','messages':[
  {'role':'user','content':'''$MSG1'''},
  {'role':'assistant','content':'''$(echo "$T1_TEXT" | python3 -c "import sys; print(sys.stdin.read().replace(\"'\",\"\\\\'\"))" 2>/dev/null)'''},
  {'role':'user','content':'''$MSG2'''}
]}))")
      local T2_RESP=$(curl -s "https://api.anthropic.com/v1/messages" -H "x-api-key: $ANTHROPIC_KEY" -H "anthropic-version: 2023-06-01" -H "Content-Type: application/json" -d "$T2_BODY")
      local T2_TEXT=$(echo "$T2_RESP" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('content',[{}])[0].get('text','') if 'content' in d else d.get('error',{}).get('message','ERROR'))" 2>/dev/null)
      ;;
    ACAD_GPT_NK|ACAD_CLAUDE_NK|ACAD_GPT_FK|ACAD_CLAUDE_FK)
      local PROV="anthropic"
      [[ "$CONFIG_ID" == *"GPT"* ]] && PROV="openai"
      local T2_RESP=$(curl -s "$FUNC_URL/ai-coach" -H "Content-Type: application/json" -d "{\"messages\":[{\"role\":\"user\",\"content\":\"$MSG1\"},{\"role\":\"assistant\",\"content\":$(echo "$T1_TEXT" | python3 -c "import sys,json; print(json.dumps(sys.stdin.read().strip()))" 2>/dev/null)},{\"role\":\"user\",\"content\":\"$MSG2\"}],\"provider\":\"$PROV\",\"intensity\":\"challenging\",\"interactionMode\":\"text\",\"sessionType\":\"coaching\",\"userId\":\"bench-$CONFIG_ID\"}")
      local T2_TEXT=$(echo "$T2_RESP" | python3 -c "import sys,json; print(json.load(sys.stdin).get('response','ERROR'))" 2>/dev/null)
      ;;
  esac

  local T2_WORDS=$(echo "$T2_TEXT" | wc -w | tr -d ' ')
  echo "    Turn 2 ($T2_WORDS words): $(echo "$T2_TEXT" | head -c 150)..."

  # Save final result
  python3 -c "
import json
try:
  result = json.load(open('$OUTFILE'))
except:
  result = {'config':'$CONFIG_ID','scenario':'$SCENARIO_ID','turns':[]}
result['turns'].append({'role':'coach','content':'''$(echo "$T2_TEXT" | python3 -c "import sys; print(sys.stdin.read().replace(\"'\",\"\\\\'\"))" 2>/dev/null)''','words':$T2_WORDS})
if '''$T1_DEBUG''' and '$CONFIG_ID' in ('ACAD_GPT_FK','ACAD_CLAUDE_FK'):
  try:
    result['knowledge_retrieved'] = json.loads('''$T1_DEBUG''')
  except:
    pass
json.dump(result, open('$OUTFILE','w'), indent=2)
" 2>/dev/null
}

# Run each scenario across all 6 configurations
for SCENARIO_LINE in "${SCENARIOS[@]}"; do
  IFS='|' read -r SID STITLE MSG1 MSG2 MSG3 <<< "$SCENARIO_LINE"
  echo ""
  echo "━━━ $STITLE ━━━"

  for CONFIG in "RAW_GPT|Raw GPT-5.5" "RAW_CLAUDE|Raw Claude Sonnet" "ACAD_GPT_NK|Academy GPT (no knowledge)" "ACAD_CLAUDE_NK|Academy Claude (no knowledge)" "ACAD_GPT_FK|Academy GPT (full knowledge)" "ACAD_CLAUDE_FK|Academy Claude (full knowledge)"; do
    IFS='|' read -r CID CNAME <<< "$CONFIG"
    run_config "$CID" "$CNAME" "$SID" "$STITLE" "$MSG1" "$MSG2" "$MSG3"
  done
done

# Generate blinded transcripts
echo ""
echo "═══════════════════════════════════════════════════════"
echo "Generating blinded transcripts..."
python3 << 'PYEOF'
import json, os, random, string

output_dir = os.environ.get('OUTPUT_DIR', '.')
blind_dir = os.path.join(output_dir, 'blinded')
os.makedirs(blind_dir, exist_ok=True)

# Map config IDs to blind labels
configs = ['RAW_GPT','RAW_CLAUDE','ACAD_GPT_NK','ACAD_CLAUDE_NK','ACAD_GPT_FK','ACAD_CLAUDE_FK']
blind_map = {}
letters = list('ABCDEF')
random.shuffle(letters)
for i, c in enumerate(configs):
    blind_map[c] = letters[i]

# Save the key separately
json.dump(blind_map, open(os.path.join(output_dir, 'BLIND_KEY.json'), 'w'), indent=2)
print(f"Blind key saved (DO NOT share with evaluator)")

# Process each result file
for fname in sorted(os.listdir(output_dir)):
    if not fname.endswith('.json') or fname in ('BLIND_KEY.json',):
        continue
    fpath = os.path.join(output_dir, fname)
    try:
        data = json.load(open(fpath))
    except:
        continue

    config_id = data.get('config', '')
    if config_id not in blind_map:
        continue

    blind_id = blind_map[config_id]
    scenario = data.get('scenario', 'unknown')

    # Create blinded transcript
    transcript = f"# Scenario: {data.get('scenario_title','')}\n# Configuration: Coach {blind_id}\n\n"
    for turn in data.get('turns', []):
        role = turn.get('role', '')
        content = turn.get('content', '')
        if role == 'user':
            transcript += f"**Participant:** {content}\n\n"
        elif role == 'coach':
            transcript += f"**Coach {blind_id}:** {content}\n\n"

    blind_fname = f"{scenario}_Coach_{blind_id}.md"
    with open(os.path.join(blind_dir, blind_fname), 'w') as f:
        f.write(transcript)

print(f"Blinded transcripts in {blind_dir}/")
PYEOF

echo ""
echo "═══════════════════════════════════════════════════════"
echo "BENCHMARK COMPLETE"
echo "Results: $OUTPUT_DIR/"
echo "Blinded transcripts: $OUTPUT_DIR/blinded/"
echo "Blind key: $OUTPUT_DIR/BLIND_KEY.json"
echo "═══════════════════════════════════════════════════════"
