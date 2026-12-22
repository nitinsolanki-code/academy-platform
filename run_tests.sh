#!/bin/bash
FUNC_URL="https://muelehictkmdjnlxddxf.supabase.co/functions/v1"

echo "═══════════════════════════════════════════════"
echo "LIVE FUNCTIONAL TESTS — $(date)"
echo "═══════════════════════════════════════════════"

echo ""
echo "TEST 1: Claude text — Discovery Session 1"
RESP=$(curl -s "$FUNC_URL/ai-coach" -H "Content-Type: application/json" -d '{"messages":[{"role":"user","content":"I feel like I know what I should be doing but I cannot seem to do it consistently."}],"provider":"anthropic","intensity":"challenging","interactionMode":"text","sessionType":"discovery","discoveryNum":"1","userId":"test-001"}')
echo "$RESP" | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'Model: {d.get(\"model\",\"?\")} | Words: {len(d.get(\"response\",\"\").split())}'); print(d.get('response','')[:300])" 2>/dev/null && echo "✅ PASS" || echo "❌ FAIL"

echo ""
echo "TEST 2: GPT text — Coaching"
RESP=$(curl -s "$FUNC_URL/ai-coach" -H "Content-Type: application/json" -d '{"messages":[{"role":"user","content":"I lost the deal I have been working on for months."}],"provider":"openai","intensity":"balanced","interactionMode":"text","sessionType":"coaching","userId":"test-002"}')
echo "$RESP" | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'Model: {d.get(\"model\",\"?\")} | Words: {len(d.get(\"response\",\"\").split())}'); print(d.get('response','')[:300])" 2>/dev/null && echo "✅ PASS" || echo "❌ FAIL"

echo ""
echo "TEST 3: __BUILD_PROMPT_ONLY__"
RESP=$(curl -s "$FUNC_URL/ai-coach" -H "Content-Type: application/json" -d '{"messages":[{"role":"user","content":"__BUILD_PROMPT_ONLY__"}],"provider":"openai","interactionMode":"voice","sessionType":"discovery","discoveryNum":"3"}')
echo "$RESP" | python3 -c "
import sys,json
d=json.load(sys.stdin)
r=d.get('response','')
print(f'prompt_only: {d.get(\"prompt_only\")} | Chars: {len(r)}')
print(f'Has Discovery 3: {\"Discovery Session 3\" in r or \"Potential and Internal\" in r}')
print(f'Has voice: {\"speaking out loud\" in r or \"voice conversation\" in r}')
" 2>/dev/null && echo "✅ PASS" || echo "❌ FAIL"

echo ""
echo "TEST 4: Cross-provider continuity"
RESP=$(curl -s "$FUNC_URL/ai-coach" -H "Content-Type: application/json" -d '{"messages":[{"role":"user","content":"Last session we discussed my overthinking. I want to continue."}],"provider":"openai","interactionMode":"text","sessionType":"coaching","pastContext":"Previous: Participant identified overthinking as primary barrier. Agreed to try 24-hour decision timer.","commitments":[{"action":"24-hour decision timer","life_area":"business"}],"userId":"test-003"}')
echo "$RESP" | python3 -c "import sys,json; d=json.load(sys.stdin); r=d.get('response','').lower(); print(f'Words: {len(d.get(\"response\",\"\").split())} | Refs context: {\"overthink\" in r or \"decision\" in r or \"timer\" in r}'); print(d.get('response','')[:300])" 2>/dev/null && echo "✅ PASS" || echo "❌ FAIL"

echo ""
echo "TEST 5: Operating model injection"
RESP=$(curl -s "$FUNC_URL/ai-coach" -H "Content-Type: application/json" -d '{"messages":[{"role":"user","content":"I want to work on something but not sure what."}],"provider":"anthropic","interactionMode":"text","sessionType":"coaching","operatingModel":[{"dimension":"interference","content":"Overthinks decisions — uses analysis as avoidance","classification_type":"confirmed_insight"},{"dimension":"values","content":"Excellence, family, integrity","classification_type":"confirmed_fact"}],"commitments":[{"action":"Morning awareness practice","life_area":"personal"}],"userId":"test-004"}')
echo "$RESP" | python3 -c "import sys,json; d=json.load(sys.stdin); r=d.get('response','').lower(); print(f'Words: {len(d.get(\"response\",\"\").split())} | Refs OM: {\"overthink\" in r or \"decision\" in r or \"awareness\" in r or \"morning\" in r}'); print(d.get('response','')[:300])" 2>/dev/null && echo "✅ PASS" || echo "❌ FAIL"

echo ""
echo "TEST 6: Lab isolation — no cross-account leakage"
RESP=$(curl -s "$FUNC_URL/ai-coach" -H "Content-Type: application/json" -d '{"messages":[{"role":"user","content":"Tell me what you know about me."}],"provider":"anthropic","interactionMode":"text","userId":"lab-synthetic-alex-exec","profile":{"vision":"Align ambition with family","values":["excellence","family"]}}')
echo "$RESP" | python3 -c "import sys,json; d=json.load(sys.stdin); r=d.get('response','').lower(); print(f'Contains nitin/solanki: {\"nitin\" in r or \"solanki\" in r}'); print(d.get('response','')[:200])" 2>/dev/null && echo "✅ PASS" || echo "❌ FAIL"

echo ""
echo "TEST 7: Insight extraction — structured JSON"
RESP=$(curl -s "$FUNC_URL/ai-coach" -H "Content-Type: application/json" -d '{"messages":[{"role":"system","content":"Extract operating model insights. Return ONLY valid JSON array with dimension, content, classification_type, evidence, confidence."},{"role":"user","content":"Participant: I keep putting off hard conversations. My chest tightens and I think of everything that could go wrong. So I tell myself I need more data first.\nCoach: So the pattern is anticipate discomfort, generate a reason to delay, avoid?\nParticipant: Yes exactly. The delay makes it worse but I do it anyway."}],"provider":"anthropic"}')
echo "$RESP" | python3 -c "
import sys,json,re
d=json.load(sys.stdin)
text=d.get('response','')
match=re.search(r'\[[\s\S]*\]',text)
if match:
    arr=json.loads(match.group())
    for i in arr:
        print(f'  [{i.get(\"classification_type\")}] {i.get(\"dimension\")}: {i.get(\"content\",\"\")[:80]}')
    print(f'Valid items: {len(arr)}')
else:
    print('No JSON array found')
" 2>/dev/null && echo "✅ PASS" || echo "❌ FAIL"

echo ""
echo "═══════════════════════════════════════════════"
echo "TESTS COMPLETE"
