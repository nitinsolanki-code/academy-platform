-- QA Test Program Seed Script
-- Run this in the Supabase SQL Editor to create a test environment
-- This creates test users and a test program so QA can run independently

-- 1. Create QA test users (if they don't exist)
INSERT INTO public.users (id, email, display_name, role, age)
VALUES
  ('qa000001-0000-0000-0000-000000000001', 'qa-student-16@solanki.co', 'QA Student (16)', 'learner', 16),
  ('qa000001-0000-0000-0000-000000000002', 'qa-student-10@solanki.co', 'QA Student (10)', 'learner', 10),
  ('qa000001-0000-0000-0000-000000000003', 'qa-evaluator@solanki.co', 'QA Evaluator', 'evaluator', null)
ON CONFLICT (id) DO NOTHING;

-- 2. Create QA test program
INSERT INTO public.programs (id, title, description, program_name, status, schedule, rewards, rubric, features)
VALUES (
  'qa000001-0000-0000-0000-program00001',
  'QA Test: Business Basics',
  'Test program for QA — safe to modify, submit, and evaluate.',
  'QA Testing',
  'active',
  '{"v1Deadline": "2027-01-31", "v2Deadline": "2027-02-15"}',
  '{"enabled": true, "tiers": [{"min": 90, "amount": 200}, {"min": 80, "amount": 150}, {"min": 70, "amount": 100}, {"min": 60, "amount": 60}, {"min": 0, "amount": 20}]}',
  '{"criteria": [{"name": "Research depth", "maxPoints": 25}, {"name": "Critical thinking", "maxPoints": 25}, {"name": "Presentation clarity", "maxPoints": 20}, {"name": "Creativity", "maxPoints": 15}, {"name": "Effort", "maxPoints": 15}]}',
  '{"dailyCheckins": true, "presentations": false, "aiGrading": true}'
)
ON CONFLICT (id) DO NOTHING;

-- 3. Create QA test sections
INSERT INTO public.sections (id, program_id, title, sort_order, target_date, estimated_minutes, questions, resources, description)
VALUES
  ('qa000001-0000-0000-section00001', 'qa000001-0000-0000-0000-program00001', 'QA Section 1: Basics', 1, '2027-01-20', 30,
   '{"16": [{"id": "q1", "label": "What is a business?", "type": "text", "placeholder": "Test answer..."}, {"id": "q2", "label": "What is an LLC?", "type": "text", "placeholder": "Test answer..."}, {"id": "q3", "label": "Why start a business?", "type": "text", "placeholder": "Test answer..."}], "10": [{"id": "q1", "label": "What is a business?", "type": "text", "placeholder": "Test answer..."}, {"id": "q2", "label": "What does it mean to sell something?", "type": "text", "placeholder": "Test answer..."}]}',
   '[{"name": "Test Resource", "url": "https://example.com", "description": "A test resource link"}]',
   'Answer the basic business questions.'),
  ('qa000001-0000-0000-section00002', 'qa000001-0000-0000-0000-program00001', 'QA Section 2: Ideas', 2, '2027-01-25', 45,
   '{"16": [{"id": "q1", "label": "Describe a business idea", "type": "text", "placeholder": "Test answer..."}, {"id": "q2", "label": "Who is your customer?", "type": "text", "placeholder": "Test answer..."}], "10": [{"id": "q1", "label": "What would you sell?", "type": "text", "placeholder": "Test answer..."}]}',
   '[]',
   'Come up with a business idea.')
ON CONFLICT (id) DO NOTHING;

-- 4. Add participants
INSERT INTO public.participants (program_id, user_id, roles)
VALUES
  ('qa000001-0000-0000-0000-program00001', 'qa000001-0000-0000-0000-000000000001', '["learner"]'),
  ('qa000001-0000-0000-0000-program00001', 'qa000001-0000-0000-0000-000000000002', '["learner"]'),
  ('qa000001-0000-0000-0000-program00001', 'qa000001-0000-0000-0000-000000000003', '["admin", "evaluator"]')
ON CONFLICT DO NOTHING;

-- 5. Also add Nitin as admin on the QA program so he can see it
-- (uses his existing user ID from the users table)
INSERT INTO public.participants (program_id, user_id, roles)
SELECT 'qa000001-0000-0000-0000-program00001', id, '["admin", "evaluator"]'
FROM public.users
WHERE email = 'nitin.k.solanki@gmail.com'
ON CONFLICT DO NOTHING;

-- NOTE: To create auth accounts for the QA users, run these in the Supabase Auth dashboard:
-- qa-student-16@solanki.co / Academy2026!
-- qa-student-10@solanki.co / Academy2026!
-- qa-evaluator@solanki.co / Academy2026!
