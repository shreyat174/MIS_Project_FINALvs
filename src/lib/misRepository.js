import { supabase } from "./supabase";
import { products as demoProducts } from "../data/demoData";

function check(result, label) {
  if (result.error) {
    const error = new Error(`${label}: ${result.error.message}`);
    error.code = result.error.code;
    throw error;
  }
  return result.data;
}

function migrationRequired(error) {
  if (["42P01", "PGRST202", "PGRST205"].includes(error?.code)) {
    return new Error("The MIS security migration is not active yet. Live order data is disabled until it has been reviewed and applied.");
  }
  return error;
}

function relationRows(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function displayProduct(product, fallbackId) {
  if (Array.isArray(product)) product = product[0];
  return product || { id: fallbackId, name: "Product unavailable", reference: "—", series: "—" };
}

function formatDiscussionTime(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

function mapDiscussionMessage(row) {
  return {
    id: row.id,
    authorId: row.sender_id,
    author: row.author_name,
    time: formatDiscussionTime(row.created_at),
    text: row.message,
  };
}

function mapTeamProject(row, members = []) {
  return {
    id: row.id,
    name: row.name,
    createdBy: row.created_by,
    createdAt: row.created_at,
    memberIds: members.filter((member) => member.project_id === row.id).map((member) => member.profile_id),
  };
}

function mapTeamConversation(row, members = []) {
  return {
    id: row.id,
    projectId: row.project_id,
    scope: row.scope,
    createdBy: row.created_by,
    title: row.title,
    purpose: row.purpose,
    createdAt: row.created_at,
    memberIds: members.filter((member) => member.discussion_id === row.id).map((member) => member.profile_id),
  };
}

async function getAuthenticatedMISProfile(label) {
  const { user } = check(await supabase.auth.getUser(), `${label}: could not verify the authenticated user`);
  if (!user) throw new Error(`${label}: authentication is required.`);
  const profile = check(
    await supabase
      .from("profiles")
      .select("dealer_id, full_name, role, is_active")
      .eq("id", user.id)
      .maybeSingle(),
    `${label}: could not load the MIS profile`,
  );
  if (!profile || profile.is_active !== true) {
    throw new Error(`${label}: an active MIS profile is required.`);
  }
  return { user, profile };
}

function mapWarrantyTicket(row) {
  const updates = relationRows(row.warranty_updates)
    .sort((a, b) => (a.created_at || "").localeCompare(b.created_at || ""));
  return {
    id: row.id,
    code: row.code,
    dealerId: row.dealer_id,
    productId: row.product_id,
    orderId: row.order_id,
    date: row.ticket_date,
    status: row.status,
    eligibility: row.eligibility,
    category: row.category,
    description: row.description,
    reason: row.reason,
    approver: row.approver,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    clientUpdates: updates.filter((item) => item.visibility === "client").map((item) => item.message),
    internalUpdates: updates.filter((item) => item.visibility === "internal").map((item) => item.message),
    warrantyUpdates: updates.map((item) => ({
      id: item.id,
      ticketId: item.ticket_id,
      createdBy: item.created_by,
      createdAt: item.created_at,
      message: item.message,
      visibility: item.visibility,
    })),
  };
}

function mapMeeting(row) {
  return {
    id: row.id,
    dealerId: row.dealer_id,
    date: row.meeting_date,
    channel: row.channel,
    summary: row.summary,
    attendees: row.attendees,
    next: row.next_action,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

function mapFollowup(row) {
  return {
    id: row.id,
    title: row.title,
    dealerId: row.dealer_id,
    ownerId: row.owner_id,
    owner: row.owner_name,
    dueDate: row.due_date,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function requestPasswordReset(email, redirectTo) {
  if (!supabase) throw new Error("Password reset is unavailable while demo mode is enabled.");
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
  if (error) throw error;
}

export async function updateMISPassword(password) {
  if (!supabase) throw new Error("Password reset is unavailable while demo mode is enabled.");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export async function insertMISDealer(values) {
  if (!supabase) throw new Error("Dealer records can only be created in live mode.");
  const result = await supabase.from("dealers").insert({
    id: crypto.randomUUID(),
    code: values.code.trim(),
    name: values.name.trim(),
    contact: values.contact.trim() || null,
    email: values.email.trim() || null,
    phone: values.phone.trim() || null,
    city: values.city.trim() || null,
    status: values.status,
  }).select("*").single();
  const dealer = check(result, "Could not create dealer record");
  return { ...dealer, assignee: "—" };
}

export async function loadDirectory() {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const [productResult, dealerResult] = await Promise.all([
    supabase.from("products").select("*").order("name"),
    supabase.from("dealers").select("*").order("name"),
  ]);
  const productRows = check(productResult, "Could not load the product catalogue") || [];
  const dealerRows = check(dealerResult, "Could not load dealer records") || [];
  return {
    products: productRows.map((product) => ({
      ...product,
      active: product.active === true,
      configurable: product.configurable === true,
      specs: Array.isArray(product.specs) ? product.specs : [],
      tone: product.tone || "blue",
    })),
    dealers: dealerRows.map((dealer) => ({
      ...dealer,
      assignee: "—",
    })),
  };
}

export async function loadMeetings() {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const rows = check(
    await supabase.from("meetings").select("*").order("meeting_date", { ascending: false }),
    "Could not load meetings",
  ) || [];
  return rows.map(mapMeeting);
}

export async function insertMeeting(values) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { user, profile } = await getAuthenticatedMISProfile("Could not create meeting");
  if (!["employee", "admin"].includes(profile.role)) {
    throw new Error("Only internal users can record meetings.");
  }

  const dealerId = typeof values.dealerId === "string" ? values.dealerId.trim() : "";
  const meetingDate = typeof values.date === "string" ? values.date.trim().slice(0, 10) : "";
  const summary = typeof values.summary === "string" ? values.summary.trim() : "";
  const attendees = typeof values.attendees === "string" ? values.attendees.trim() : "";
  if (!dealerId || !meetingDate || !summary || !attendees) {
    throw new Error("Dealer, date, attendees, and summary are required.");
  }

  const row = check(
    await supabase.from("meetings").insert({
      id: crypto.randomUUID(),
      dealer_id: dealerId,
      meeting_date: meetingDate,
      channel: typeof values.channel === "string" ? values.channel.trim() || null : null,
      summary,
      attendees,
      next_action: typeof values.next === "string" ? values.next.trim() || null : null,
      created_by: user.id,
    }).select("*").single(),
    "Could not create meeting",
  );
  return mapMeeting(row);
}

export async function loadFollowups() {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const rows = check(
    await supabase.from("followups").select("*").order("due_date", { ascending: true }),
    "Could not load follow-ups",
  ) || [];
  return rows.map(mapFollowup);
}

export async function insertFollowup(values) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { user, profile } = await getAuthenticatedMISProfile("Could not create follow-up");
  if (!["employee", "admin"].includes(profile.role)) {
    throw new Error("Only internal users can create follow-ups.");
  }

  const title = typeof values.title === "string" ? values.title.trim() : "";
  const dealerId = typeof values.dealerId === "string" ? values.dealerId.trim() : "";
  const dueDate = typeof values.dueDate === "string" ? values.dueDate.trim() : "";
  if (!title || !dealerId || !dueDate) {
    throw new Error("A title, dealer, and due date are required.");
  }

  let ownerId;
  let ownerName;
  if (profile.role === "employee") {
    ownerId = user.id;
    ownerName = profile.full_name;
  } else {
    ownerId = typeof values.ownerId === "string" ? values.ownerId.trim() : "";
    if (!ownerId) throw new Error("An assigned employee is required.");
    const employees = await loadMISUsers();
    const employee = employees.find((candidate) =>
      candidate.id === ownerId && candidate.role === "employee" && candidate.is_active === true,
    );
    if (!employee) throw new Error("Choose an active employee to assign this follow-up.");
    ownerId = employee.id;
    ownerName = employee.full_name;
  }

  const row = check(
    await supabase.from("followups").insert({
      id: crypto.randomUUID(),
      title,
      dealer_id: dealerId,
      owner_id: ownerId,
      owner_name: ownerName,
      due_date: dueDate,
      status: "Open",
    }).select("*").single(),
    "Could not create follow-up",
  );
  return mapFollowup(row);
}

export async function updateFollowupStatus(id, status) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { profile } = await getAuthenticatedMISProfile("Could not update follow-up");
  if (!["employee", "admin"].includes(profile.role)) {
    throw new Error("Only internal users can update follow-ups.");
  }
  if (typeof id !== "string" || !id.trim() || typeof status !== "string" || !status.trim()) {
    throw new Error("A follow-up and status are required.");
  }

  const row = check(
    await supabase
      .from("followups")
      .update({ status: status.trim(), updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .single(),
    "Could not update follow-up status",
  );
  return mapFollowup(row);
}

export async function loadMISUsers() {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  return check(
    await supabase
      .from("profiles")
      .select("id, full_name, email, role, dealer_id, is_active")
      .order("full_name"),
    "Could not load MIS user profiles",
  ) || [];
}

export async function loadTeamsProjects() {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { profile } = await getAuthenticatedMISProfile("Could not load Teams projects");
  if (!["employee", "admin"].includes(profile.role)) {
    throw new Error("Only internal users can load Teams projects.");
  }
  const rows = check(
    await supabase
      .from("projects")
      .select("id, name, created_by, created_at")
      .order("name"),
    "Could not load Teams projects",
  ) || [];
  if (!rows.length) return [];
  const memberships = check(
    await supabase
      .from("project_members")
      .select("project_id, profile_id")
      .in("project_id", rows.map((row) => row.id)),
    "Could not load project membership",
  ) || [];
  return rows.map((row) => mapTeamProject(row, memberships));
}

export async function loadTeamsProjectMembers(projectId) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { profile } = await getAuthenticatedMISProfile("Could not load project members");
  if (!["employee", "admin"].includes(profile.role)) {
    throw new Error("Only internal users can load project members.");
  }
  if (typeof projectId !== "string" || !projectId.trim()) {
    throw new Error("A project is required to load its members.");
  }
  const [members, eligible] = await Promise.all([
    supabase
      .from("project_members")
      .select("profile_id")
      .eq("project_id", projectId.trim()),
    supabase.rpc("teams_get_project_eligible_members", { p_project_id: projectId.trim() }),
  ]);
  const memberRows = check(members, "Could not load project membership") || [];
  const eligibleRows = check(eligible, "Could not load eligible project members") || [];
  const eligibleById = new Map(eligibleRows.map((row) => [row.profile_id, row]));
  return {
    members: memberRows.map((row) => {
      const profileRow = eligibleById.get(row.profile_id);
      return {
        id: row.profile_id,
        name: profileRow?.full_name || "Inactive or unavailable member",
        role: profileRow?.role || "employee",
        isActive: Boolean(profileRow),
      };
    }),
    eligibleMembers: eligibleRows.map((row) => ({ id: row.profile_id, name: row.full_name, role: row.role })),
  };
}

export async function loadTeamsEligibleMembers(projectId) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { profile } = await getAuthenticatedMISProfile("Could not load eligible conversation members");
  if (!["employee", "admin"].includes(profile.role)) {
    throw new Error("Only internal users can load eligible conversation members.");
  }
  if (typeof projectId !== "string" || !projectId.trim()) {
    throw new Error("A project is required to load eligible conversation members.");
  }
  const rows = check(
    await supabase.rpc("teams_get_project_eligible_members", { p_project_id: projectId.trim() }),
    "Could not load eligible conversation members",
  ) || [];
  return rows.map((row) => ({ id: row.profile_id, name: row.full_name, role: row.role }));
}

export async function loadTeamsConversations(projectId) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { profile } = await getAuthenticatedMISProfile("Could not load project conversations");
  if (!["employee", "admin"].includes(profile.role)) {
    throw new Error("Only internal users can load project conversations.");
  }
  if (typeof projectId !== "string" || !projectId.trim()) {
    throw new Error("A project is required to load conversations.");
  }
  const rows = check(
    await supabase
      .from("discussions")
      .select("id, project_id, scope, created_by, title, purpose, created_at")
      .eq("project_id", projectId.trim())
      .eq("scope", "Project")
      .order("created_at", { ascending: false }),
    "Could not load project conversations",
  ) || [];
  if (!rows.length) return [];
  const memberships = check(
    await supabase
      .from("discussion_members")
      .select("discussion_id, profile_id")
      .in("discussion_id", rows.map((row) => row.id)),
    "Could not load conversation membership",
  ) || [];
  return rows.map((row) => mapTeamConversation(row, memberships));
}

export async function loadTeamsMessages(discussionId) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { profile } = await getAuthenticatedMISProfile("Could not load conversation messages");
  if (!["employee", "admin"].includes(profile.role)) {
    throw new Error("Only internal users can load conversation messages.");
  }
  if (typeof discussionId !== "string" || !discussionId.trim()) {
    throw new Error("A conversation is required to load messages.");
  }
  const rows = check(
    await supabase
      .from("messages")
      .select("id, discussion_id, sender_id, author_name, message, created_at")
      .eq("discussion_id", discussionId.trim())
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
    "Could not load conversation messages",
  ) || [];
  return rows.map(mapDiscussionMessage);
}

export async function createTeamsProject(name) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { user, profile } = await getAuthenticatedMISProfile("Could not create Teams project");
  if (profile.role !== "admin") throw new Error("Only admins can create projects.");
  const projectName = typeof name === "string" ? name.trim() : "";
  if (!projectName) throw new Error("A project name is required.");
  const row = check(
    await supabase
      .from("projects")
      .insert({ name: projectName, created_by: user.id })
      .select("id, name, created_by, created_at")
      .single(),
    "Could not create Teams project",
  );
  return mapTeamProject(row);
}

export async function renameTeamsProject(projectId, name) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { profile } = await getAuthenticatedMISProfile("Could not rename Teams project");
  if (profile.role !== "admin") throw new Error("Only admins can rename projects.");
  const normalizedId = typeof projectId === "string" ? projectId.trim() : "";
  const normalizedName = typeof name === "string" ? name.trim() : "";
  if (!normalizedId || !normalizedName) throw new Error("A project and project name are required.");
  const row = check(
    await supabase
      .from("projects")
      .update({ name: normalizedName })
      .eq("id", normalizedId)
      .select("id, name, created_by, created_at")
      .single(),
    "Could not rename Teams project",
  );
  return mapTeamProject(row);
}

export async function deleteTeamsProject(projectId) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { profile } = await getAuthenticatedMISProfile("Could not delete Teams project");
  if (profile.role !== "admin") throw new Error("Only admins can delete projects.");
  const normalizedId = typeof projectId === "string" ? projectId.trim() : "";
  if (!normalizedId) throw new Error("A project is required.");
  const row = check(
    await supabase
      .from("projects")
      .delete()
      .eq("id", normalizedId)
      .select("id")
      .maybeSingle(),
    "Could not delete Teams project",
  );
  if (!row) throw new Error("The project was not found or cannot be deleted.");
}

export async function addTeamsProjectMember(projectId, profileId) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { user, profile } = await getAuthenticatedMISProfile("Could not add project member");
  if (profile.role !== "admin") throw new Error("Only admins can manage project membership.");
  if (typeof projectId !== "string" || !projectId.trim() || typeof profileId !== "string" || !profileId.trim()) {
    throw new Error("A project and employee are required.");
  }
  check(
    await supabase
      .from("project_members")
      .insert({ project_id: projectId.trim(), profile_id: profileId.trim(), added_by: user.id }),
    "Could not add project member",
  );
}

export async function removeTeamsProjectMember(projectId, profileId) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { profile } = await getAuthenticatedMISProfile("Could not remove project member");
  if (profile.role !== "admin") throw new Error("Only admins can manage project membership.");
  if (typeof projectId !== "string" || !projectId.trim() || typeof profileId !== "string" || !profileId.trim()) {
    throw new Error("A project and employee are required.");
  }
  const row = check(
    await supabase
      .from("project_members")
      .delete()
      .eq("project_id", projectId.trim())
      .eq("profile_id", profileId.trim())
      .select("profile_id")
      .maybeSingle(),
    "Could not remove project member",
  );
  if (!row) throw new Error("The project member was not found or cannot be removed.");
}

export async function createTeamsConversation(projectId, title, purpose) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { user, profile } = await getAuthenticatedMISProfile("Could not create project conversation");
  if (!["employee", "admin"].includes(profile.role)) {
    throw new Error("Only internal users can create project conversations.");
  }
  const normalizedProjectId = typeof projectId === "string" ? projectId.trim() : "";
  const normalizedTitle = typeof title === "string" ? title.trim() : "";
  const normalizedPurpose = typeof purpose === "string" ? purpose.trim() : "";
  if (!normalizedProjectId || !normalizedTitle || !normalizedPurpose) {
    throw new Error("A project, conversation title, and purpose are required.");
  }
  const row = check(
    await supabase
      .from("discussions")
      .insert({
        id: crypto.randomUUID(),
        project_id: normalizedProjectId,
        scope: "Project",
        created_by: user.id,
        dealer_id: null,
        order_id: null,
        title: normalizedTitle,
        purpose: normalizedPurpose,
      })
      .select("id, project_id, scope, created_by, title, purpose, created_at")
      .single(),
    "Could not create project conversation",
  );
  return mapTeamConversation(row, [{ discussion_id: row.id, profile_id: user.id }]);
}

export async function renameTeamsConversation(discussionId, title, purpose) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { profile } = await getAuthenticatedMISProfile("Could not rename project conversation");
  if (profile.role !== "admin") throw new Error("Only admins can rename conversations.");
  const normalizedId = typeof discussionId === "string" ? discussionId.trim() : "";
  const normalizedTitle = typeof title === "string" ? title.trim() : "";
  const normalizedPurpose = typeof purpose === "string" ? purpose.trim() : "";
  if (!normalizedId || !normalizedTitle || !normalizedPurpose) {
    throw new Error("A conversation, title, and purpose are required.");
  }
  const row = check(
    await supabase
      .from("discussions")
      .update({ title: normalizedTitle, purpose: normalizedPurpose })
      .eq("id", normalizedId)
      .eq("scope", "Project")
      .select("id, project_id, scope, created_by, title, purpose, created_at")
      .single(),
    "Could not rename project conversation",
  );
  return mapTeamConversation(row);
}

export async function deleteTeamsConversation(discussionId) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { profile } = await getAuthenticatedMISProfile("Could not delete project conversation");
  if (profile.role !== "admin") throw new Error("Only admins can delete conversations.");
  const normalizedId = typeof discussionId === "string" ? discussionId.trim() : "";
  if (!normalizedId) throw new Error("A conversation is required.");
  const row = check(
    await supabase
      .from("discussions")
      .delete()
      .eq("id", normalizedId)
      .eq("scope", "Project")
      .select("id")
      .maybeSingle(),
    "Could not delete project conversation",
  );
  if (!row) throw new Error("The project conversation was not found or cannot be deleted.");
}

export async function addTeamsConversationMember(discussionId, profileId) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { user, profile } = await getAuthenticatedMISProfile("Could not add conversation member");
  if (!["employee", "admin"].includes(profile.role)) {
    throw new Error("Only internal users can manage conversation membership.");
  }
  if (typeof discussionId !== "string" || !discussionId.trim() || typeof profileId !== "string" || !profileId.trim()) {
    throw new Error("A conversation and eligible member are required.");
  }
  check(
    await supabase
      .from("discussion_members")
      .insert({ discussion_id: discussionId.trim(), profile_id: profileId.trim(), added_by: user.id }),
    "Could not add conversation member",
  );
}

export async function removeTeamsConversationMember(discussionId, profileId) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { profile } = await getAuthenticatedMISProfile("Could not remove conversation member");
  if (!["employee", "admin"].includes(profile.role)) {
    throw new Error("Only internal users can manage conversation membership.");
  }
  if (typeof discussionId !== "string" || !discussionId.trim() || typeof profileId !== "string" || !profileId.trim()) {
    throw new Error("A conversation and member are required.");
  }
  const row = check(
    await supabase
      .from("discussion_members")
      .delete()
      .eq("discussion_id", discussionId.trim())
      .eq("profile_id", profileId.trim())
      .select("profile_id")
      .maybeSingle(),
    "Could not remove conversation member",
  );
  if (!row) throw new Error("The conversation member was not found or cannot be removed.");
}

export async function insertDiscussionMessage(discussionId, message) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { user, profile } = await getAuthenticatedMISProfile("Could not send discussion message");
  if (!["employee", "admin"].includes(profile.role)) {
    throw new Error("Only internal users can post messages.");
  }
  if (typeof discussionId !== "string" || !discussionId.trim() || typeof message !== "string" || !message.trim()) {
    throw new Error("A discussion and message are required.");
  }

  const row = check(
    await supabase.from("messages").insert({
      id: crypto.randomUUID(),
      discussion_id: discussionId.trim(),
      message: message.trim(),
      sender_id: user.id,
    }).select("*").single(),
    "Could not send discussion message",
  );
  return mapDiscussionMessage(row);
}

export async function provisionMISUser({ fullName, email, role, dealerId, mode, password }) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const result = await supabase.functions.invoke("invite-user", {
    body: { fullName, email, role, dealerId: dealerId || null, mode, password },
  });
  if (result.error) {
    let message = result.error.message;
    try {
      const response = result.error.context;
      if (typeof response?.json === "function") {
        const body = await response.json();
        message = body.error || message;
      }
    } catch {
      // Keep the SDK error when the function response is not JSON.
    }
    throw new Error(message);
  }
  return result.data;
}

export async function addMissingSampleProducts() {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const rows = demoProducts.map(({ id, reference, name, category, brand, series, configurable, active, description, specs, tone }) => ({
    id, reference, name, category, brand, series, configurable, active, description, specs, tone,
  }));
  const result = await supabase
    .from("products")
    .upsert(rows, { onConflict: "id", ignoreDuplicates: true })
    .select("id");
  return (check(result, "Could not add sample product families") || []).length;
}

export async function loadOrders() {
  if (!supabase) throw new Error("Supabase is not configured for live data.");

  // This table is created by the security baseline. Its presence is the minimum
  // gate before exposing live order records to the application.
  const baseline = await supabase.from("order_commercial").select("order_id").limit(0);
  if (baseline.error) throw migrationRequired(baseline.error);

  const rows = check(
    await supabase.from("orders").select("*").order("order_date", { ascending: false }),
    "Could not load orders",
  ) || [];
  if (rows.length === 0) return [];

  const orderIds = rows.map((row) => row.id);
  const [itemRows, shipmentRows, updateRows, commercialRows] = await Promise.all([
    supabase.from("order_items").select("*, products(*)").in("order_id", orderIds),
    supabase.from("shipments").select("*, shipment_items(*, products(*))").in("order_id", orderIds),
    supabase.from("order_updates").select("*").in("order_id", orderIds),
    supabase.from("order_commercial").select("*").in("order_id", orderIds),
  ]);

  const items = check(itemRows, "Could not load order items") || [];
  const shipments = check(shipmentRows, "Could not load shipments") || [];
  const updates = check(updateRows, "Could not load order updates") || [];
  const commercial = check(commercialRows, "Could not load internal commercial records") || [];
  const group = (values, key) => values.reduce((map, value) => {
    const bucket = map.get(value[key]) || [];
    bucket.push(value);
    map.set(value[key], bucket);
    return map;
  }, new Map());
  const itemsByOrder = group(items, "order_id");
  const shipmentsByOrder = group(shipments, "order_id");
  const updatesByOrder = group(updates, "order_id");
  const commercialByOrder = new Map(commercial.map((row) => [row.order_id, row]));
  const codeById = new Map(rows.map((row) => [row.id, row.code]));

  return rows.map((row) => {
    const orderCommercial = commercialByOrder.get(row.id);
    const orderItems = (itemsByOrder.get(row.id) || []).map((item) => {
      const product = displayProduct(item.products, item.product_id);
      return {
        id: item.id,
        productId: item.product_id,
        reference: product.reference,
        name: product.name,
        series: product.series || product.category || "—",
        quantity: item.quantity,
        applicationNote: item.application_note || "",
      };
    });
    const orderShipments = (shipmentsByOrder.get(row.id) || []).map((shipment) => {
      const shipmentLines = relationRows(shipment.shipment_items).map((line) => {
        const product = displayProduct(line.products, line.product_id);
        return {
          orderItemId: line.order_item_id,
          productId: line.product_id,
          name: product.name,
          quantity: line.quantity,
        };
      });
      return {
        id: shipment.id,
        code: shipment.code,
        status: shipment.status,
        items: shipmentLines.map((line) => `${line.name} × ${line.quantity}`).join(", ") || "Shipment item details unavailable",
        lines: shipmentLines,
        estimatedDispatch: shipment.estimated_dispatch,
        estimatedDelivery: shipment.estimated_delivery,
        actualDispatch: shipment.actual_dispatch,
        actualDelivery: shipment.actual_delivery,
        carrier: shipment.carrier,
        updatedAt: shipment.updated_at,
        updatedBy: shipment.updated_by,
      };
    });
    const orderUpdates = (updatesByOrder.get(row.id) || [])
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
      .map((update) => update.message);
    const commercialNotes = Array.isArray(orderCommercial?.commercial_notes)
      ? orderCommercial.commercial_notes.filter((note) => typeof note === "string")
      : [];

    return {
      id: row.id,
      code: row.code,
      dealerId: row.dealer_id,
      date: row.order_date,
      source: row.source || "—",
      recordType: row.record_type,
      status: row.status,
      paymentStatus: row.payment_status || "Not recorded",
      createdBy: row.created_by,
      dealerNote: row.dealer_note || "",
      convertedOrderId: row.converted_order_id,
      convertedAt: row.converted_at,
      originatingRequestId: row.originating_request_id,
      originatingRequestCode: codeById.get(row.originating_request_id),
      items: orderItems,
      shipments: orderShipments,
      updates: orderUpdates,
      commercial: {
        stage: orderCommercial?.commercial_stage || "Awaiting review",
        approval: orderCommercial?.commercial_approval || "Not submitted",
        updatedBy: orderCommercial?.commercial_updated_by || "—",
        updatedAt: orderCommercial?.commercial_updated_at || "—",
        notes: commercialNotes,
        internalNote: orderCommercial?.internal_note || "",
        convertedBy: orderCommercial?.converted_by || null,
      },
    };
  });
}

export async function loadWarrantyTickets() {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const rows = check(
    await supabase
      .from("warranty_tickets")
      .select("*, warranty_updates(*)")
      .order("ticket_date", { ascending: false }),
    "Could not load warranty tickets",
  ) || [];
  return rows.map(mapWarrantyTicket);
}

export async function insertWarrantyTicket(values) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { user, profile } = await getAuthenticatedMISProfile("Could not create warranty ticket");
  if (profile.role !== "client" || !profile.dealer_id) {
    throw new Error("Only an active dealer client can submit a warranty ticket.");
  }

  const productId = typeof values.productId === "string" ? values.productId.trim() : "";
  const category = typeof values.category === "string" ? values.category.trim() : "";
  const description = typeof values.description === "string" ? values.description.trim() : "";
  const orderId = typeof values.orderId === "string" ? values.orderId.trim() : "";
  if (!productId || !category || description.length < 12) {
    throw new Error("Valid product, category, and issue details are required.");
  }

  const product = check(
    await supabase.from("products").select("id").eq("id", productId).maybeSingle(),
    "Could not verify the selected product",
  );
  if (!product) throw new Error("Select an available product.");

  if (orderId) {
    const order = check(
      await supabase
        .from("orders")
        .select("id, dealer_id, record_type")
        .eq("id", orderId)
        .maybeSingle(),
      "Could not verify the selected order",
    );
    if (!order || order.dealer_id !== profile.dealer_id || order.record_type !== "Confirmed order") {
      throw new Error("Select a confirmed order belonging to your dealer account.");
    }
    const orderItems = check(
      await supabase.from("order_items").select("id").eq("order_id", orderId).eq("product_id", productId),
      "Could not verify the product on the selected order",
    ) || [];
    if (orderItems.length === 0) {
      throw new Error("The selected product is not part of that order.");
    }
  }

  const id = crypto.randomUUID();
  const ticketDate = new Date().toISOString().slice(0, 10);
  const row = check(
    await supabase.from("warranty_tickets").insert({
      id,
      code: `WAR-${ticketDate.slice(0, 4)}-${id.slice(0, 8).toUpperCase()}`,
      dealer_id: profile.dealer_id,
      product_id: productId,
      order_id: orderId || null,
      ticket_date: ticketDate,
      status: "Submitted",
      created_by: user.id,
      category,
      description,
      eligibility: "Pending",
      reason: "Awaiting review.",
    }).select("*").single(),
    "Could not create warranty ticket",
  );
  return mapWarrantyTicket({ ...row, warranty_updates: [] });
}

export async function reviewWarrantyTicket(ticketId, decision, reason) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const { user, profile } = await getAuthenticatedMISProfile("Could not review warranty ticket");
  if (!["employee", "admin"].includes(profile.role)) {
    throw new Error("Only internal users can decide warranty eligibility.");
  }
  if (!["Eligible", "Not eligible", "More information required"].includes(decision) || typeof reason !== "string" || reason.trim().length < 12) {
    throw new Error("A valid decision and reason are required.");
  }

  const normalizedReason = reason.trim();
  const updated = check(
    await supabase
      .from("warranty_tickets")
      .update({
        eligibility: decision,
        status: decision === "More information required" ? "Information required" : "Eligibility decided",
        reason: normalizedReason,
        approver: profile.full_name || user.email || user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", ticketId)
      .select("*")
      .single(),
    "Could not update warranty review",
  );

  check(
    await supabase.from("warranty_updates").insert({
      ticket_id: ticketId,
      created_by: user.id,
      message: `Warranty eligibility decision: ${decision}. Explanation: ${normalizedReason}`,
      visibility: "client",
    }).select("id").single(),
    "Could not save dealer-visible warranty update",
  );

  const row = check(
    await supabase
      .from("warranty_tickets")
      .select("*, warranty_updates(*)")
      .eq("id", updated.id)
      .single(),
    "Could not reload reviewed warranty ticket",
  );
  return mapWarrantyTicket(row);
}

function formatNotificationTime(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export async function loadNotifications() {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const rows = check(
    await supabase.from("notifications").select("*").order("created_at", { ascending: false }),
    "Could not load notifications",
  ) || [];
  return rows.map((row) => ({
    id: row.id,
    audience: row.audience,
    dealerId: row.dealer_id,
    recipientId: row.recipient_id,
    title: row.title,
    type: row.type || "Update",
    path: row.path || "/",
    time: formatNotificationTime(row.created_at),
    read: row.is_read === true,
  }));
}

export async function updateNotificationRead(id, read) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  check(await supabase.from("notifications").update({ is_read: read }).eq("id", id).select("id"), "Could not update notification");
}

export async function markNotificationsRead(ids) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  if (!ids.length) return;
  check(await supabase.from("notifications").update({ is_read: true }).in("id", ids).select("id"), "Could not update notifications");
}

export async function submitOrderRequest({ dealerId, dealerNote, items }) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const result = await supabase.rpc("submit_order_request", {
    p_dealer_id: dealerId || null,
    p_dealer_note: dealerNote || "",
    p_items: items.map((item) => ({
      product_id: item.productId,
      quantity: item.quantity,
      application_note: item.applicationNote,
    })),
  });
  if (result.error) throw migrationRequired(result.error);
  return result.data;
}

export async function approveOrderRequest(orderId, note) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const result = await supabase.rpc("approve_order_request", {
    p_order_id: orderId,
    p_note: note || "",
  });
  if (result.error) throw migrationRequired(result.error);
}

export async function convertOrderRequest(orderId) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const result = await supabase.rpc("convert_order_request", { p_order_id: orderId });
  if (result.error) throw migrationRequired(result.error);
  return result.data;
}

export async function createOrderShipment({ orderId, code, status, estimatedDispatch, estimatedDelivery, items }) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const result = await supabase.rpc("create_order_shipment", {
    p_order_id: orderId,
    p_code: code,
    p_status: status,
    p_estimated_dispatch: estimatedDispatch,
    p_estimated_delivery: estimatedDelivery,
    p_lines: items.map((item) => ({ order_item_id: item.orderItemId, quantity: Number(item.quantity) })),
  });
  if (result.error) throw migrationRequired(result.error);
  return result.data;
}

export async function advanceOrderShipment(orderId, shipmentId, expectedStatus) {
  if (!supabase) throw new Error("Supabase is not configured for live data.");
  const result = await supabase.rpc("advance_order_shipment", {
    p_order_id: orderId,
    p_shipment_id: shipmentId,
    p_expected_status: expectedStatus,
  });
  if (result.error) throw migrationRequired(result.error);
  return result.data;
}
