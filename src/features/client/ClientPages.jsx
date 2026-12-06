import { useState } from "react";
import { ArrowRight, CheckCircle2, Clock3, Download, Factory, FileText, Headphones, PackageCheck, ShieldCheck, SlidersHorizontal, Truck } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useApp } from "../../app/store";
import { brochureAssetPath, brochureAvailable, brochureCoverPath } from "../../data/demoData";
import { date } from "../../lib/formatting";
import { Button, Card, DataTable, DateDisplay, DetailLink, EmptyState, Input, Modal, PageHeader, SearchInput, Select, StatusBadge, Textarea } from "../../components/ui";

function ProductVisual({ product }) {
  return <div className={`product-visual product-visual--${product.tone}`} role="img" aria-label={`${product.name} industrial product-family placeholder`}><Factory size={42} /><span>{product.category}</span></div>;
}

function BrochureCallout({ compact = false }) {
  return <section className={`brochure-callout ${compact ? "brochure-callout--compact" : ""}`}>
    <img className="brochure-cover-image" src={brochureCoverPath} alt="Cover of the official MIS Group company brochure" />
    <div><p className="eyebrow">Discover MIS Group</p><h2>Explore the official company brochure</h2><p>Explore industrial automation solutions, electrical panels, drives, motors, and industrial products in the official MIS Group brochure.</p><span className="brochure-meta">Official brochure · 8 pages</span><div className="brochure-inline-actions"><Link className="button button--secondary" to="/client/brochure">View Company Brochure</Link>{brochureAvailable && <a className="detail-link" href={brochureAssetPath} download="MIS-Group-Company-Brochure.pdf">Download PDF <Download size={15} /></a>}</div></div>
  </section>;
}

export function ClientHome() {
  const { user, orders, tickets, dealers, products } = useApp();
  const dealer = dealers.find((item) => item.id === user.dealerId);
  const recentRecord = dealer ? orders.find((item) => item.dealerId === dealer.id) : null;
  const activeTicket = dealer ? tickets.find((item) => item.dealerId === dealer.id && item.status !== "Closed") : null;
  if (!dealer) return <div className="page"><PageHeader title="Dealer Portal" /><EmptyState title="Dealer workspace is loading" description="Your active MIS profile must be linked to a dealer account." /></div>;
  return <div className="page client-home">
    <PageHeader title="Dealer Portal" />
    <section className="home-browse" aria-labelledby="browse-title">
      <header><h2 id="browse-title">Browse</h2></header>
      <div className="quick-grid">
        <Link to="/client/catalogue" className="quick-card quick-card--primary"><Factory size={22} /><div><strong>Browse Catalogue</strong><span>{products.length} product categories</span></div><ArrowRight size={18} /></Link>
        <Link to="/client/enquiry" className="quick-card"><SlidersHorizontal size={22} /><div><strong>Enquiry</strong><span>Products and quantities</span></div><ArrowRight size={18} /></Link>
        <Link to="/client/orders" className="quick-card"><PackageCheck size={22} /><div><strong>Requests &amp; Orders</strong><span>{orders.filter((item) => item.dealerId === dealer.id).length} records</span></div><ArrowRight size={18} /></Link>
        <Link to="/client/warranty" className="quick-card"><ShieldCheck size={22} /><div><strong>Warranty Cases</strong><span>{tickets.filter((item) => item.dealerId === dealer.id && item.status !== "Closed").length} active</span></div><ArrowRight size={18} /></Link>
      </div>
    </section>
    {recentRecord ? <section className="home-priority" aria-labelledby="priority-title">
      <div className="home-priority__intro"><h2 id="priority-title">CURRENT RECORD</h2><DetailLink to={`/client/orders/${recentRecord.id}`}>Open full record</DetailLink></div>
      <div className="home-priority__record">
        <div><span>ORDER ID</span><strong>{recentRecord.code}</strong><small>{recentRecord.recordType} · {date(recentRecord.date)}</small></div>
        <div><span>WORKFLOW STATUS</span><StatusBadge>{recentRecord.status}</StatusBadge></div>
        <div><span>PAYMENT STATUS</span><strong>{recentRecord.paymentStatus}</strong></div>
        <div><span>SHIPMENTS</span><strong>{recentRecord.shipments.length}</strong><small>{recentRecord.shipments.at(-1)?.status || "Not started"}</small></div>
      </div>
    </section> : <EmptyState title="No requests or orders yet" description="Your submitted requests and confirmed orders will appear here." />}
    <BrochureCallout />
    <div className="two-column">
      <Card title="Warranty Cases" action={activeTicket && <DetailLink to={`/client/warranty/${activeTicket.id}`} />}>{activeTicket ? <div className="case-summary"><span className="technical-id">{activeTicket.code}</span><StatusBadge>{activeTicket.status}</StatusBadge><strong>{products.find((item) => item.id === activeTicket.productId)?.name}</strong><p>{activeTicket.description}</p></div> : <p>No active warranty cases.</p>}</Card>
      <Card title="Need technical assistance?"><div className="support-row"><span><Headphones size={22} /></span><div><strong>Dealer operations desk</strong><p>Share application context with the sales team for product-family guidance.</p><a href="mailto:support@mis.demo">support@mis.demo</a></div></div></Card>
    </div>
  </div>;
}

export function Catalogue() {
  const { addToEnquiry, products } = useApp();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(searchParams.get("category") || "All");
  const [brand, setBrand] = useState("All");
  const categories = ["All", ...new Set(products.map((item) => item.category))];
  const brands = ["All", ...new Set(products.map((item) => item.brand))];
  const filtered = products.filter((product) => product.active && (category === "All" || product.category === category) && (brand === "All" || product.brand === brand) && `${product.name} ${product.reference} ${product.series} ${product.brand}`.toLowerCase().includes(search.toLowerCase()));
  return <div className="page">
    <PageHeader title="Product Catalogue" />
    <BrochureCallout compact />
    <div className="filter-bar"><SearchInput value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search product, series, or reference" /><Select id="category" label="Category" value={category} onChange={(event) => setCategory(event.target.value)}>{categories.map((item) => <option key={item}>{item}</option>)}</Select><Select id="brand" label="Manufacturer / brand" value={brand} onChange={(event) => setBrand(event.target.value)}>{brands.map((item) => <option key={item}>{item}</option>)}</Select>{(search || category !== "All" || brand !== "All") && <Button variant="ghost" onClick={() => { setSearch(""); setCategory("All"); setBrand("All"); }}>Clear filters</Button>}</div>
    <p className="results-count">{filtered.length} product families</p>
    {filtered.length ? <div className="product-grid">{filtered.map((product) => <article className="product-card" key={product.id}><Link to={`/client/catalogue/${product.id}`}><ProductVisual product={product} /></Link><div className="product-card__body"><div className="product-meta"><span>{product.brand}</span><StatusBadge tone={product.configurable ? "warning" : "info"}>{product.configurable ? "Configurable" : product.series}</StatusBadge></div><h2><Link to={`/client/catalogue/${product.id}`}>{product.name}</Link></h2><small>{product.reference} · {product.category}</small><p>{product.description}</p><p className="availability-note">Confirm availability with sales</p><div className="product-card__footer"><DetailLink to={`/client/catalogue/${product.id}`}>View details</DetailLink><Button compact onClick={() => addToEnquiry(product.id)}>Add to enquiry</Button></div></div></article>)}</div> : <EmptyState title="No product families match" description="Try changing or clearing your filters." action={<Button onClick={() => { setSearch(""); setCategory("All"); setBrand("All"); }}>Clear filters</Button>} />}
  </div>;
}

export function ProductDetail() {
  const { productId } = useParams();
  const { addToEnquiry, products } = useApp();
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const product = products.find((item) => item.id === productId);
  if (!product) return <div className="page"><EmptyState title="Product family not found" /></div>;
  return <div className="page"><nav className="back-link"><Link to="/client/catalogue">← Back to catalogue</Link></nav><div className="product-detail"><ProductVisual product={product} /><div><p className="eyebrow">{product.category}</p><h1>{product.name}</h1><p className="sku">{product.reference} · {product.brand}</p><StatusBadge tone={product.configurable ? "warning" : "info"}>{product.configurable ? "Application-specific configuration" : `Series: ${product.series}`}</StatusBadge><p className="product-detail__description">{product.description}</p><dl className="spec-list">{product.specs.map((spec) => { const [label, ...value] = spec.split(":"); return <div key={spec}><dt>{label}</dt><dd>{value.join(":").trim()}</dd></div>; })}</dl><div className="info-callout"><FileText size={19} /><p>Only documented portfolio information is shown. Detailed ratings, compatibility, lead time and availability require confirmation.</p></div><Textarea id="application-context" label="Application context (optional)" rows="3" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Describe the intended application, environment, or configuration needs." /><div className="quantity-row quantity-row--industrial"><Input id="quantity" label="Requested quantity" type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(Math.max(1, Number(event.target.value)))} /><Button onClick={() => addToEnquiry(product.id, quantity, note)}>Add to enquiry</Button></div></div></div></div>;
}

export function EnquiryPage() {
  const { enquiry, setEnquiry, submitRequest, products } = useApp();
  const [confirmClear, setConfirmClear] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(null);
  const [overallNote, setOverallNote] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const lines = enquiry.map((item) => ({ ...item, product: products.find((product) => product.id === item.productId) }));
  function update(productId, values) { setEnquiry((current) => current.map((item) => item.productId === productId ? { ...item, ...values } : item).filter((item) => item.quantity > 0)); }
  async function placeRequest() {
    setSubmitting(true);
    setError("");
    try {
      const order = await submitRequest(enquiry, undefined, "Dealer request", overallNote);
      setCreated(order);
    } catch (exception) {
      setError(exception.message);
    } finally {
      setSubmitting(false);
    }
  }
  if (created) return <div className="page"><div className="success-panel"><CheckCircle2 size={44} /><p className="eyebrow">Request submitted</p><h1>{created.code}</h1><p>Your request has been submitted successfully. Our team will review your requirements and follow up.</p><dl className="confirmation-meta"><div><dt>Submission date</dt><dd>{date(created.date)}</dd></div><div><dt>Current status</dt><dd>{created.status}</dd></div></dl><Button onClick={() => navigate(`/client/orders/${created.id}`)}>View request details</Button></div></div>;
  return <div className="page"><PageHeader title="Enquiry" actions={enquiry.length > 0 && <Button variant="ghost" onClick={() => setConfirmClear(true)}>Clear enquiry</Button>} />
    {!lines.length ? <EmptyState title="Your enquiry is empty" description="Select industrial product families from the catalogue to begin a request." action={<Link className="button button--primary" to="/client/catalogue">Explore catalogue</Link>} /> :
      <div className="cart-layout enquiry-layout"><Card title={`Selected products (${lines.length})`}><div className="cart-lines">{lines.map((line) => <div className="cart-line enquiry-line" key={line.productId}><ProductVisual product={line.product} /><div><strong>{line.product.name}</strong><small>{line.product.reference}</small><span>{line.product.series}</span></div><div className="stepper"><button aria-label={`Decrease ${line.product.name}`} onClick={() => update(line.productId, { quantity: line.quantity - 1 })}>−</button><span>{line.quantity}</span><button aria-label={`Increase ${line.product.name}`} onClick={() => update(line.productId, { quantity: line.quantity + 1 })}>+</button></div><button className="text-button text-button--danger" onClick={() => update(line.productId, { quantity: 0 })}>Remove</button><div className="line-note"><label htmlFor={`note-${line.productId}`}>Configuration or application notes</label><textarea id={`note-${line.productId}`} rows="2" value={line.applicationNote} onChange={(event) => update(line.productId, { applicationNote: event.target.value })} placeholder="Add application, environment, rating, or configuration context." /></div></div>)}</div></Card>
        <Card title="Request summary" className="summary-card"><dl><div><dt>Product categories</dt><dd>{lines.length}</dd></div><div><dt>Total quantity</dt><dd>{lines.reduce((sum, item) => sum + item.quantity, 0)}</dd></div><div><dt>Commercial status</dt><dd>Not yet discussed</dd></div></dl><Textarea id="overall-note" label="Overall enquiry note (optional)" rows="4" value={overallNote} onChange={(event) => setOverallNote(event.target.value)} />{error && <div className="form-alert" role="alert">{error}</div>}<Button onClick={placeRequest} disabled={submitting}>{submitting ? "Submitting request…" : "Submit request"}</Button><Link to="/client/catalogue">Continue exploring</Link><small>Submission creates a request, not a confirmed order. Commercial terms remain private and are managed separately.</small></Card></div>}
    {confirmClear && <Modal title="Clear your enquiry?" description="This removes every selected product and application note." onClose={() => setConfirmClear(false)} footer={<><Button variant="ghost" onClick={() => setConfirmClear(false)}>Cancel</Button><Button variant="destructive" onClick={() => { setEnquiry([]); setConfirmClear(false); }}>Clear enquiry</Button></>}><p>You can add these product families again from the catalogue.</p></Modal>}
  </div>;
}

export function ClientOrders() {
  const { user, orders } = useApp();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const rows = orders.filter((order) => order.dealerId === user.dealerId && order.code.toLowerCase().includes(search.toLowerCase()) && (status === "All" || order.status === status));
  const columns = [
    { key: "code", label: "Order ID", render: (order) => <div><Link className="primary-link order-id" to={`/client/orders/${order.id}`}>{order.code}</Link><small>{order.recordType}</small></div> },
    { key: "date", label: "Submitted / ordered", render: (order) => <DateDisplay value={order.date} /> },
    { key: "status", label: "Current status", render: (order) => <StatusBadge>{order.status}</StatusBadge> },
    { key: "products", label: "Products", render: (order) => `${order.items.length} categories · Quantity ${order.items.reduce((sum, item) => sum + item.quantity, 0)}` },
    { key: "payment", label: "Payment status", render: (order) => order.paymentStatus },
    { key: "shipment", label: "Shipments", render: (order) => order.shipments.length || "Not applicable" },
    { key: "action", label: "", render: (order) => <DetailLink to={`/client/orders/${order.id}`} /> },
  ];
  return <div className="page orders-page"><PageHeader title="Requests &amp; Orders" /><div className="filter-bar"><SearchInput value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search Order ID" /><Select id="order-status" label="Status" value={status} onChange={(event) => setStatus(event.target.value)}><option>All</option><option>Request submitted</option><option>Additional information required</option><option>Commercial discussion</option><option>Partially shipped</option><option>Delivered</option></Select></div><DataTable columns={columns} rows={rows} empty="No requests or orders match your filters." /></div>;
}

export function ClientOrderDetail() {
  const { orderId } = useParams();
  const { user, orders } = useApp();
  const order = orders.find((item) => item.id === orderId && item.dealerId === user.dealerId);
  if (!order) return <div className="page"><EmptyState title="Record not found or unavailable" description="This record may not belong to your dealer account." /></div>;
  const shipmentContent = order.shipments.length ? (
    <div className="shipment-list">
      {order.shipments.map((shipment, index) => (
        <article className="shipment-card" key={shipment.id}>
          <div className="shipment-card__rail"><span>{index + 1}</span></div>
          <div>
            <header><div><small>SHIPMENT {index + 1}</small><h3>{shipment.code}</h3></div><StatusBadge>{shipment.status}</StatusBadge></header>
            <p>{shipment.items}</p>
            {shipment.carrier && <p className="carrier"><Truck size={16} />{shipment.carrier}</p>}
            <div className="date-grid">
              <div><span>Estimated dispatch</span><strong>{date(shipment.estimatedDispatch)}</strong></div>
              <div><span>Actual dispatch</span><strong>{shipment.actualDispatch ? date(shipment.actualDispatch) : "Not confirmed"}</strong></div>
              <div><span>Estimated delivery</span><strong>{date(shipment.estimatedDelivery)}</strong></div>
              <div><span>Actual delivery</span><strong>{shipment.actualDelivery ? date(shipment.actualDelivery) : "Not confirmed"}</strong></div>
            </div>
          </div>
        </article>
      ))}
    </div>
  ) : (
    <EmptyState
      title={order.recordType === "Request" ? "Shipment not applicable yet" : "No shipments created"}
      description={order.recordType === "Request" ? "Shipment planning begins only after request approval and order confirmation." : "Shipment information will appear after operational planning."}
    />
  );
  return <div className="page order-detail-page"><nav className="back-link"><Link to="/client/orders">← Back to requests & orders</Link></nav><PageHeader title={order.code} actions={<StatusBadge>{order.status}</StatusBadge>} />
    <div className="order-meta"><strong>ORDER ID</strong><span>{order.recordType} · Submitted {date(order.date)} · {order.source}</span></div>
    <div className="summary-strip"><div><span>Record type</span><strong>{order.recordType}</strong></div><div><span>Current stage</span><strong>{order.status}</strong></div><div><span>Payment status</span><strong>{order.paymentStatus}</strong></div><div><span>Shipments</span><strong>{order.shipments.length || "Not started"}</strong></div></div>
    {order.originatingRequestId && <div className="info-callout"><FileText size={20} /><p>Confirmed from enquiry <Link to={`/client/orders/${order.originatingRequestId}`}>{order.originatingRequestCode}</Link>.</p></div>}
    {order.convertedOrderId && <div className="info-callout"><CheckCircle2 size={20} /><p>This enquiry became confirmed order <Link to={`/client/orders/${order.convertedOrderId}`}>view confirmed order</Link>.</p></div>}
    {order.recordType === "Request" && <div className="info-callout"><Clock3 size={20} /><p><strong>This is a request, not a confirmed order.</strong> Confirmation follows technical review, commercial discussion, agreement and authorized internal approval.</p></div>}
    <Card title="Requested products"><DataTable rows={order.items} columns={[{ key: "name", label: "Product", render: (item) => <div><strong>{item.name}</strong><small>{item.reference}</small></div> }, { key: "series", label: "Series / category" }, { key: "quantity", label: "Quantity" }, { key: "note", label: "Application notes", render: (item) => item.applicationNote || "Not provided" }]} /></Card>
    <Card title="Shipments" description="Estimated dates and confirmed actual dates are shown separately.">{shipmentContent}</Card>
    <Card title="Payment status"><div className="payment-safe"><ShieldCheck size={22} /><strong>{order.paymentStatus}</strong></div></Card>
    <Card title="Client-visible updates"><ol className="timeline">{order.updates.map((update, index) => <li key={update}><span /><div><strong>{update}</strong><small>{index === 0 ? "Latest update" : "Previous update"}</small></div></li>)}</ol></Card>
  </div>;
}

export function WarrantyPage() {
  const { user, orders, tickets, createTicket, products } = useApp();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({ productId: "", orderId: "", category: "", description: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const dealerTickets = tickets.filter((ticket) => ticket.dealerId === user.dealerId);
  const confirmedOrders = orders.filter((order) => order.recordType === "Confirmed order");
  const eligibleProducts = values.orderId
    ? products.filter((product) => confirmedOrders.find((order) => order.id === values.orderId)?.items.some((item) => item.productId === product.id))
    : products;
  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await createTicket(values);
      setOpen(false);
      setValues({ productId: "", orderId: "", category: "", description: "" });
    } catch (exception) {
      setError(exception.message);
    } finally {
      setSubmitting(false);
    }
  }
  return <div className="page warranty-page"><PageHeader title="Warranty Cases" actions={<Button onClick={() => setOpen(true)}>Raise warranty ticket</Button>} /><div className="ticket-list">{dealerTickets.map((ticket) => { const product = products.find((item) => item.id === ticket.productId); return <article className="ticket-card" key={ticket.id}><div><div className="ticket-card__meta"><strong className="ticket-id">{ticket.code}</strong><span>{date(ticket.date)}</span></div><h2>{product?.name}</h2><p>{ticket.description}</p></div><div><StatusBadge>{ticket.status}</StatusBadge><span>Eligibility</span><strong>{ticket.eligibility}</strong><DetailLink to={`/client/warranty/${ticket.id}`} /></div></article>; })}</div>
    {open && <Modal title="Raise warranty ticket" description="Provide product and issue details for eligibility review." onClose={() => { if (!submitting) setOpen(false); }} footer={<><Button variant="ghost" disabled={submitting} onClick={() => setOpen(false)}>Cancel</Button><Button form="ticket-form" type="submit" disabled={submitting}>{submitting ? "Submitting…" : "Submit ticket"}</Button></>}><form id="ticket-form" onSubmit={submit}><Select id="related-order" label="Related confirmed order (optional)" value={values.orderId} onChange={(event) => setValues({ ...values, orderId: event.target.value, productId: "" })}><option value="">Not linked to an order</option>{confirmedOrders.map((order) => <option key={order.id} value={order.id}>{order.code}</option>)}</Select><Select id="ticket-product" label="Product *" value={values.productId} onChange={(event) => setValues({ ...values, productId: event.target.value })}><option value="">Select product</option>{eligibleProducts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select><Select id="issue-category" label="Issue category *" value={values.category} onChange={(event) => setValues({ ...values, category: event.target.value })}><option value="">Select category</option><option>Product operation</option><option>Component condition</option><option>Application review</option><option>Documentation</option></Select><Textarea id="issue-description" label="Describe the issue *" rows="5" value={values.description} onChange={(event) => setValues({ ...values, description: event.target.value })} />{error && <div className="form-alert" role="alert">{error}</div>}</form></Modal>}
  </div>;
}

export function WarrantyDetail() {
  const { ticketId } = useParams();
  const { user, orders, tickets, products } = useApp();
  const ticket = tickets.find((item) => item.id === ticketId && item.dealerId === user.dealerId);
  if (!ticket) return <div className="page"><EmptyState title="Ticket unavailable" /></div>;
  const product = products.find((item) => item.id === ticket.productId);
  const relatedOrder = orders.find((item) => item.id === ticket.orderId);
  return <div className="page warranty-page warranty-detail-page"><nav className="back-link"><Link to="/client/warranty">← Back to Warranty Cases</Link></nav><PageHeader title={ticket.code} actions={<StatusBadge>{ticket.status}</StatusBadge>} /><div className="two-column"><Card title="Issue details"><dl className="detail-list"><div><dt>Product</dt><dd>{product?.name}</dd></div><div><dt>Created</dt><dd>{date(ticket.date)}</dd></div><div><dt>Category</dt><dd>{ticket.category}</dd></div><div><dt>Description</dt><dd>{ticket.description}</dd></div><div><dt>Related order</dt><dd>{relatedOrder ? <Link to={`/client/orders/${relatedOrder.id}`}>{relatedOrder.code}</Link> : "Not linked"}</dd></div></dl></Card><Card title="Eligibility decision"><div className="decision"><StatusBadge tone={ticket.eligibility === "Eligible" ? "success" : ticket.eligibility === "Pending" ? "warning" : "error"}>{ticket.eligibility}</StatusBadge><p>{ticket.reason}</p><small>{ticket.approver ? `Decision by ${ticket.approver}${ticket.decisionAt ? ` · ${ticket.decisionAt}` : ""}` : "Awaiting an authorized reviewer"}</small></div></Card></div><Card title="Visible updates"><ol className="timeline">{ticket.clientUpdates.map((update) => <li key={update}><span /><div><strong>{update}</strong><small>Client-visible update</small></div></li>)}</ol></Card><div className="info-callout"><Clock3 size={20} /><p><strong>Eligibility is not service completion.</strong> An approved ticket may still require inspection, repair, replacement, or closure.</p></div></div>;
}

export function BrochurePage() {
  const families = [
    ["Electrical Panels", "MCC, PCC, APFC, control and engineered panel families", "Electrical Panels"],
    ["Drives & Automation", "Variable frequency drives, HMI, PLC and motion control", "Drives"],
    ["Motors", "Industrial induction and synchronous motor families", "Motors"],
    ["Control & Protection", "Switching, motor control and electrical protection products", "Electrical Protection"],
    ["Industrial Enclosures", "Wall, floor, standing, desk and rack families", "Enclosures"],
  ];
  const pageIndex = [
    ["Page 1", "MIS Group cover", "Official logo and industrial-city cover image."],
    ["Page 2", "About MIS Group", "Company overview, MIS International Pvt. Ltd., operating philosophy, and partner logos."],
    ["Page 3", "Industrial Automation Division", "Electrical control panels, low-voltage panels, medium-voltage panels, and panel manufacturing capabilities."],
    ["Pages 4–5", "Drives", "General-purpose AC drives, high-performance drives, specialist drives, HVAC drives, and related drive products."],
    ["Page 6", "DC Drives and Automation Products", "Mentor MP DC drives, KINCO HMI and PLC products, motion control, and Teknic Electric products."],
    ["Page 7", "Induction Motors and BCH Electric", "Motor information and brands, power and motor control products, industrial enclosures, and related products."],
    ["Page 8", "Contact Information", "Head office, branch offices, contact details, and global presence as presented in the brochure."],
  ];
  return <div className="page brochure-page"><nav className="back-link"><Link to="/client/catalogue">← Back to catalogue</Link></nav><section className="brochure-hero"><div><p className="eyebrow eyebrow--light">Official company publication · 8 pages</p><h1>MIS Group Company Brochure</h1><p>View the official company profile and industrial portfolio covering automation, panels, drives, motors, control products, enclosures, partner brands, and company contact information.</p><div className="brochure-actions">{brochureAvailable ? <><a className="button button--secondary" href={brochureAssetPath} target="_blank" rel="noreferrer"><FileText size={18} /> Open PDF</a><a className="button button--ghost brochure-download" href={brochureAssetPath} download="MIS-Group-Company-Brochure.pdf"><Download size={18} /> Download PDF</a></> : <><Button disabled><FileText size={18} /> PDF asset pending</Button><span>Required asset: <code>public/assets/mis-brochure.pdf</code></span></>}</div></div><img className="brochure-cover-image brochure-cover-image--large" src={brochureCoverPath} alt="Official MIS Group brochure cover showing the MIS Group logo over an industrial city image" /></section>
    {!brochureAvailable && <div className="brochure-warning" role="status"><FileText size={20} /><div><strong>The genuine brochure PDF has not been added to this project.</strong><p>The experience is ready, but open and download actions remain disabled to avoid linking to a fabricated document. Add the reviewed file at <code>public/assets/mis-brochure.pdf</code>, then enable the asset flag.</p></div></div>}
    {brochureAvailable && <section className="pdf-viewer-card" aria-labelledby="pdf-viewer-title"><header><div><p className="eyebrow">Document preview</p><h2 id="pdf-viewer-title">Read the brochure</h2></div><span>8 pages · PDF</span></header><object data={`${brochureAssetPath}#view=FitH`} type="application/pdf" title="MIS Group Company Brochure PDF viewer"><div className="pdf-fallback"><FileText size={32} /><h3>PDF preview is not supported in this browser.</h3><p>Open the brochure in a new tab to use your browser’s PDF viewer.</p><a className="button button--primary" href={brochureAssetPath} target="_blank" rel="noreferrer">Open PDF</a></div></object></section>}
    <PageHeader title="Inside the brochure" description="A compact guide to the official eight-page document." />
    <div className="brochure-index">{pageIndex.map(([pages, title, description]) => <article key={pages}><span>{pages}</span><div><h2>{title}</h2><p>{description}</p></div></article>)}</div>
    <PageHeader title="Portfolio areas" description="Continue from the brochure into the structured product catalogue." />
    <div className="brochure-family-grid">{families.map(([name, description, category]) => <Link key={name} to={`/client/catalogue?category=${encodeURIComponent(category)}`}><Factory size={22} /><h2>{name}</h2><p>{description}</p><span>Explore catalogue <ArrowRight size={15} /></span></Link>)}</div>
    <Card title="About this experience"><p>MIS Project supports industrial product discovery, technical enquiries, dealer relationships, approved orders, shipment visibility and after-sales workflows for MIS International Pvt. Ltd. / MIS Group. This prototype uses fictional operational data and includes only the portfolio information supplied in the revised requirements.</p></Card>
  </div>;
}

export function NotificationsPage() {
  const { notifications, markAllNotificationsRead, setNotificationRead } = useApp();
  return <div className="page"><PageHeader title="Notifications" actions={<Button variant="secondary" onClick={markAllNotificationsRead}>Mark all read</Button>} />{notifications.length ? <div className="notification-list">{notifications.map((item) => <article key={item.id} className={item.read ? "" : "unread"}><span className="notification-dot" /><div><small>{item.type} · {item.time}</small><strong>{item.title}</strong></div><Link to={item.path}>Open</Link><button onClick={() => setNotificationRead(item.id, !item.read)}>Mark {item.read ? "unread" : "read"}</button></article>)}</div> : <EmptyState title="No notifications" description="Workflow updates will appear here." />}</div>;
}
