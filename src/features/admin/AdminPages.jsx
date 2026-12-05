import { useEffect, useState } from "react";
import { Button, Card, DataTable, Input, Modal, PageHeader, Select, StatusBadge } from "../../components/ui";
import { useApp } from "../../app/store";
import { addMissingSampleProducts, loadMISUsers, provisionMISUser } from "../../lib/misRepository";

const users = [
  { id: 1, name: "Anika Verma", email: "admin@mis.demo", role: "Admin", status: "Active", assignment: "All operational records" },
  { id: 2, name: "Maya Rao", email: "ops@mis.demo", role: "Employee", status: "Active", assignment: "Apex Process Systems, Pioneer Automation Works" },
  { id: 3, name: "Kabir Shah", email: "kabir@mis.demo", role: "Employee", status: "Active", assignment: "Vector Industrial Controls" },
  { id: 4, name: "Aarav Mehta", email: "dealer@mis.demo", role: "Client", status: "Active", assignment: "Apex Process Systems" },
];

export function UsersPage() {
  const { notify, user: currentUser, demoMode, dealers } = useApp();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ fullName: "", email: "", role: "client", dealerId: "", mode: "direct", password: "" });

  useEffect(() => {
    if (demoMode) return undefined;
    let active = true;
    setLoading(true);
    loadMISUsers()
      .then((profiles) => { if (active) setRows(profiles); })
      .catch((exception) => { if (active) setError(exception.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [demoMode]);

  async function sendInvite(event) {
    event.preventDefault();
    setError("");
    if (!form.fullName.trim() || !form.email.trim()) {
      setError("Enter the user's name and email address.");
      return;
    }
    if (form.role === "client" && !form.dealerId) {
      setError("Choose the dealer account for this client login.");
      return;
    }
    if (form.mode === "direct" && form.password.length < 12) {
      setError("Use a temporary password with at least 12 characters.");
      return;
    }
    setSending(true);
    try {
      const created = await provisionMISUser({ ...form, fullName: form.fullName.trim(), email: form.email.trim() });
      setRows((current) => [...current, created].sort((first, second) => first.full_name.localeCompare(second.full_name)));
      setOpen(false);
      setForm({ fullName: "", email: "", role: "client", dealerId: "", mode: "direct", password: "" });
      notify(created.mode === "direct" ? "Account created without email. Share the password privately." : "Invitation sent and MIS profile created.");
    } catch (exception) {
      setError(exception.message);
    } finally {
      setSending(false);
    }
  }

  if (demoMode) {
    return <div className="page"><PageHeader eyebrow="Admin" title="User Management" actions={<Button onClick={() => setOpen(true)}>Invite user</Button>} /><DataTable rows={users} columns={[{ key: "name", label: "User", render: (user) => <div><strong>{user.name}</strong><small>{user.email}</small></div> }, { key: "role", label: "Role", render: (user) => <StatusBadge tone="info">{user.role}</StatusBadge> }, { key: "session", label: "Status", render: (user) => { const loggedIn = user.email === currentUser.email; return <StatusBadge tone={loggedIn ? "success" : "muted"}>{loggedIn ? "Logged In" : "Logged Out"}</StatusBadge>; } }, { key: "status", label: "Account state", render: (user) => <StatusBadge tone="success">{user.status}</StatusBadge> }, { key: "assignment", label: "Dealer / assignment" }, { key: "action", label: "", render: () => <Button compact variant="ghost" onClick={() => notify("User editor opened in demo mode.")}>Manage</Button> }]} />{open && <Modal title="Invite user" description="This invitation is a demo-only preview." onClose={() => setOpen(false)} footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={() => { setOpen(false); notify("Demo invitation prepared."); }}>Prepare invite</Button></>}><Input id="invite-name" label="Full name" /><Input id="invite-email" label="Email address" type="email" /><Select id="invite-role" label="Role"><option>Employee</option><option>Client</option><option>Admin</option></Select></Modal>}</div>;
  }

  const liveColumns = [
    { key: "full_name", label: "User", render: (profile) => <div><strong>{profile.full_name}</strong><small>{profile.email}</small></div> },
    { key: "role", label: "Role", render: (profile) => <StatusBadge tone="info">{profile.role}</StatusBadge> },
    { key: "session", label: "Session", render: (profile) => { const loggedIn = profile.id === currentUser?.id; return <StatusBadge tone={loggedIn ? "success" : "muted"}>{loggedIn ? "Logged in" : "Not logged in"}</StatusBadge>; } },
    { key: "is_active", label: "Account state", render: (profile) => <StatusBadge tone={profile.is_active ? "success" : "warning"}>{profile.is_active ? "Active" : "Inactive"}</StatusBadge> },
    { key: "dealer_id", label: "Dealer", render: (profile) => profile.role === "client" ? dealers.find((dealer) => dealer.id === profile.dealer_id)?.name || "Dealer unavailable" : profile.role === "admin" ? "All records" : "Internal operations" },
  ];

  return <div className="page"><PageHeader eyebrow="Admin" title="User Management" description="Live accounts and MIS roles from Supabase." actions={<Button onClick={() => { setError(""); setOpen(true); }}>Add user</Button>} />{error && !open && <div className="form-alert" role="alert">{error}</div>}{loading ? <Card title="Loading user profiles"><p>Reading active MIS accounts…</p></Card> : <DataTable rows={rows} columns={liveColumns} empty="No MIS profiles are available." />}{open && <Modal title="Add MIS user" description="Create a Supabase sign-in account and its linked MIS profile." onClose={() => { if (!sending) { setOpen(false); setError(""); } }} footer={<><Button variant="ghost" disabled={sending} onClick={() => { setOpen(false); setError(""); }}>Cancel</Button><Button type="submit" form="invite-user-form" disabled={sending}>{sending ? form.mode === "direct" ? "Creating account…" : "Sending invitation…" : form.mode === "direct" ? "Create account" : "Send email invitation"}</Button></>}><form id="invite-user-form" onSubmit={sendInvite}><Select id="account-mode" label="Account setup" value={form.mode} onChange={(event) => setForm({ ...form, mode: event.target.value, password: "" })}><option value="direct">Create now without email</option><option value="invite">Send invitation email</option></Select><Input id="invite-name" label="Full name" autoComplete="name" value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} required /><Input id="invite-email" label="Email address (sign-in name)" type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /><Select id="invite-role" label="Role" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value, dealerId: "" })}><option value="client">Dealer client</option><option value="employee">Employee</option></Select>{form.role === "client" && <Select id="invite-dealer" label="Dealer account" value={form.dealerId} onChange={(event) => setForm({ ...form, dealerId: event.target.value })}><option value="">Choose a dealer</option>{dealers.map((dealer) => <option key={dealer.id} value={dealer.id}>{dealer.name}</option>)}</Select>}{form.mode === "direct" ? <><Input id="invite-password" label="Initial password" type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} minLength={12} required help="At least 12 characters. No email is sent; share this password privately. The email address will be marked confirmed." /><div className="info-callout"><p>No email is sent. The account is ready to sign in after creation. Share the password through a private channel.</p></div></> : <div className="info-callout"><p>Supabase sends the invitation email. The user sets their own password from that message.</p></div>}{error && <div className="form-alert" role="alert">{error}</div>}</form></Modal>}</div>;
}

export function SettingsPage() {
  const { notify, resetDemoWorkspace, demoMode, products, refreshDirectory } = useApp();
  const [confirm, setConfirm] = useState(false);
  const [catalogImporting, setCatalogImporting] = useState(false);
  const [catalogError, setCatalogError] = useState("");

  async function importSampleCatalog() {
    setCatalogError("");
    setCatalogImporting(true);
    try {
      const inserted = await addMissingSampleProducts();
      await refreshDirectory();
      notify(inserted ? `${inserted} sample product families added to Supabase.` : "The sample product families are already in Supabase.");
    } catch (exception) {
      setCatalogError(exception.message);
    } finally {
      setCatalogImporting(false);
    }
  }

  return <div className="page"><PageHeader eyebrow="Admin" title="Settings" /><div className="settings-grid"><Card title="Regional settings"><Select id="currency" label="Default currency"><option>INR — Indian Rupee</option></Select><Select id="timezone" label="Display timezone"><option>Asia/Kolkata (IST)</option></Select><Button onClick={() => notify("Settings saved for this demo session.")}>Save settings</Button></Card><Card title="Notifications"><label className="setting-check"><input type="checkbox" defaultChecked /> Shipment exceptions</label><label className="setting-check"><input type="checkbox" defaultChecked /> Warranty decisions</label><label className="setting-check"><input type="checkbox" defaultChecked /> Follow-up reminders</label></Card>{!demoMode && <Card title="Live product catalogue" description="Add the existing sample product families to the connected Supabase project. Existing product IDs are left as they are."><p>{products.length} product families currently loaded from Supabase.</p>{catalogError && <div className="form-alert" role="alert">{catalogError}</div>}<Button disabled={catalogImporting} onClick={importSampleCatalog}>{catalogImporting ? "Adding catalogue…" : "Add missing sample products"}</Button></Card>}<Card title="Demo data" description="This prototype uses entirely fictional records."><div className="danger-zone"><strong>Reset demo workspace</strong><p>Restore orders, tickets, meetings, discussions, follow-ups, and notifications to their original demo state.</p><Button variant="destructive" onClick={() => setConfirm(true)}>Reset demo data</Button></div></Card></div>{confirm && <Modal title="Reset all demo data?" description="This destructive action is restricted to this prototype environment." onClose={() => setConfirm(false)} footer={<><Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button><Button variant="destructive" onClick={resetDemoWorkspace}>Reset demo data</Button></>}><p>All persisted changes made in this browser demo will be discarded.</p></Modal>}</div>;
}

export function AuditPage() {
  const rows = [
    { id: 1, actor: "Maya Rao", action: "SHIPMENT_UPDATED", entity: "SHP-250518-B", time: "19 May 2025, 16:42", change: "Status: Preparing → In transit" },
    { id: 2, actor: "Anika Verma", action: "WARRANTY_DECIDED", entity: "WAR-2025-0038", time: "8 May 2025, 11:16", change: "Eligibility: Pending → Eligible" },
    { id: 3, actor: "System", action: "ORDER_CREATED", entity: "ORD-2025-0191", time: "14 May 2025, 09:08", change: "Source: Online" },
    { id: 4, actor: "Kabir Shah", action: "MEETING_CREATED", entity: "MTG-2025-0061", time: "13 May 2025, 15:30", change: "Dealer: Vector Industrial Controls" },
  ];
  return <div className="page"><PageHeader eyebrow="Admin · Read only" title="Audit History" /><div className="filter-bar"><Input id="audit-search" label="Actor or entity" placeholder="Search audit records" /><Select id="entity-type" label="Entity type"><option>All entities</option><option>Order</option><option>Shipment</option><option>Warranty</option></Select><Input id="audit-date" label="From date" type="date" /></div><DataTable rows={rows} columns={[{ key: "time", label: "Timestamp" }, { key: "actor", label: "Actor" }, { key: "action", label: "Action", render: (row) => <code>{row.action}</code> }, { key: "entity", label: "Target" }, { key: "change", label: "Safe change summary" }]} /></div>;
}
