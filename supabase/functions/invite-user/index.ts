import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse(405, { error: "Only POST requests are supported." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = request.headers.get("Authorization");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse(500, { error: "The user invitation service is not configured." });
  }
  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse(401, { error: "Sign in as an administrator to invite a user." });
  }

  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: callerResult, error: callerError } = await callerClient.auth.getUser();
  if (callerError || !callerResult.user) {
    return jsonResponse(401, { error: "Your sign-in session is invalid or expired." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  // Read the caller's own profile through their authenticated session. This
  // avoids making the service-role client responsible for this authorization
  // check; the RLS self-read policy permits the signed-in user to read it.
  const { data: callerProfile, error: profileError } = await callerClient
    .from("profiles")
    .select("role, is_active")
    .eq("id", callerResult.user.id)
    .maybeSingle();
  if (profileError) {
    console.error("invite-user profile verification failed", {
      code: profileError.code,
      message: profileError.message,
    });
    return jsonResponse(500, { error: "Could not verify the administrator profile." });
  }
  if (callerProfile?.role !== "admin" || callerProfile.is_active !== true) {
    return jsonResponse(403, { error: "Only an active administrator can invite MIS users." });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(400, { error: "The invitation details are invalid." });
  }

  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const role = body.role;
  const dealerId = typeof body.dealerId === "string" ? body.dealerId : null;
  const mode = body.mode === "direct" ? "direct" : "invite";
  const password = typeof body.password === "string" ? body.password : "";
  if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse(400, { error: "Enter a name and valid email address." });
  }
  if (role !== "client" && role !== "employee") {
    return jsonResponse(400, { error: "Choose a dealer client or employee role." });
  }
  if (role === "client" && !dealerId) {
    return jsonResponse(400, { error: "A dealer client must be linked to a dealer account." });
  }
  if (role === "employee" && dealerId) {
    return jsonResponse(400, { error: "Employee profiles cannot be linked to a single dealer." });
  }
  if (role === "client") {
    const { data: dealer, error: dealerError } = await callerClient
      .from("dealers")
      .select("id")
      .eq("id", dealerId)
      .maybeSingle();
    if (dealerError) {
      console.error("invite-user dealer lookup failed", {
        code: dealerError.code,
        message: dealerError.message,
      });
      return jsonResponse(500, { error: "Could not verify the selected dealer. Refresh the page and try again." });
    }
    if (!dealer) return jsonResponse(400, { error: "That dealer record is no longer available. Refresh the page and choose a dealer again." });

    // The database permits one client login per dealer. Check before creating
    // an Auth user so a duplicate assignment does not need to be rolled back.
    const { data: existingDealerLogin, error: existingLoginError } = await callerClient
      .from("profiles")
      .select("id")
      .eq("dealer_id", dealerId)
      .eq("role", "client")
      .maybeSingle();
    if (existingLoginError) {
      console.error("invite-user existing dealer login check failed", {
        code: existingLoginError.code,
        message: existingLoginError.message,
      });
      return jsonResponse(500, { error: "Could not check for an existing login for this dealer. Refresh the page and try again." });
    }
    if (existingDealerLogin) {
      return jsonResponse(409, { error: "This dealer already has a client login. Each dealer can currently have one client account." });
    }
  }

  let authUser;
  if (mode === "direct") {
    if (password.length < 12) return jsonResponse(400, { error: "Use a password with at least 12 characters." });
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (createError || !created.user) {
      return jsonResponse(400, { error: createError?.message || "The account could not be created." });
    }
    authUser = created.user;
  } else {
    const { data: invitation, error: invitationError } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName },
    });
    if (invitationError || !invitation.user) {
      return jsonResponse(400, { error: invitationError?.message || "The invitation could not be created." });
    }
    authUser = invitation.user;
  }

  const profile = {
    id: authUser.id,
    email: authUser.email || email,
    full_name: fullName,
    role,
    dealer_id: role === "client" ? dealerId : null,
    is_active: true,
  };
  // The Auth trigger creates a default profile; upsert its MIS role and dealer
  // link by the same Auth user ID.
  const { error: insertError } = await admin
    .from("profiles")
    .upsert(profile, { onConflict: "id" });
  if (insertError) {
    console.error("invite-user MIS profile save failed", {
      code: insertError.code,
      message: insertError.message,
    });
    const { error: cleanupError } = await admin.auth.admin.deleteUser(authUser.id);
    if (cleanupError) {
      console.error("invite-user Auth rollback failed", {
        code: cleanupError.code,
        message: cleanupError.message,
      });
      return jsonResponse(500, { error: "MIS profile save failed and the temporary Auth account could not be removed. Check Authentication → Users before retrying." });
    }
    return jsonResponse(500, { error: `MIS profile save failed; the temporary Auth account was removed. ${insertError.message}` });
  }

  return jsonResponse(201, { ...profile, mode });
});
