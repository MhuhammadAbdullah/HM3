const { createClient } = require("@supabase/supabase-js");

// Anon-key client — used only to verify user access tokens (auth.getUser(token)).
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

module.exports = { supabase };
