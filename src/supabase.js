import { createClient } from '@supabase/supabase-js';

// ─────────────────────────────────────────────────────────────
//  STEP 1: Go to https://supabase.com → your project → Settings → API
//  STEP 2: Copy "Project URL" and "anon public" key and paste below
// ─────────────────────────────────────────────────────────────
const supabaseUrl  = 'https://lgsnigfrcfmqnschqqak.supabase.co';
const supabaseKey  = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxnc25pZ2ZyY2ZtcW5zY2hxcWFrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ2Njg4OTEsImV4cCI6MjA5MDI0NDg5MX0.4KBS7aCKkHjO8zEAeNeVprATr6c7HBE8d6rvL72gLa8';

export const supabase = createClient(supabaseUrl, supabaseKey);
