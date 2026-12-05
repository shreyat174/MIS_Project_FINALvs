import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const demoMode = import.meta.env.VITE_MIS_DEMO_MODE === "true";

if ((!supabaseUrl || !supabaseKey) && !demoMode) {
  throw new Error(
    "Supabase environment variables are missing. Check your .env file."
  );
}

export const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey)
  : null;
