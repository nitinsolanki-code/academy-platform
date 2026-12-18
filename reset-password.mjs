// Run: node reset-password.mjs
// Resets Jigna's password using Supabase Management API

import { execSync } from 'child_process';

// Get the access token from supabase CLI
const token = execSync('npx supabase --experimental projects api-keys --project-ref muelehictkmdjnlxddxf 2>/dev/null', { encoding: 'utf8' });
console.log('API Keys output:', token.substring(0, 200));
