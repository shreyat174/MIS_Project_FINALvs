import { useState } from "react";
import { Button, Card, DataTable, Input, Modal, PageHeader, Select, StatusBadge } from "../../components/ui";
import { useApp } from "../../app/store";

const users = [
  { id: 1, name: "Anika Verma", email: "admin@mis.demo", role: "Admin", status: "Active", assignment: "All operational records" },
  { id: 2, name: "Maya Rao", email: "ops@mis.demo", role: "Employee", status: "Active", assignment: "Apex Process Systems, Pioneer Automation Works" },
  { id: 3, name: "Kabir Shah", email: "kabir@mis.demo", role: "Employee", status: "Active", assignment: "Vector Industrial Controls" },
  { id: 4, name: "Aarav Mehta", email: "dealer@mis.demo", role: "Client", status: "Active", assignment: "Apex Process Systems" },
];

export function UsersPage() {
  const { notify, user: currentUser } = useApp();
  const [open, setOpen] = useState(false);
  return <div className="page"><PageHeader eyebrow="Admin" title="User Management" actions={<Button onClick={() => setOpen(true)}>Invite user</Button>} /><DataTable rows={users} columns={[{ key: "name", label: "User", render: (user) => <div><strong>{user.name}</strong><small>{user.email}</small></div> }, { key: "role", label: "Role", render: (user) => <StatusBadge tone="info">{user.role}</StatusBadge> }, { key: "session", label: "Status", render: (user) => { const loggedIn = user.email === currentUser.email; return <StatusBadge tone={loggedIn ? "success" : "muted"}>{loggedIn ? "Logged In" : "Logged Out"}</StatusBadge>; } }, { key: "status", label: "Account state", render: (user) => <StatusBadge tone="success">{user.status}</StatusBadge> }, { key: "assignment", label: "Dealer / assignment" }, { key: "action", label: "", render: () => <Button compact variant="ghost" onClick={() => notify("User editor opened in demo mode.")}>Manage</Button> }]} />{open && <Modal title="Invite user" description="A connected backend must create the identity and enforce role policy." onClose={() => setOpen(false)} footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={() => { setOpen(false); notify("Demo invitation prepared."); }}>Prepare invite</Button></>}><Input id="invite-name" label="Full name" /><Input id="invite-email" label="Email address" type="email" /><Select id="invite-role" label="Role"><option>Employee</option><option>Client</option><option>Admin</option></Select></Modal>}</div>;
}

export function SettingsPage() {
  const { notify, resetDemoWorkspace } = useApp();
  const [confirm, setConfirm] = useState(false);
  return <div className="page"><PageHeader eyebrow="Admin" title="Settings" /><div className="settings-grid"><Card title="Regional settings"><Select id="currency" label="Default currency"><option>INR — Indian Rupee</option></Select><Select id="timezone" label="Display timezone"><option>Asia/Kolkata (IST)</option></Select><Button onClick={() => notify("Settings saved for this demo session.")}>Save settings</Button></Card><Card title="Notifications"><label className="setting-check"><input type="checkbox" defaultChecked /> Shipment exceptions</label><label className="setting-check"><input type="checkbox" defaultChecked /> Warranty decisions</label><label className="setting-check"><input type="checkbox" defaultChecked /> Follow-up reminders</label></Card><Card title="Demo data" description="This prototype uses entirely fictional records."><div className="danger-zone"><strong>Reset demo workspace</strong><p>Restore orders, tickets, meetings, discussions, follow-ups, and notifications to their original demo state.</p><Button variant="destructive" onClick={() => setConfirm(true)}>Reset demo data</Button></div></Card></div>{confirm && <Modal title="Reset all demo data?" description="This destructive action is restricted to this prototype environment." onClose={() => setConfirm(false)} footer={<><Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button><Button variant="destructive" onClick={resetDemoWorkspace}>Reset demo data</Button></>}><p>All persisted changes made in this browser demo will be discarded.</p></Modal>}</div>;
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
