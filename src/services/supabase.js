import { createClient } from '@supabase/supabase-js';
import config from '../../deployments/solanki/config.json';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || config.supabase.url;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || config.supabase.anonKey;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
export { config };
