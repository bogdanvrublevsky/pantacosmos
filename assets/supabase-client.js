import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://qdbxdwltmzsllzcvcors.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_tL53jdJarY0TcjLcZgUFDA_NL7QKZJB';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
