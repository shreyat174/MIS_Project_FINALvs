import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Clock3, ClipboardCheck, FileCheck2, FolderKanban, MessageSquare, MoreHorizontal, Package, Pencil, Plus, ShieldAlert, Trash2, Truck, UserPlus, Users } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { useApp } from "../../app/store";
import { dealers as demoDealers } from "../../data/demoData";
import { date } from "../../lib/formatting";
import { Button, Card, DataTable, DateDisplay, DetailLink, EmptyState, Input, MetricCard, Modal, PageHeader, SearchInput, Select, StatusBadge, Tabs, Textarea } from "../../components/ui";

const dealerName = (id, records = demoDealers) => records.find((dealer) => dealer.id === id)?.name || "Unknown dealer";

const recentActivity = [
  { id: "shipment-dispatched", title: "Shipment SHP-250518-B dispatched", detail: "Maya Rao · 19 May, 16:42", timestamp: "2025-05-19T16:42:00" },
  { id: "scope-updated", title: "Technical scope updated for Apex Process Systems", detail: "Maya Rao · 17 May, 12:08", timestamp: "2025-05-17T12:08:00" },
  { id: "warranty-submitted", title: "Warranty ticket submitted", detail: "Apex Process Systems · 15 May, 09:31", timestamp: "2025-05-15T09:31:00" },
];

export function Dashboard() {
  const { orders, tickets, followups, dealers } = useApp();
  const openFollowups = followups.filter((item) => item.status !== "Completed").length;
  const now = Date.now();
  const approachingWindow = 7 * 24 * 60 * 60 * 1000;
  const attentionItems = [
    ...followups.filter((item) => item.status !== "Completed").map((item) => {
      const deadline = new Date(`${item.dueDate}T23:59:59`).getTime();
      return {
        id: item.id,
        title: item.title,
        detail: `${dealerName(item.dealerId, dealers)} · due ${date(item.dueDate)}`,
        meta: item.owner,
        to: "/internal/followups",
        state: deadline < now ? "overdue" : deadline - now <= approachingWindow ? "upcoming" : "normal",
      };
    }),
    { id: "commercial-review", title: "Commercial review in progress", detail: "REQ-2025-0176 · Apex Process Systems", meta: "Pending", to: "/internal/orders/o2", state: "normal", icon: FileCheck2 },
    { id: "delivery-pending", title: "Actual delivery pending", detail: "SHP-250518-B · Apex Process Systems", meta: "In transit", to: "/internal/orders/o1", state: "normal", icon: Truck },
  ];
  const orderedActivity = [...recentActivity].sort((first, second) => new Date(second.timestamp) - new Date(first.timestamp));
  return <div className="page"><PageHeader eyebrow="Tuesday, 20 May 2025" title="Work Overview" actions={<Link className="button button--primary" to="/internal/orders/new">Create dealer request</Link>} />
    <div className="metric-grid">
      <Link className="dashboard-metric-link" to="/internal/dealers" aria-label="View assigned dealers"><MetricCard label="Assigned dealers" value={dealers.length} detail="3 active · 1 under review" icon={Users} /></Link>
      <Link className="dashboard-metric-link" to="/internal/followups" aria-label="View open follow-ups"><MetricCard label="Open follow-ups" value={openFollowups} detail={`${followups.filter((item) => item.status !== "Completed" && new Date(`${item.dueDate}T23:59:59`).getTime() < now).length} currently overdue`} icon={ClipboardCheck} /></Link>
      <Link className="dashboard-metric-link" to="/internal/orders" aria-label="View requests under review"><MetricCard label="Requests under review" value={orders.filter((item) => item.recordType === "Request").length} detail="Technical and commercial stages" icon={FileCheck2} /></Link>
      <Link className="dashboard-metric-link" to="/internal/orders" aria-label="View active confirmed orders"><MetricCard label="Confirmed orders active" value={orders.filter((item) => item.recordType === "Confirmed order" && item.status !== "Delivered").length} detail="Processing and fulfilment" icon={Package} /></Link>
      <Link className="dashboard-metric-link" to="/internal/warranty" aria-label="View open warranty cases"><MetricCard label="Open warranty" value={tickets.filter((item) => item.status !== "Closed").length} detail={`${tickets.filter((item) => item.status !== "Closed" && item.eligibility === "Pending").length} awaiting eligibility review`} icon={ShieldAlert} /></Link>
    </div>
    <div className="dashboard-grid"><Card title="Needs your attention" className="attention-card"><div className="attention-list">{attentionItems.map((item) => {
      const Icon = item.state === "overdue" ? AlertTriangle : item.state === "upcoming" ? Clock3 : item.icon || ClipboardCheck;
      return <Link key={item.id} to={item.to} className={`attention-item attention-item--${item.state}`}><span className={`attention-icon ${item.state !== "normal" ? "attention-icon--warning" : ""}`}><Icon size={19} /></span><div><strong>{item.title}</strong><p>{item.detail}</p></div><span>{item.meta}</span></Link>;
    })}</div></Card>
      <Card title="Recent activity" className="recent-activity-card"><ol className="timeline recent-activity-list">{orderedActivity.map((item, index) => <li key={item.id} style={{ "--activity-depth": orderedActivity.length > 1 ? index / (orderedActivity.length - 1) : 0 }}><span /><div><strong>{item.title}</strong><small><time dateTime={item.timestamp}>{item.detail}</time></small></div></li>)}</ol></Card></div>
    <Card title="Active requests and orders" action={<DetailLink to="/internal/orders">View all records</DetailLink>}><DataTable rows={orders.filter((item) => item.status !== "Delivered")} columns={[{ key: "code", label: "Record ID", render: (order) => <Link className="primary-link" to={`/internal/orders/${order.id}`}>{order.code}</Link> }, { key: "dealer", label: "Dealer", render: (order) => dealerName(order.dealerId, dealers) }, { key: "type", label: "Type", render: (order) => order.recordType }, { key: "status", label: "Status", render: (order) => <StatusBadge>{order.status}</StatusBadge> }, { key: "stage", label: "Commercial stage", render: (order) => order.commercial.stage }]} /></Card>
  </div>;
}

export function DealersPage() {
  const { orders, tickets, dealers, user, addDealer } = useApp();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ code: `DLR-${Date.now().toString().slice(-6)}`, name: "", contact: "", email: "", phone: "", city: "", status: "Active" });
  const rows = dealers.filter((dealer) => `${dealer.name} ${dealer.code} ${dealer.contact}`.toLowerCase().includes(search.toLowerCase()));
  async function saveDealer(event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await addDealer(form);
      setOpen(false);
      setForm({ code: `DLR-${Date.now().toString().slice(-6)}`, name: "", contact: "", email: "", phone: "", city: "", status: "Active" });
    } catch (exception) {
      setError(exception.message);
    } finally {
      setSaving(false);
    }
  }
  return <div className="page"><PageHeader title="Dealers" actions={user?.role === "admin" && <Button onClick={() => { setError(""); setOpen(true); }}>Add dealer</Button>} /><div className="filter-bar"><SearchInput value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search business, code, or contact" /><Select id="dealer-status" label="Status"><option>All statuses</option><option>Active</option><option>Review</option></Select></div><DataTable rows={rows} columns={[{ key: "name", label: "Dealer", render: (dealer) => <div><Link className="primary-link" to={`/internal/dealers/${dealer.id}`}>{dealer.name}</Link><small>{dealer.code} · {dealer.city}</small></div> }, { key: "contact", label: "Primary contact" }, { key: "assignee", label: "Assigned employee" }, { key: "orders", label: "Open orders", render: (dealer) => orders.filter((order) => order.dealerId === dealer.id && order.status !== "Delivered").length }, { key: "tickets", label: "Open tickets", render: (dealer) => tickets.filter((ticket) => ticket.dealerId === dealer.id && ticket.status !== "Closed").length }, { key: "status", label: "Status", render: (dealer) => <StatusBadge>{dealer.status}</StatusBadge> }, { key: "actions", label: "", render: (dealer) => <DetailLink to={`/internal/dealers/${dealer.id}`} /> }]} />{open && <Modal title="Add dealer record" description="Create the dealer company record first. You can link a sign-in account to it afterward in User Management." onClose={() => { if (!saving) { setOpen(false); setError(""); } }} footer={<><Button variant="ghost" disabled={saving} onClick={() => { setOpen(false); setError(""); }}>Cancel</Button><Button type="submit" form="add-dealer-form" disabled={saving}>{saving ? "Saving dealer…" : "Save dealer"}</Button></>}><form id="add-dealer-form" onSubmit={saveDealer}><Input id="dealer-code" label="Dealer code" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} required /><Input id="dealer-name" label="Business name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /><Input id="dealer-contact" label="Primary contact" value={form.contact} onChange={(event) => setForm({ ...form, contact: event.target.value })} /><Input id="dealer-email" label="Contact email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /><Input id="dealer-phone" label="Phone" type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /><Input id="dealer-city" label="City" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /><Select id="dealer-new-status" label="Status" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option>Active</option><option>Review</option></Select>{error && <div className="form-alert" role="alert">{error}</div>}</form></Modal>}</div>;
}

export function DealerProfile() {
  const { dealerId } = useParams();
  const { orders, tickets, followups, meetings, dealers } = useApp();
  const [tab, setTab] = useState("Orders");
  const dealer = dealers.find((item) => item.id === dealerId);
  if (!dealer) return <div className="page"><EmptyState title="Dealer unavailable" /></div>;
  const tabs = ["Orders", "Meetings", "Follow-ups", "Warranty", "Internal discussion"];
  const dealerOrders = orders.filter((item) => item.dealerId === dealer.id);
  return <div className="page"><nav className="back-link"><Link to="/internal/dealers">← Back to dealers</Link></nav><PageHeader eyebrow={dealer.code} title={dealer.name} description={`${dealer.city} · Assigned to ${dealer.assignee}`} actions={<><Link className="button button--secondary" to="/internal/meetings">Record meeting</Link><Link className="button button--primary" to={`/internal/orders/new?dealer=${dealer.id}`}>Create request</Link></>} /><div className="dealer-identity"><span className="avatar avatar--large">{dealer.name.split(" ").map((item) => item[0]).join("").slice(0, 2)}</span><dl><div><dt>Primary contact</dt><dd>{dealer.contact}</dd></div><div><dt>Email</dt><dd>{dealer.email}</dd></div><div><dt>Phone</dt><dd>{dealer.phone}</dd></div><div><dt>Status</dt><dd><StatusBadge>{dealer.status}</StatusBadge></dd></div></dl></div><Tabs items={tabs} active={tab} onChange={setTab} />
    {tab === "Orders" && <DataTable rows={dealerOrders} columns={[{ key: "code", label: "Record ID", render: (order) => <Link className="primary-link" to={`/internal/orders/${order.id}`}>{order.code}</Link> }, { key: "type", label: "Type", render: (order) => order.recordType }, { key: "date", label: "Date", render: (order) => date(order.date) }, { key: "status", label: "Status", render: (order) => <StatusBadge>{order.status}</StatusBadge> }, { key: "stage", label: "Commercial stage", render: (order) => order.commercial.stage }]} />}
    {tab === "Meetings" && <SimpleCards items={meetings.filter((item) => item.dealerId === dealer.id)} render={(item) => <><small>{date(item.date)} · {item.channel}</small><strong>{item.summary}</strong><p>{item.attendees}</p></>} />}
    {tab === "Follow-ups" && <SimpleCards items={followups.filter((item) => item.dealerId === dealer.id)} render={(item) => <><StatusBadge>{item.status}</StatusBadge><strong>{item.title}</strong><p>Owner: {item.owner} · Due {date(item.dueDate)}</p></>} />}
    {tab === "Warranty" && <SimpleCards items={tickets.filter((item) => item.dealerId === dealer.id)} render={(item) => <><small>{item.code}</small><strong>{item.description}</strong><StatusBadge>{item.eligibility}</StatusBadge></>} />}
    {tab === "Internal discussion" && <div className="info-callout"><ShieldAlert size={20} /><p>This information is internal-only and never included in dealer responses. <Link to={`/internal/teams?dealer=${dealer.id}`}>Open dealer discussion</Link></p></div>}
  </div>;
}

function SimpleCards({ items, render }) {
  return items.length ? <div className="simple-cards">{items.map((item) => <article key={item.id}>{render(item)}</article>)}</div> : <EmptyState />;
}

export function InternalCatalogue() {
  const { user, notify, products, demoMode } = useApp();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const rows = products.filter((item) => `${item.name} ${item.reference} ${item.brand}`.toLowerCase().includes(search.toLowerCase()));
  return <div className="page"><PageHeader title="Product Catalogue" actions={demoMode && user.role === "admin" && <Button onClick={() => setEditing({ name: "", reference: "", brand: "", category: "", series: "", configurable: false })}>Create product</Button>} /><div className="filter-bar"><SearchInput value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search product, reference, or brand" /></div><DataTable rows={rows} columns={[{ key: "name", label: "Product family", render: (item) => <div><strong>{item.name}</strong><small>{item.reference}</small></div> }, { key: "brand", label: "Brand / manufacturer" }, { key: "category", label: "Category" }, { key: "series", label: "Series" }, { key: "configuration", label: "Configuration", render: (item) => <StatusBadge tone={item.configurable ? "warning" : "info"}>{item.configurable ? "Application specific" : "Documented family"}</StatusBadge> }, { key: "active", label: "State", render: (item) => <StatusBadge tone={item.active ? "success" : "muted"}>{item.active ? "Available" : "Out of Stock"}</StatusBadge> }, { key: "action", label: "", render: (item) => demoMode && user.role === "admin" ? <Button compact variant="ghost" onClick={() => setEditing(item)}>Edit</Button> : "Read only" }]} />{editing && demoMode && <Modal title={editing.id ? "Edit product family" : "Create product family"} description="Only verified portfolio data should be published. Existing request snapshots remain unchanged." onClose={() => setEditing(null)} footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={() => { setEditing(null); notify("Product changes saved in this demo session."); }}>Save product</Button></>}><div className="form-grid"><Input id="product-reference" label="Reference" defaultValue={editing.reference} /><Input id="product-name" label="Name" defaultValue={editing.name} /><Input id="product-brand" label="Brand / manufacturer" defaultValue={editing.brand} /><Input id="product-category" label="Category" defaultValue={editing.category} /><Input id="product-series" label="Series" defaultValue={editing.series} /><Select id="product-configuration" label="Configuration" defaultValue={editing.configurable ? "Application specific" : "Documented family"}><option>Documented family</option><option>Application specific</option></Select></div></Modal>}</div>;
}

export function InternalOrders() {
  const { orders, dealers } = useApp();
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("All");
  const rows = orders.filter((order) => `${order.code} ${dealerName(order.dealerId, dealers)}`.toLowerCase().includes(search.toLowerCase()) && (source === "All" || order.recordType === source));
  return <div className="page"><PageHeader title="Requests & Orders" actions={<Link className="button button--primary" to="/internal/orders/new">Create dealer request</Link>} /><div className="filter-bar"><SearchInput value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search reference or dealer" /><Select id="source" label="Record type" value={source} onChange={(event) => setSource(event.target.value)}><option>All</option><option>Request</option><option>Confirmed order</option></Select></div><DataTable rows={rows} columns={[{ key: "code", label: "Record ID", render: (order) => <Link className="primary-link" to={`/internal/orders/${order.id}`}>{order.code}</Link> }, { key: "dealer", label: "Dealer", render: (order) => dealerName(order.dealerId, dealers) }, { key: "date", label: "Date", render: (order) => <DateDisplay value={order.date} /> }, { key: "type", label: "Type", render: (order) => <StatusBadge tone="info">{order.recordType}</StatusBadge> }, { key: "status", label: "Status", render: (order) => <StatusBadge>{order.status}</StatusBadge> }, { key: "stage", label: "Commercial stage", render: (order) => order.commercial.stage }, { key: "shipments", label: "Shipments", render: (order) => order.shipments.length }]} /></div>;
}

export function OfflineOrder() {
  const { submitRequest, products, dealers } = useApp();
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const [dealerId, setDealerId] = useState(params.get("dealer") || "");
  const [lines, setLines] = useState([{ productId: "", quantity: 1, applicationNote: "" }]);
  const [overallNote, setOverallNote] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  async function submit() {
    if (!dealerId || !lines.length || lines.some((line) => !line.productId || Number(line.quantity) < 1)) return setError("Select a dealer and enter valid positive quantities.");
    setError("");
    setSubmitting(true);
    try {
      const request = await submitRequest(lines, dealerId, "Employee entered", overallNote);
      navigate(`/internal/orders/${request.id}`);
    } catch (exception) {
      setError(exception.message);
    } finally {
      setSubmitting(false);
    }
  }
  return <div className="page narrow-page"><nav className="back-link"><Link to="/internal/orders">← Back to requests & orders</Link></nav><PageHeader eyebrow="Employee-entered requirement" title="Create dealer request" description="The authenticated user is recorded as creator. A request does not become an order until authorized commercial approval." /><Card title="1. Select dealer"><Select id="offline-dealer" label="Dealer *" value={dealerId} onChange={(event) => setDealerId(event.target.value)}><option value="">Choose a permitted dealer</option>{dealers.map((dealer) => <option value={dealer.id} key={dealer.id}>{dealer.name} · {dealer.code}</option>)}</Select></Card><Card title="2. Add product requirements"><div className="order-lines">{lines.map((line, index) => <div key={`${line.productId}-${index}`}><Select id={`line-product-${index}`} label={`Product ${index + 1}`} value={line.productId} onChange={(event) => setLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, productId: event.target.value } : item))}><option value="">Choose an active product</option>{products.filter((item) => item.active).map((product) => <option value={product.id} key={product.id}>{product.name} · {product.reference}</option>)}</Select><Input id={`line-qty-${index}`} label="Quantity" type="number" min="1" value={line.quantity} onChange={(event) => setLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, quantity: event.target.value } : item))} /><Button variant="ghost" onClick={() => setLines(lines.filter((_, itemIndex) => itemIndex !== index))}>Remove</Button><Textarea id={`line-note-${index}`} label="Application requirements" rows="2" value={line.applicationNote} onChange={(event) => setLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, applicationNote: event.target.value } : item))} /></div>)}</div><Button variant="secondary" onClick={() => setLines([...lines, { productId: "", quantity: 1, applicationNote: "" }])}>Add another product</Button></Card><Card title="3. Review and submit"><div className="review-total"><span>Record source</span><strong>Employee entered</strong><span>Initial record type</span><strong>Request</strong></div><Textarea id="request-note" label="Internal requirement note" rows="4" value={overallNote} onChange={(event) => setOverallNote(event.target.value)} />{error && <div className="form-alert" role="alert">{error}</div>}<Button onClick={submit} disabled={submitting}>{submitting ? "Creating request…" : "Create request"}</Button></Card></div>;
}

export function InternalOrderDetail() {
  const { orderId } = useParams();
  const { orders, dealers, approveCommercialTerms, convertRequestToOrder, addShipment, advanceShipment } = useApp();
  const navigate = useNavigate();
  const [modal, setModal] = useState("");
  const [commercialNote, setCommercialNote] = useState("");
  const [shipment, setShipment] = useState({ code: "", status: "Preparing", estimatedDispatch: "", estimatedDelivery: "" });
  const [shipmentLines, setShipmentLines] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [advancingShipmentId, setAdvancingShipmentId] = useState("");
  const [error, setError] = useState("");
  const order = orders.find((item) => item.id === orderId);
  if (!order) return <div className="page"><EmptyState title="Order unavailable" /></div>;
  const canConvert = order.recordType === "Request" && order.commercial.approval === "Approved";
  function openShipment() {
    const shipped = new Map();
    order.shipments.forEach((record) => (record.lines || []).forEach((line) => {
      if (line.orderItemId) shipped.set(line.orderItemId, (shipped.get(line.orderItemId) || 0) + line.quantity);
    }));
    setShipmentLines(order.items.map((item) => {
      const remaining = Math.max(item.quantity - (shipped.get(item.id) || 0), 0);
      return { orderItemId: item.id, name: item.name, reference: item.reference, remaining, quantity: String(remaining) };
    }));
    setShipment({ code: "", status: "Preparing", estimatedDispatch: "", estimatedDelivery: "" });
    setError("");
    setModal("shipment");
  }
  async function approveTerms() {
    try {
      await approveCommercialTerms(order.id, commercialNote);
      setCommercialNote("");
      setError("");
    } catch (exception) {
      setError(exception.message);
    }
  }
  async function convertToOrder() {
    try {
      const confirmedOrder = await convertRequestToOrder(order.id);
      navigate(`/internal/orders/${confirmedOrder.id}`);
    } catch (exception) {
      setError(exception.message);
    }
  }
  async function saveShipment() {
    setSubmitting(true);
    try {
      await addShipment(order.id, {
        ...shipment,
        items: shipmentLines.filter((line) => Number(line.quantity) > 0).map((line) => ({
          orderItemId: line.orderItemId,
          quantity: Number(line.quantity),
        })),
      });
      setModal("");
      setShipment({ code: "", status: "Preparing", estimatedDispatch: "", estimatedDelivery: "" });
      setShipmentLines([]);
      setError("");
    } catch (exception) {
      setError(exception.message);
    } finally {
      setSubmitting(false);
    }
  }
  async function advanceMilestone(shipmentId) {
    setAdvancingShipmentId(shipmentId);
    try {
      await advanceShipment(order.id, shipmentId);
      setError("");
    } catch (exception) {
      setError(exception.message);
    } finally {
      setAdvancingShipmentId("");
    }
  }
  return <div className="page"><nav className="back-link"><Link to="/internal/orders">← Back to requests & orders</Link></nav><PageHeader eyebrow={`${order.recordType} · ${dealerName(order.dealerId, dealers)}`} title={order.code} description={`Created ${date(order.date)} · ${order.source}`} actions={<>{order.recordType === "Confirmed order" && <Button onClick={openShipment}>Add shipment</Button>}</>} /><div className="summary-strip"><div><span>Record type</span><strong>{order.recordType}</strong></div><div><span>Status</span><strong>{order.status}</strong></div><div><span>Commercial stage</span><strong>{order.commercial.stage}</strong></div><div><span>Approval</span><strong>{order.commercial.approval}</strong></div></div><Card title="Products"><DataTable rows={order.items} columns={[{ key: "name", label: "Product", render: (item) => <div><strong>{item.name}</strong><small>{item.reference}</small></div> }, { key: "series", label: "Series / Category" }, { key: "quantity", label: "Quantity" }, { key: "application", label: "Application notes", render: (item) => item.applicationNote || "Not provided" }]} /></Card>
    {order.originatingRequestId && <div className="info-callout"><FileCheck2 size={20} /><p>Originating enquiry: <Link to={`/internal/orders/${order.originatingRequestId}`}>{order.originatingRequestCode}</Link>.</p></div>}
    {order.convertedOrderId && <div className="info-callout"><FileCheck2 size={20} /><p>Converted order: <Link to={`/internal/orders/${order.convertedOrderId}`}>open confirmed order</Link>.</p></div>}
    <Card title="Internal Discussion" description="Internal-only. This data must never be returned through dealer-facing responses."><div className="commercial-grid"><div><dl className="detail-list"><div><dt>Commercial stage</dt><dd>{order.commercial.stage}</dd></div><div><dt>Approval state</dt><dd>{order.commercial.approval}</dd></div><div><dt>Responsible user</dt><dd>{order.commercial.updatedBy}</dd></div><div><dt>Last updated</dt><dd>{order.commercial.updatedAt}</dd></div></dl></div><div><Textarea id="commercial-note" label="Private commercial discussion / approval reason" rows="4" value={commercialNote} onChange={(event) => setCommercialNote(event.target.value)} />{error && !modal && <div className="form-alert" role="alert">{error}</div>}<div className="commercial-actions">{order.recordType === "Request" && order.commercial.approval !== "Approved" && <Button onClick={approveTerms}>Approve commercial terms</Button>}{canConvert && <Button onClick={convertToOrder}>Convert to confirmed order</Button>}</div></div></div><ol className="timeline commercial-history">{order.commercial.notes.map((note, index) => <li key={`${note}-${index}`}><span /><div><strong>{note}</strong><small>Internal-only history</small></div></li>)}</ol></Card>
    <div className="two-column"><Card title="Shipment records">{order.shipments.length ? order.shipments.map((shipment) => <div className="mini-record" key={shipment.id}><div><strong>{shipment.code}</strong><small>{shipment.items}</small></div><div className="shipment-actions"><StatusBadge>{shipment.status}</StatusBadge>{shipment.status !== "Delivered" && <Button compact variant="secondary" disabled={advancingShipmentId === shipment.id} onClick={() => advanceMilestone(shipment.id)}>{advancingShipmentId === shipment.id ? "Updating…" : "Advance milestone"}</Button>}</div></div>) : <EmptyState title="No shipments" description={order.recordType === "Request" ? "Available after approved conversion." : "No shipment record created."} />}</Card><Card title="Payment status"><div className="payment-safe"><ShieldAlert size={20} /><div><strong>{order.paymentStatus}</strong><p>Monetary records require a restricted backend policy and are not included in this shared frontend demo model.</p></div></div></Card></div>
    {modal && <Modal title="Add shipment" description="Create a shipment against the remaining quantities on this confirmed order." onClose={() => { if (!submitting) { setModal(""); setError(""); } }} footer={<><Button variant="ghost" disabled={submitting} onClick={() => { setModal(""); setError(""); }}>Cancel</Button><Button disabled={submitting} onClick={saveShipment}>{submitting ? "Saving shipment…" : "Save shipment"}</Button></>}><div className="form-grid"><Input id="shipment-code" label="Shipment number *" value={shipment.code} onChange={(event) => setShipment({ ...shipment, code: event.target.value })} /><Select id="shipment-status" label="Status" value={shipment.status} onChange={(event) => setShipment({ ...shipment, status: event.target.value })}><option>Preparing</option><option>Dispatched</option><option>In transit</option></Select><Input id="estimated-dispatch" label="Estimated dispatch *" type="date" value={shipment.estimatedDispatch} onChange={(event) => setShipment({ ...shipment, estimatedDispatch: event.target.value })} /><Input id="estimated-delivery" label="Estimated delivery *" type="date" value={shipment.estimatedDelivery} onChange={(event) => setShipment({ ...shipment, estimatedDelivery: event.target.value })} /></div><h3>Product quantities</h3><div className="shipment-allocation">{shipmentLines.map((line, index) => <div className="shipment-allocation__row" key={line.orderItemId}><div><strong>{line.name}</strong><small>{line.reference} · {line.remaining} remaining</small></div><Input id={`shipment-quantity-${index}`} label="Units in this shipment" type="number" min="0" max={line.remaining} value={line.quantity} disabled={line.remaining === 0} onChange={(event) => setShipmentLines((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, quantity: event.target.value } : item))} /></div>)}</div>{error && <div className="form-alert" role="alert">{error}</div>}</Modal>}
  </div>;
}

export function MeetingsPage() {
  const { meetings, createMeeting, dealers } = useApp();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({ dealerId: "", date: "", channel: "Meeting", attendees: "", summary: "", next: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function saveMeeting() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await createMeeting(values);
      setOpen(false);
      setValues({ dealerId: "", date: "", channel: "Meeting", attendees: "", summary: "", next: "" });
    } catch (exception) {
      setError(exception.message);
    } finally {
      setSaving(false);
    }
  }
  return <div className="page"><PageHeader title="Meetings" actions={<Button onClick={() => { setError(""); setOpen(true); }}>Record meeting</Button>} /><DataTable rows={meetings} columns={[{ key: "date", label: "Date", render: (item) => date(item.date) }, { key: "dealer", label: "Dealer", render: (item) => dealerName(item.dealerId, dealers) }, { key: "summary", label: "Summary" }, { key: "attendees", label: "Attendees" }, { key: "next", label: "Next step" }]} />{open && <Modal title="Record meeting" description="Create durable relationship context and follow-up actions." onClose={() => { if (!saving) { setOpen(false); setError(""); } }} footer={<><Button variant="ghost" disabled={saving} onClick={() => { setOpen(false); setError(""); }}>Cancel</Button><Button disabled={saving} onClick={saveMeeting}>{saving ? "Saving meeting…" : "Save meeting"}</Button></>}><div className="form-grid"><Select id="meeting-dealer" label="Dealer *" value={values.dealerId} onChange={(event) => setValues({ ...values, dealerId: event.target.value })}><option value="" disabled>Select a dealer</option>{dealers.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</Select><Input id="meeting-date" label="Date and time *" type="datetime-local" value={values.date} onChange={(event) => setValues({ ...values, date: event.target.value })} /><Input id="attendees" label="Attendees *" value={values.attendees} onChange={(event) => setValues({ ...values, attendees: event.target.value })} /></div><Textarea id="summary" label="Summary *" rows="4" value={values.summary} onChange={(event) => setValues({ ...values, summary: event.target.value })} /><Textarea id="commitments" label="Commitments and next steps" rows="3" value={values.next} onChange={(event) => setValues({ ...values, next: event.target.value })} />{error && <div className="form-alert" role="alert">{error}</div>}</Modal>}</div>;
}

export function FollowupsPage() {
  const { followups, updateFollowupStatus, createFollowup, eligibleEmployees, eligibleEmployeesLoading, dealers, user } = useApp();
  const [filter, setFilter] = useState("All");
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [form, setForm] = useState({ title: "", dealerId: "", ownerId: "", dueDate: "" });
  const rows = followups.filter((item) => filter === "All" || item.status === filter);
  const employeeOptions = user?.role === "employee"
    ? [{ id: user.id, full_name: user.name, role: user.role, is_active: true }]
    : eligibleEmployees;

  async function markComplete(id) {
    if (savingId) return;
    setSavingId(id);
    setError("");
    try {
      await updateFollowupStatus(id, "Completed");
    } catch (exception) {
      setError(exception.message);
    } finally {
      setSavingId("");
    }
  }
  async function saveFollowup(event) {
    event.preventDefault();
    if (creating) return;
    setCreateError("");
    const ownerId = user?.role === "employee" ? user.id : form.ownerId;
    const owner = employeeOptions.find((employee) => employee.id === ownerId);
    if (!form.title.trim() || !form.dealerId || !ownerId || !form.dueDate) {
      setCreateError("Title, dealer, assigned employee, and due date are required.");
      return;
    }
    if (!owner || owner.role !== "employee" || owner.is_active !== true) {
      setCreateError("Choose an active employee to assign this follow-up.");
      return;
    }

    setCreating(true);
    try {
      await createFollowup({
        title: form.title,
        dealerId: form.dealerId,
        ownerId,
        ownerName: owner.full_name,
        dueDate: form.dueDate,
      });
      setCreateOpen(false);
      setForm({ title: "", dealerId: "", ownerId: "", dueDate: "" });
    } catch (exception) {
      setCreateError(exception.message);
    } finally {
      setCreating(false);
    }
  }

  return <div className="page">
    <PageHeader title="Follow-ups" actions={["employee", "admin"].includes(user?.role) && <Button onClick={() => { setCreateError(""); setCreateOpen(true); }}>Create Follow-up</Button>} />
    <div className="filter-bar"><Select id="followup-status" label="Status" value={filter} onChange={(event) => setFilter(event.target.value)}><option>All</option><option>Open</option><option>In Progress</option><option>Completed</option><option>Cancelled</option></Select></div>
    {error && <div className="form-alert" role="alert">{error}</div>}
    <div className="board">{["Open", "In Progress", "Completed"].map((status) => <section key={status}><header><h2>{status}</h2><span>{rows.filter((item) => item.status === status).length}</span></header>{rows.filter((item) => item.status === status).map((item) => <article key={item.id}><StatusBadge tone={item.dueDate < "2025-05-20" && item.status !== "Completed" ? "error" : "info"}>{item.dueDate < "2025-05-20" && item.status !== "Completed" ? "Overdue" : date(item.dueDate)}</StatusBadge><h3>{item.title}</h3><p>{dealerName(item.dealerId, dealers)}</p><small>{item.owner}</small>{item.status !== "Completed" && <Button compact variant="secondary" disabled={Boolean(savingId)} onClick={() => markComplete(item.id)}>{savingId === item.id ? "Updating…" : "Mark complete"}</Button>}</article>)}</section>)}</div>
    {createOpen && <Modal title="Create Follow-up" description="Assign a dealer follow-up with a due date." onClose={() => { if (!creating) { setCreateOpen(false); setCreateError(""); } }} footer={<><Button variant="ghost" disabled={creating} onClick={() => { setCreateOpen(false); setCreateError(""); }}>Cancel</Button><Button type="submit" form="create-followup-form" disabled={creating}>{creating ? "Saving follow-up…" : "Create Follow-up"}</Button></>}>
      <form id="create-followup-form" onSubmit={saveFollowup}>
        <Input id="followup-title" label="Title *" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required />
        <Select id="followup-dealer" label="Dealer *" value={form.dealerId} onChange={(event) => setForm({ ...form, dealerId: event.target.value })} required>
          <option value="" disabled>Select a dealer</option>
          {dealers.map((dealer) => <option value={dealer.id} key={dealer.id}>{dealer.name}</option>)}
        </Select>
        <Select id="followup-owner" label="Assigned employee *" value={user?.role === "employee" ? user.id : form.ownerId} onChange={(event) => setForm({ ...form, ownerId: event.target.value })} disabled={user?.role === "employee" || eligibleEmployeesLoading} required>
          <option value="" disabled>{eligibleEmployeesLoading ? "Loading employees…" : "Select an employee"}</option>
          {employeeOptions.map((employee) => <option value={employee.id} key={employee.id}>{employee.full_name}</option>)}
        </Select>
        <Input id="followup-due-date" label="Due date *" type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} required />
        {createError && <div className="form-alert" role="alert">{createError}</div>}
      </form>
    </Modal>}
  </div>;
}

export function WarrantyQueue() {
  const { tickets, dealers } = useApp();
  return <div className="page"><PageHeader title="Warranty Cases" /><DataTable rows={tickets} columns={[{ key: "code", label: "Case ID", render: (item) => <Link className="primary-link" to={`/internal/warranty/${item.id}`}>{item.code}</Link> }, { key: "dealer", label: "Dealer", render: (item) => dealerName(item.dealerId, dealers) }, { key: "date", label: "Created", render: (item) => date(item.date) }, { key: "status", label: "Service status", render: (item) => <StatusBadge>{item.status}</StatusBadge> }, { key: "eligibility", label: "Eligibility", render: (item) => <StatusBadge>{item.eligibility}</StatusBadge> }, { key: "action", label: "", render: (item) => <DetailLink to={`/internal/warranty/${item.id}`} /> }]} /></div>;
}

export function WarrantyReview() {
  const { ticketId } = useParams();
  const { orders, tickets, decideWarranty, user, products, dealers } = useApp();
  const [decision, setDecision] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [confirmDecision, setConfirmDecision] = useState(false);
  const [saving, setSaving] = useState(false);
  const ticket = tickets.find((item) => item.id === ticketId);
  if (!ticket) return <div className="page"><EmptyState title="Ticket unavailable" /></div>;
  function reviewDecision() { setError(""); if (!decision || reason.trim().length < 12) return setError("Select a decision and provide a meaningful reason of at least 12 characters."); setConfirmDecision(true); }
  async function save() {
    setSaving(true);
    setError("");
    try {
      await decideWarranty(ticket.id, decision, reason);
      setConfirmDecision(false);
      setDecision("");
      setReason("");
    } catch (exception) {
      setError(exception.message);
    } finally {
      setSaving(false);
    }
  }
  const relatedOrder = orders.find((item) => item.id === ticket.orderId);
  return <div className="page"><nav className="back-link"><Link to="/internal/warranty">← Back to Warranty Cases</Link></nav><PageHeader eyebrow={dealerName(ticket.dealerId, dealers)} title={ticket.code} description={`Submitted ${date(ticket.date)} · ${products.find((item) => item.id === ticket.productId)?.name}`} actions={<StatusBadge>{ticket.status}</StatusBadge>} /><div className="two-column"><Card title="Case context"><dl className="detail-list"><div><dt>Issue category</dt><dd>{ticket.category}</dd></div><div><dt>Description</dt><dd>{ticket.description}</dd></div><div><dt>Related order</dt><dd>{relatedOrder ? <Link to={`/internal/orders/${relatedOrder.id}`}>{relatedOrder.code}</Link> : "Not linked"}</dd></div></dl></Card><Card title="Current eligibility"><div className="decision"><StatusBadge>{ticket.eligibility}</StatusBadge><p>{ticket.reason}</p><small>{ticket.approver ? `Decided by ${ticket.approver}${ticket.decisionAt ? ` · ${ticket.decisionAt}` : ""}` : "No decision recorded"}</small></div></Card></div><Card title="Make eligibility decision" description="Your authenticated review and its dealer-visible explanation are recorded."><div className="decision-form"><Select id="decision" label="Decision *" value={decision} onChange={(event) => setDecision(event.target.value)}><option value="">Select decision</option><option>Eligible</option><option>Not eligible</option><option>More information required</option></Select><Textarea id="decision-reason" label="Decision reason *" rows="4" value={reason} onChange={(event) => setReason(event.target.value)} />{error && !confirmDecision && <div className="form-alert" role="alert">{error}</div>}<Button disabled={saving} onClick={reviewDecision}>Review decision</Button></div></Card><Card title="Decision and update history"><ol className="timeline">{(ticket.decisionHistory || []).toReversed().map((item) => <li key={item.id}><span /><div><strong>{item.decision}: {item.reason}</strong><small>{item.approver} · {item.decidedAt}</small></div></li>)}{ticket.internalUpdates.map((item) => <li key={item}><span /><div><strong>{item}</strong><small>Internal-only update</small></div></li>)}</ol></Card>{confirmDecision && <Modal title={`Confirm: ${decision}`} description="This consequential action records your identity and updates the client-visible eligibility state." onClose={() => { if (!saving) setConfirmDecision(false); }} footer={<><Button variant="ghost" disabled={saving} onClick={() => setConfirmDecision(false)}>Go back</Button><Button disabled={saving} variant={decision === "Not eligible" ? "destructive" : "primary"} onClick={save}>{saving ? "Saving…" : "Confirm decision"}</Button></>}><dl className="detail-list"><div><dt>Ticket</dt><dd>{ticket.code}</dd></div><div><dt>Decision</dt><dd>{decision}</dd></div><div><dt>Reason</dt><dd>{reason}</dd></div><div><dt>Approver</dt><dd>{user.name}</dd></div></dl>{error && <div className="form-alert" role="alert">{error}</div>}</Modal>}</div>;
}

function TeamsProjectPanel({ projects, selectedProjectId, onSelectProject, loading, error, isAdmin, canCreateProject, employees, employeesLoading, members, membersLoading, onCreateProject, onRenameProject, onDeleteProject, onAddMember, onRemoveMember }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);
  const [manageProjectId, setManageProjectId] = useState("");
  const [editingProject, setEditingProject] = useState(null);
  const [renameProjectName, setRenameProjectName] = useState("");
  const [renameError, setRenameError] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [deletingProject, setDeletingProject] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [memberSaving, setMemberSaving] = useState("");
  const [memberError, setMemberError] = useState("");
  const selectedProject = projects.find((project) => project.id === selectedProjectId);
  const availableEmployees = employees.filter((employee) => !selectedProject?.memberIds.includes(employee.id));

  async function createProject(event) {
    event.preventDefault();
    if (creating || !projectName.trim()) {
      setCreateError("A project name is required.");
      return;
    }
    setCreating(true);
    setCreateError("");
    try {
      const project = await onCreateProject(projectName.trim());
      setProjectName("");
      setCreateOpen(false);
      onSelectProject(project.id);
    } catch (saveError) {
      setCreateError(saveError.message);
    } finally {
      setCreating(false);
    }
  }

  async function renameProject(event) {
    event.preventDefault();
    if (!editingProject || renaming || !renameProjectName.trim()) {
      setRenameError("A project name is required.");
      return;
    }
    setRenaming(true);
    setRenameError("");
    try {
      await onRenameProject(editingProject.id, renameProjectName.trim());
      setEditingProject(null);
    } catch (saveError) {
      setRenameError(saveError.message);
    } finally {
      setRenaming(false);
    }
  }

  async function deleteProject() {
    if (!deletingProject || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await onDeleteProject(deletingProject.id);
      setDeletingProject(null);
    } catch (deleteFailure) {
      setDeleteError(deleteFailure.message);
    } finally {
      setDeleting(false);
    }
  }

  async function addMember(event) {
    event.preventDefault();
    if (!selectedEmployeeId || memberSaving) return;
    setMemberSaving(selectedEmployeeId);
    setMemberError("");
    try {
      await onAddMember(selectedEmployeeId);
      setSelectedEmployeeId("");
    } catch (saveError) {
      setMemberError(saveError.message);
    } finally {
      setMemberSaving("");
    }
  }

  async function removeMember(profileId) {
    setMemberSaving(profileId);
    setMemberError("");
    try {
      await onRemoveMember(profileId);
    } catch (saveError) {
      setMemberError(saveError.message);
    } finally {
      setMemberSaving("");
    }
  }

  return <section className="teams-panel teams-panel--projects" aria-label="Projects">
    <header className="teams-panel__header">
      <div><h2><FolderKanban size={18} />Projects</h2><small>{projects.length} accessible</small></div>
      {isAdmin && <Button compact disabled={!canCreateProject} onClick={() => { setCreateError(""); setCreateOpen(true); }}><Plus size={15} />New</Button>}
    </header>
    <div className="teams-panel__scroll">
      {loading && <p className="teams-panel__state">Loading projects…</p>}
      {!loading && projects.length === 0 && <EmptyState title={isAdmin ? "No projects yet" : "No assigned projects"} description={isAdmin ? "Create a project to start a workspace." : "An admin must add you to a project."} />}
      {projects.map((project) => <div key={project.id} className="teams-project-row">
        <button type="button" className={`teams-project-item ${project.id === selectedProjectId ? "is-active" : ""}`} onClick={() => onSelectProject(project.id)}>
          <strong>{project.name}</strong><small>{project.memberIds.length} project {project.memberIds.length === 1 ? "member" : "members"}</small>
        </button>
        {isAdmin && <div className="teams-manage-menu">
          <Button compact variant="ghost" aria-label={`Manage ${project.name}`} aria-expanded={manageProjectId === project.id} onClick={() => setManageProjectId((current) => current === project.id ? "" : project.id)}><MoreHorizontal size={17} /></Button>
          {manageProjectId === project.id && <div className="teams-manage-menu__items" role="menu">
            <button type="button" role="menuitem" onClick={() => {
              setManageProjectId("");
              setRenameProjectName(project.name);
              setRenameError("");
              setEditingProject(project);
            }}><Pencil size={14} />Rename project</button>
            <button type="button" role="menuitem" className="is-danger" onClick={() => {
              setManageProjectId("");
              setDeleteError("");
              setDeletingProject(project);
            }}><Trash2 size={14} />Delete project</button>
          </div>}
        </div>}
      </div>)}
      {selectedProject && <section className="teams-panel__subsection">
        <h3>Project members <span>{members.length}</span></h3>
        {membersLoading && <small className="teams-panel__muted">Refreshing project membership…</small>}
        {!membersLoading && members.length === 0 && <small className="teams-panel__muted">No active employee members.</small>}
        <ul className="teams-member-list">
          {members.map((member) => <li key={member.id}>
            <span><strong>{member.name}</strong><small>{member.role === "admin" ? "Admin" : member.isActive ? "Employee" : "Inactive member"}</small></span>
            {isAdmin && <Button compact variant="ghost" disabled={Boolean(memberSaving)} aria-label={`Remove ${member.name} from project`} onClick={() => { void removeMember(member.id); }}><Trash2 size={15} /></Button>}
          </li>)}
        </ul>
        {isAdmin && <form className="teams-inline-form" onSubmit={addMember}>
          <label htmlFor="teams-project-employee">Add active employee</label>
          <select id="teams-project-employee" value={selectedEmployeeId} onChange={(event) => setSelectedEmployeeId(event.target.value)} disabled={employeesLoading || availableEmployees.length === 0}>
            <option value="">{employeesLoading ? "Loading employees…" : "Select employee"}</option>
            {availableEmployees.map((employee) => <option key={employee.id} value={employee.id}>{employee.full_name}</option>)}
          </select>
          <Button compact type="submit" disabled={!selectedEmployeeId || Boolean(memberSaving)}><UserPlus size={15} />Add</Button>
          {availableEmployees.length === 0 && !employeesLoading && <small className="teams-panel__muted">No active employees available to add.</small>}
          {memberError && <div className="form-alert" role="alert">{memberError}</div>}
        </form>}
      </section>}
    </div>
    {error && <div className="teams-panel__error" role="alert">{error}</div>}
    {createOpen && <Modal title="Create project" description="Projects are available only to their assigned members and admins." onClose={() => { if (!creating) setCreateOpen(false); }}>
      <form className="teams-modal-form" onSubmit={createProject}>
        <Input id="teams-project-name" label="Project name *" value={projectName} onChange={(event) => setProjectName(event.target.value)} required maxLength={120} />
        {createError && <div className="form-alert" role="alert">{createError}</div>}
        <div className="teams-modal-form__actions"><Button type="button" variant="ghost" disabled={creating} onClick={() => setCreateOpen(false)}>Cancel</Button><Button type="submit" disabled={creating}>{creating ? "Creating…" : "Create project"}</Button></div>
      </form>
    </Modal>}
    {editingProject && <Modal title="Rename project" description="Update the name shown to project members." onClose={() => { if (!renaming) setEditingProject(null); }}>
      <form className="teams-modal-form" onSubmit={renameProject}>
        <Input id="teams-rename-project" label="Project name *" value={renameProjectName} onChange={(event) => setRenameProjectName(event.target.value)} required maxLength={120} />
        {renameError && <div className="form-alert" role="alert">{renameError}</div>}
        <div className="teams-modal-form__actions"><Button type="button" variant="ghost" disabled={renaming} onClick={() => setEditingProject(null)}>Cancel</Button><Button type="submit" disabled={renaming}>{renaming ? "Saving…" : "Save name"}</Button></div>
      </form>
    </Modal>}
    {deletingProject && <Modal title="Delete project?" description={`This permanently deletes ${deletingProject.name} and its project memberships, conversations, conversation memberships, and messages.`} onClose={() => { if (!deleting) setDeletingProject(null); }} footer={<><Button variant="ghost" disabled={deleting} onClick={() => setDeletingProject(null)}>Cancel</Button><Button variant="destructive" disabled={deleting} onClick={() => { void deleteProject(); }}>{deleting ? "Deleting…" : "Delete project"}</Button></>}>
      <p>This action cannot be undone.</p>
      {deleteError && <div className="form-alert" role="alert">{deleteError}</div>}
    </Modal>}
  </section>;
}

function TeamsConversationPanel({ project, conversations, selectedConversationId, onSelectConversation, loading, error, user, eligibleMembers, eligibleMembersLoading, eligibleMembersError, onCreateConversation, onAddMember, onRemoveMember }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [purpose, setPurpose] = useState("");
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [memberSaving, setMemberSaving] = useState("");
  const [memberError, setMemberError] = useState("");
  const selected = conversations.find((conversation) => conversation.id === selectedConversationId);
  const isAdmin = user?.role === "admin";
  const canManageMembers = Boolean(selected && (isAdmin || selected.createdBy === user?.id));
  const availableMembers = eligibleMembers.filter((member) => !selected?.memberIds.includes(member.id));

  async function createConversation(event) {
    event.preventDefault();
    if (creating || !title.trim() || !purpose.trim()) {
      setCreateError("A conversation title and purpose are required.");
      return;
    }
    setCreating(true);
    setCreateError("");
    try {
      const conversation = await onCreateConversation(title.trim(), purpose.trim());
      setTitle("");
      setPurpose("");
      setCreateOpen(false);
      await onSelectConversation(conversation.id);
    } catch (saveError) {
      setCreateError(saveError.message);
    } finally {
      setCreating(false);
    }
  }

  async function addMember(event) {
    event.preventDefault();
    if (!selectedMemberId || memberSaving) return;
    setMemberSaving(selectedMemberId);
    setMemberError("");
    try {
      await onAddMember(selectedMemberId);
      setSelectedMemberId("");
    } catch (saveError) {
      setMemberError(saveError.message);
    } finally {
      setMemberSaving("");
    }
  }

  async function removeMember(profileId) {
    setMemberSaving(profileId);
    setMemberError("");
    try {
      await onRemoveMember(profileId);
    } catch (saveError) {
      setMemberError(saveError.message);
    } finally {
      setMemberSaving("");
    }
  }

  return <section className="teams-panel teams-panel--conversations" aria-label="Project conversations">
    <header className="teams-panel__header">
      <div><h2><MessageSquare size={18} />Conversations</h2><small>{project?.name || "Select a project"}</small></div>
      {project && <Button compact onClick={() => { setCreateError(""); setCreateOpen(true); }}><Plus size={15} />New</Button>}
    </header>
    <div className="teams-panel__scroll">
      {!project && <EmptyState title="Select a project" description="Choose a project to see its conversations." />}
      {project && loading && <p className="teams-panel__state">Loading conversations…</p>}
      {project && !loading && conversations.length === 0 && <EmptyState title="No conversations yet" description="Create a group conversation for this project." />}
      {conversations.map((conversation) => <button key={conversation.id} type="button" className={`teams-conversation-item ${conversation.id === selectedConversationId ? "is-active" : ""}`} onClick={() => onSelectConversation(conversation.id)}>
        <strong>{conversation.title}</strong><small>{conversation.purpose}</small><small>{conversation.memberIds.length} {conversation.memberIds.length === 1 ? "member" : "members"}</small>
      </button>)}
      {selected && <section className="teams-panel__subsection">
        <h3>Members <span>{selected.memberIds.length}</span></h3>
        <ul className="teams-member-list">
          {selected.memberIds.map((profileId) => {
            const member = eligibleMembers.find((candidate) => candidate.id === profileId);
            const memberName = member?.name || (profileId === user?.id ? user.name : "Former or unavailable member");
            return <li key={profileId}>
              <span><strong>{memberName}</strong><small>{member?.role === "admin" ? "Admin" : member ? "Employee" : "Unavailable"}</small></span>
              {canManageMembers && (isAdmin || profileId !== user?.id) && <Button compact variant="ghost" disabled={Boolean(memberSaving)} aria-label={`Remove ${memberName} from conversation`} onClick={() => { void removeMember(profileId); }}><Trash2 size={15} /></Button>}
            </li>;
          })}
        </ul>
        {canManageMembers && <form className="teams-inline-form" onSubmit={addMember}>
          <label htmlFor="teams-conversation-member">Add eligible member</label>
          <select id="teams-conversation-member" value={selectedMemberId} onChange={(event) => setSelectedMemberId(event.target.value)} disabled={eligibleMembersLoading || Boolean(eligibleMembersError) || availableMembers.length === 0}>
            <option value="">{eligibleMembersLoading ? "Loading eligible members…" : "Select member"}</option>
            {availableMembers.map((member) => <option key={member.id} value={member.id}>{member.name} · {member.role}</option>)}
          </select>
          <Button compact type="submit" disabled={!selectedMemberId || Boolean(memberSaving) || eligibleMembersLoading || Boolean(eligibleMembersError)}><UserPlus size={15} />Add</Button>
          {!eligibleMembersLoading && !eligibleMembersError && availableMembers.length === 0 && <small className="teams-panel__muted">All eligible members are already included.</small>}
          {memberError && <div className="form-alert" role="alert">{memberError}</div>}
        </form>}
        {!canManageMembers && <small className="teams-panel__muted">Only the conversation creator or an admin can manage members.</small>}
        {eligibleMembersError && <div className="form-alert" role="alert">{eligibleMembersError}</div>}
      </section>}
    </div>
    {error && <div className="teams-panel__error" role="alert">{error}</div>}
    {createOpen && <Modal title="Create conversation" description={`Create a group conversation in ${project?.name || "this project"}.`} onClose={() => { if (!creating) setCreateOpen(false); }}>
      <form className="teams-modal-form" onSubmit={createConversation}>
        <Input id="teams-conversation-title" label="Title *" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={120} />
        <Textarea id="teams-conversation-purpose" label="Purpose *" value={purpose} onChange={(event) => setPurpose(event.target.value)} required maxLength={500} rows="3" />
        {createError && <div className="form-alert" role="alert">{createError}</div>}
        <div className="teams-modal-form__actions"><Button type="button" variant="ghost" disabled={creating} onClick={() => setCreateOpen(false)}>Cancel</Button><Button type="submit" disabled={creating}>{creating ? "Creating…" : "Create conversation"}</Button></div>
      </form>
    </Modal>}
  </section>;
}

function TeamsMessagePanel({ conversation, messages, loading, error, canSend, isAdmin, onSend, onRenameConversation, onDeleteConversation }) {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [success, setSuccess] = useState("");
  const [manageOpen, setManageOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameTitle, setRenameTitle] = useState("");
  const [renamePurpose, setRenamePurpose] = useState("");
  const [renameError, setRenameError] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setMessage("");
    setSendError("");
    setSuccess("");
    setRenameTitle(conversation?.title || "");
    setRenamePurpose(conversation?.purpose || "");
    setManageOpen(false);
    setRenameOpen(false);
    setConfirmDelete(false);
  }, [conversation?.id, conversation?.title, conversation?.purpose]);

  async function send(event) {
    event?.preventDefault();
    if (sending || !message.trim() || !conversation || !canSend) return;
    setSending(true);
    setSendError("");
    setSuccess("");
    try {
      await onSend(message.trim());
      setMessage("");
      setSuccess("Message sent.");
    } catch (saveError) {
      setSendError(saveError.message);
    } finally {
      setSending(false);
    }
  }

  async function renameConversation(event) {
    event.preventDefault();
    if (!conversation || renaming || !renameTitle.trim() || !renamePurpose.trim()) {
      setRenameError("A conversation title and purpose are required.");
      return;
    }
    setRenaming(true);
    setRenameError("");
    try {
      await onRenameConversation(conversation.id, renameTitle.trim(), renamePurpose.trim());
      setRenameOpen(false);
    } catch (saveError) {
      setRenameError(saveError.message);
    } finally {
      setRenaming(false);
    }
  }

  async function deleteConversation() {
    if (!conversation || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await onDeleteConversation(conversation.id);
      setConfirmDelete(false);
    } catch (deleteFailure) {
      setDeleteError(deleteFailure.message);
    } finally {
      setDeleting(false);
    }
  }

  return <section className="teams-panel teams-panel--messages" aria-label="Messages">
    {conversation ? <>
      <header className="teams-chat-header">
        <div><small>{conversation.purpose}</small><h2>{conversation.title}</h2></div>
        <div className="teams-chat-header__actions">
          <StatusBadge tone="info">Project</StatusBadge>
          {isAdmin && <div className="teams-manage-menu">
            <Button compact variant="ghost" aria-label={`Manage ${conversation.title}`} aria-expanded={manageOpen} onClick={() => setManageOpen((current) => !current)}><MoreHorizontal size={17} /></Button>
            {manageOpen && <div className="teams-manage-menu__items" role="menu">
              <button type="button" role="menuitem" onClick={() => {
                setManageOpen(false);
                setRenameTitle(conversation.title);
                setRenamePurpose(conversation.purpose);
                setRenameError("");
                setRenameOpen(true);
              }}><Pencil size={14} />Rename conversation</button>
              <button type="button" role="menuitem" className="is-danger" onClick={() => {
                setManageOpen(false);
                setDeleteError("");
                setConfirmDelete(true);
              }}><Trash2 size={14} />Delete conversation</button>
            </div>}
          </div>}
        </div>
      </header>
      <div className="teams-chat-messages" aria-live="polite">
        {loading && <p className="teams-panel__state">Loading messages…</p>}
        {!loading && messages.length === 0 && <EmptyState title="No messages yet" description="Start the conversation with a text message." />}
        {messages.map((item) => <article key={item.id}>
          <span className="avatar">{(item.author || "User").split(" ").map((part) => part[0]).join("").slice(0, 2)}</span>
          <div><header><strong>{item.author || "User"}</strong><time>{item.time}</time></header><p>{item.text}</p></div>
        </article>)}
      </div>
      {error && <div className="teams-panel__error" role="alert">{error}</div>}
      {canSend ? <form className="teams-chat-composer" onSubmit={(event) => { void send(event); }}>
        <label htmlFor="teams-message">Message</label>
        <textarea id="teams-message" rows="3" value={message} disabled={sending} onChange={(event) => { setMessage(event.target.value); setSuccess(""); }} onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void send();
          }
        }} placeholder="Write a message…" />
        {sendError && <div className="form-alert" role="alert">{sendError}</div>}
        {success && <p className="teams-success" role="status">{success}</p>}
        <div><small>Enter to send · Shift+Enter for a new line</small><Button type="submit" disabled={sending || !message.trim()}>{sending ? "Sending…" : "Send message"}</Button></div>
      </form> : <div className="teams-panel__notice">You must be a conversation member to send messages.</div>}
      {renameOpen && <Modal title="Rename conversation" description="Update the title and purpose shown to project members." onClose={() => { if (!renaming) setRenameOpen(false); }}>
        <form className="teams-modal-form" onSubmit={renameConversation}>
          <Input id="teams-rename-conversation-title" label="Title *" value={renameTitle} onChange={(event) => setRenameTitle(event.target.value)} required maxLength={120} />
          <Textarea id="teams-rename-conversation-purpose" label="Purpose *" value={renamePurpose} onChange={(event) => setRenamePurpose(event.target.value)} required maxLength={500} rows="3" />
          {renameError && <div className="form-alert" role="alert">{renameError}</div>}
          <div className="teams-modal-form__actions"><Button type="button" variant="ghost" disabled={renaming} onClick={() => setRenameOpen(false)}>Cancel</Button><Button type="submit" disabled={renaming}>{renaming ? "Saving…" : "Save changes"}</Button></div>
        </form>
      </Modal>}
      {confirmDelete && <Modal title="Delete conversation?" description={`This permanently deletes “${conversation.title}”, all its messages, and all conversation membership records.`} onClose={() => { if (!deleting) setConfirmDelete(false); }} footer={<><Button variant="ghost" disabled={deleting} onClick={() => setConfirmDelete(false)}>Cancel</Button><Button variant="destructive" disabled={deleting} onClick={() => { void deleteConversation(); }}>{deleting ? "Deleting…" : "Delete conversation"}</Button></>}>
        <p>This action cannot be undone.</p>
        {deleteError && <div className="form-alert" role="alert">{deleteError}</div>}
      </Modal>}
    </> : <div className="teams-panel__empty"><EmptyState title="Select a conversation" description="Choose a project conversation to view its messages." /></div>}
  </section>;
}

export function TeamsPage() {
  const { discussionId: routeConversationId } = useParams();
  const {
    user, demoMode, teamsProjects, teamsLoading, teamsError, eligibleEmployees, eligibleEmployeesLoading,
    refreshTeamsProjects, loadTeamsProjectMembers, loadTeamsEligibleMembers, loadTeamsConversations, loadTeamsMessages,
    createTeamsProject, renameTeamsProject, deleteTeamsProject, addTeamsProjectMember, removeTeamsProjectMember,
    createTeamsConversation, renameTeamsConversation, deleteTeamsConversation,
    addTeamsConversationMember, removeTeamsConversationMember, sendTeamsMessage,
  } = useApp();
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [projectMembers, setProjectMembers] = useState([]);
  const [eligibleMembers, setEligibleMembers] = useState([]);
  const [eligibleMembersLoading, setEligibleMembersLoading] = useState(false);
  const [eligibleMembersError, setEligibleMembersError] = useState("");
  const [conversations, setConversations] = useState([]);
  const [selectedConversationId, setSelectedConversationId] = useState("");
  const [messages, setMessages] = useState([]);
  const [projectMembersLoading, setProjectMembersLoading] = useState(false);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [projectDataError, setProjectDataError] = useState("");
  const [conversationError, setConversationError] = useState("");
  const [messagesError, setMessagesError] = useState("");
  const projectMembersRequest = useRef(0);
  const eligibleMembersRequest = useRef(0);
  const selectedProject = selectedProjectId === null
    ? teamsProjects[0] || null
    : teamsProjects.find((project) => project.id === selectedProjectId) || null;
  const activeProjectId = selectedProject?.id || "";
  const selectedConversation = conversations.find((conversation) => conversation.id === selectedConversationId) || null;

  useEffect(() => {
    if (!activeProjectId) {
      projectMembersRequest.current += 1;
      eligibleMembersRequest.current += 1;
      setProjectMembers([]);
      setEligibleMembers([]);
      setEligibleMembersLoading(false);
      setEligibleMembersError("");
      setConversations([]);
      setSelectedConversationId("");
      setProjectMembersLoading(false);
      setConversationLoading(false);
      setProjectDataError("");
      setConversationError("");
      return undefined;
    }
    let alive = true;
    const projectRequestId = ++projectMembersRequest.current;
    const eligibleRequestId = ++eligibleMembersRequest.current;
    setProjectMembersLoading(true);
    setConversationLoading(true);
    setEligibleMembersLoading(true);
    setProjectDataError("");
    setConversationError("");
    setEligibleMembersError("");
    setConversations([]);
    setSelectedConversationId("");
    Promise.all([
      loadTeamsProjectMembers(activeProjectId),
      loadTeamsConversations(activeProjectId),
    ]).then(([membershipData, projectConversations]) => {
      if (!alive) return;
      if (projectMembersRequest.current === projectRequestId) {
        setProjectMembers(membershipData.members);
        setConversations(projectConversations);
        const routeConversation = projectConversations.find((conversation) => conversation.id === routeConversationId);
        setSelectedConversationId(routeConversation?.id || projectConversations[0]?.id || "");
      }
      if (eligibleMembersRequest.current === eligibleRequestId) {
        setEligibleMembers(membershipData.eligibleMembers);
        setEligibleMembersError("");
      }
    }).catch((error) => {
      if (!alive) return;
      if (projectMembersRequest.current === projectRequestId) {
        setProjectDataError(error.message);
        setConversationError(error.message);
      }
      if (eligibleMembersRequest.current === eligibleRequestId) setEligibleMembersError(error.message);
    }).finally(() => {
      if (alive) {
        if (projectMembersRequest.current === projectRequestId) {
          setProjectMembersLoading(false);
          setConversationLoading(false);
        }
        if (eligibleMembersRequest.current === eligibleRequestId) setEligibleMembersLoading(false);
      }
    });
    return () => {
      alive = false;
      if (projectMembersRequest.current === projectRequestId) projectMembersRequest.current += 1;
      if (eligibleMembersRequest.current === eligibleRequestId) eligibleMembersRequest.current += 1;
    };
  }, [activeProjectId, routeConversationId, loadTeamsProjectMembers, loadTeamsConversations]);

  useEffect(() => {
    if (!selectedConversationId) {
      setMessages([]);
      setMessagesLoading(false);
      setMessagesError("");
      return undefined;
    }
    let alive = true;
    setMessages([]);
    setMessagesLoading(true);
    setMessagesError("");
    loadTeamsMessages(selectedConversationId)
      .then((rows) => { if (alive) setMessages(rows); })
      .catch((error) => { if (alive) setMessagesError(error.message); })
      .finally(() => { if (alive) setMessagesLoading(false); });
    return () => { alive = false; };
  }, [selectedConversationId, loadTeamsMessages]);

  async function handleCreateProject(name) {
    return createTeamsProject(name);
  }

  async function handleRenameProject(projectId, name) {
    return renameTeamsProject(projectId, name);
  }

  async function handleDeleteProject(projectId) {
    const wasSelected = activeProjectId === projectId;
    await deleteTeamsProject(projectId);
    if (wasSelected) {
      setSelectedProjectId("");
      setProjectMembers([]);
      setEligibleMembers([]);
      setEligibleMembersError("");
      setConversations([]);
      setSelectedConversationId("");
      setMessages([]);
      setMessagesError("");
    }
  }

  async function refreshProjectMembership(projectId) {
    const projectRequestId = ++projectMembersRequest.current;
    const eligibleRequestId = ++eligibleMembersRequest.current;
    setProjectMembersLoading(true);
    setEligibleMembersLoading(true);
    setProjectDataError("");
    setEligibleMembersError("");
    try {
      const membershipData = await loadTeamsProjectMembers(projectId);
      if (projectMembersRequest.current === projectRequestId) setProjectMembers(membershipData.members);
      if (eligibleMembersRequest.current === eligibleRequestId) {
        setEligibleMembers(membershipData.eligibleMembers);
        setEligibleMembersError("");
      }
    } catch (error) {
      if (projectMembersRequest.current === projectRequestId) setProjectDataError(error.message);
      if (eligibleMembersRequest.current === eligibleRequestId) setEligibleMembersError(error.message);
    } finally {
      if (projectMembersRequest.current === projectRequestId) setProjectMembersLoading(false);
      if (eligibleMembersRequest.current === eligibleRequestId) setEligibleMembersLoading(false);
    }
  }

  async function handleSelectConversation(conversationId) {
    if (conversationId === selectedConversationId) return;
    setSelectedConversationId(conversationId);
    if (!activeProjectId) return;
    const requestId = ++eligibleMembersRequest.current;
    setEligibleMembersLoading(true);
    setEligibleMembersError("");
    try {
      const members = await loadTeamsEligibleMembers(activeProjectId);
      if (eligibleMembersRequest.current === requestId) setEligibleMembers(members);
    } catch (error) {
      if (eligibleMembersRequest.current === requestId) setEligibleMembersError(error.message);
    } finally {
      if (eligibleMembersRequest.current === requestId) setEligibleMembersLoading(false);
    }
  }

  async function handleAddProjectMember(profileId) {
    const projectId = activeProjectId;
    await addTeamsProjectMember(projectId, profileId);
    await refreshProjectMembership(projectId);
    refreshTeamsProjects().catch((error) => setProjectDataError(`Member added, but project counts could not be refreshed: ${error.message}`));
  }

  async function handleRemoveProjectMember(profileId) {
    const projectId = activeProjectId;
    await removeTeamsProjectMember(projectId, profileId);
    await refreshProjectMembership(projectId);
    refreshTeamsProjects().catch((error) => setProjectDataError(`Member removed, but project counts could not be refreshed: ${error.message}`));
  }

  async function handleCreateConversation(title, purpose) {
    const conversation = await createTeamsConversation(activeProjectId, title, purpose);
    setConversations((current) => [conversation, ...current.filter((item) => item.id !== conversation.id)]);
    try {
      const refreshed = await loadTeamsConversations(activeProjectId);
      setConversations(refreshed);
    } catch (error) {
      setConversationError(`Conversation created, but the list could not be refreshed: ${error.message}`);
    }
    return conversation;
  }

  async function handleRenameConversation(discussionId, title, purpose) {
    const renamed = await renameTeamsConversation(discussionId, title, purpose);
    setConversations((current) => current.map((conversation) => conversation.id === discussionId
      ? { ...conversation, title: renamed.title, purpose: renamed.purpose }
      : conversation));
    return renamed;
  }

  async function handleDeleteConversation(discussionId) {
    await deleteTeamsConversation(discussionId);
    setConversations((current) => current.filter((conversation) => conversation.id !== discussionId));
    setSelectedConversationId((current) => current === discussionId ? "" : current);
    setMessages([]);
    setMessagesError("");
    try {
      setConversations(await loadTeamsConversations(activeProjectId));
    } catch (error) {
      setConversationError(`Conversation deleted, but the list could not be refreshed: ${error.message}`);
    }
  }

  async function handleAddConversationMember(profileId) {
    await addTeamsConversationMember(selectedConversation.id, profileId);
    setConversations((current) => current.map((conversation) => conversation.id === selectedConversation.id
      ? { ...conversation, memberIds: [...new Set([...conversation.memberIds, profileId])] }
      : conversation));
    try {
      setConversations(await loadTeamsConversations(activeProjectId));
    } catch (error) {
      setConversationError(`Member added, but the conversation list could not be refreshed: ${error.message}`);
    }
  }

  async function handleRemoveConversationMember(profileId) {
    await removeTeamsConversationMember(selectedConversation.id, profileId);
    setConversations((current) => current.map((conversation) => conversation.id === selectedConversation.id
      ? { ...conversation, memberIds: conversation.memberIds.filter((id) => id !== profileId) }
      : conversation));
    try {
      setConversations(await loadTeamsConversations(activeProjectId));
    } catch (error) {
      setConversationError(`Member removed, but the conversation list could not be refreshed: ${error.message}`);
    }
  }

  async function handleSendMessage(text) {
    const created = await sendTeamsMessage(selectedConversation.id, text);
    setMessages((current) => [...current.filter((item) => item.id !== created.id), created]);
    try {
      setMessages(await loadTeamsMessages(selectedConversation.id));
      setMessagesError("");
    } catch (error) {
      setMessagesError(`Message sent, but messages could not be refreshed: ${error.message}`);
    }
    return created;
  }

  const canSend = Boolean(selectedConversation && (user?.role === "admin" || selectedConversation.memberIds.includes(user?.id)));
  return <div className="page page--teams">
    <PageHeader title="Teams" description="Project-based conversations for internal employees and admins." />
    {teamsError && <div className="teams-page-error" role="alert">{teamsError}</div>}
    <div className="teams-project-layout">
      <TeamsProjectPanel
        projects={teamsProjects}
        selectedProjectId={activeProjectId}
        onSelectProject={setSelectedProjectId}
        loading={teamsLoading}
        error={projectDataError}
        isAdmin={user?.role === "admin"}
        canCreateProject={!demoMode}
        employees={eligibleEmployees.filter((employee) => employee.role === "employee" && employee.is_active === true)}
        employeesLoading={eligibleEmployeesLoading}
        members={projectMembers}
        membersLoading={projectMembersLoading}
        onCreateProject={handleCreateProject}
        onRenameProject={handleRenameProject}
        onDeleteProject={handleDeleteProject}
        onAddMember={handleAddProjectMember}
        onRemoveMember={handleRemoveProjectMember}
      />
      <TeamsConversationPanel
        project={selectedProject}
        conversations={conversations}
        selectedConversationId={selectedConversationId}
        onSelectConversation={handleSelectConversation}
        loading={conversationLoading}
        error={conversationError}
        user={user}
        eligibleMembers={eligibleMembers}
        eligibleMembersLoading={eligibleMembersLoading}
        eligibleMembersError={eligibleMembersError}
        onCreateConversation={handleCreateConversation}
        onAddMember={handleAddConversationMember}
        onRemoveMember={handleRemoveConversationMember}
      />
      <TeamsMessagePanel
        conversation={selectedConversation}
        messages={messages}
        loading={messagesLoading}
        error={messagesError}
        canSend={canSend}
        isAdmin={user?.role === "admin"}
        onSend={handleSendMessage}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
      />
    </div>
  </div>;
}

export function InternalNotifications() {
  const { notifications, markAllNotificationsRead, setNotificationRead } = useApp();
  return <div className="page"><PageHeader title="Notifications" actions={<Button variant="secondary" onClick={markAllNotificationsRead}>Mark all read</Button>} /><SimpleCards items={notifications} render={(item) => <><StatusBadge tone={item.read ? "muted" : "info"}>{item.read ? "Read" : "Unread"}</StatusBadge><strong>{item.title}</strong><p>{item.type} · {item.time}</p><DetailLink to={item.path}>Open record</DetailLink><Button compact variant="ghost" onClick={() => setNotificationRead(item.id, !item.read)}>Mark {item.read ? "unread" : "read"}</Button></>} /></div>;
}
