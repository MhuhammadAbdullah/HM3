const { createClient } = require("@supabase/supabase-js");

// Service-role client — admin-only operations (user creation, password-reset links).
// Used by the one-off data migration script; not used in normal request handling.
const supabaseAdmin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

module.exports = { supabaseAdmin };
