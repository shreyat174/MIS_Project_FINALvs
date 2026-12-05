export const brochureAssetPath = "/assets/mis-brochure.pdf";
export const brochureCoverPath = "/assets/mis-brochure-cover.png";
export const brochureAvailable = true;

export const products = [
  { id: "p1", reference: "MIS-PANEL-MCC", name: "Motor Control Centre (MCC) Panels", category: "Electrical Panels", brand: "MIS Group", series: "Engineered panel family", configurable: true, active: true, description: "Engineered motor control panel family for application-specific industrial requirements.", specs: ["Configuration: Application specific", "Detailed ratings: Not specified"], tone: "forest" },
  { id: "p2", reference: "MIS-PANEL-PCC", name: "Power Control Centre (PCC) Panels", category: "Electrical Panels", brand: "MIS Group", series: "Engineered panel family", configurable: true, active: true, description: "Power control centre panel family requiring project and application details.", specs: ["Configuration: Application specific", "Detailed ratings: Not specified"], tone: "slate" },
  { id: "p3", reference: "MIS-PANEL-APFC", name: "APFC Panels", category: "Electrical Panels", brand: "MIS Group", series: "Power factor correction", configurable: true, active: true, description: "Power factor correction panel family, including APFC solutions listed in the portfolio.", specs: ["Configuration: Application specific", "Detailed ratings: Not specified"], tone: "amber" },
  { id: "p4", reference: "DRV-NE300", name: "NE300 Variable Frequency Drive", category: "Drives", brand: "Nidec", series: "NE300", configurable: false, active: true, description: "Variable frequency drive family listed in the MIS industrial product portfolio.", specs: ["Model family: NE300", "Ratings and compatibility: Not specified"], tone: "blue" },
  { id: "p5", reference: "DRV-M700", name: "Unidrive M700", category: "Drives", brand: "Nidec", series: "M700 / M701 / M702", configurable: false, active: true, description: "Unidrive M700 family with M700, M701 and M702 variants referenced in the portfolio.", specs: ["Variants: M700, M701, M702", "Ratings and protocols: Not specified"], tone: "forest" },
  { id: "p6", reference: "DRV-F600", name: "Pump Drive F600", category: "Drives", brand: "Nidec", series: "F600", configurable: false, active: true, description: "Pump drive product family listed in the MIS industrial portfolio.", specs: ["Series: F600", "Detailed ratings: Not specified"], tone: "blue" },
  { id: "p7", reference: "KIN-HMI", name: "KINCO HMI Families", category: "Industrial Automation", brand: "KINCO", series: "Future / Green / Mass / Industry Specific", configurable: true, active: true, description: "HMI families covering Future, Green, Mass and Industry Specific series.", specs: ["Families: Future, Green, Mass, Industry Specific", "Detailed specifications: Not specified"], tone: "slate" },
  { id: "p8", reference: "KIN-PLC", name: "KINCO PLC Families", category: "Industrial Automation", brand: "KINCO", series: "AK8X0 & RP20 / K6S / K6 / MK", configurable: true, active: true, description: "PLC product families listed in the industrial automation portfolio.", specs: ["Families: AK8X0 & RP20, K6S, K6, MK", "Compatibility: Not specified"], tone: "forest" },
  { id: "p9", reference: "KIN-MOTION", name: "KINCO Motion Control", category: "Industrial Automation", brand: "KINCO", series: "Servo / Stepper / Motion Controller", configurable: true, active: true, description: "Motion-control family covering AC servo, DC servo, stepper and motion controllers.", specs: ["Product families: AC Servo, DC Servo, Stepper, Motion Controller"], tone: "amber" },
  { id: "p10", reference: "TEK-PBPL", name: "Push Buttons and Pilot Lights", category: "Switching & Control", brand: "Teknic Electric", series: "Portfolio family", configurable: false, active: true, description: "Push-button and pilot-light product family from the listed Teknic Electric portfolio.", specs: ["Series details: Not specified"], tone: "blue" },
  { id: "p11", reference: "MTR-IE", name: "Industrial Induction Motors", category: "Motors", brand: "Multiple listed brands", series: "LV / MV motor families", configurable: true, active: true, description: "Three-phase AC rotating machine families for low- and medium-voltage applications.", specs: ["Portfolio power range: 0.12 kW to 1250 kW", "Efficiency families: IE2, IE3 and brochure-stated IE4 range", "Application: Safe-area and hazardous-area families listed"], tone: "slate" },
  { id: "p12", reference: "MTR-SYNC", name: "Synchronous Motors", category: "Motors", brand: "Nidec / Leroy-Somer", series: "SynchroVERT referenced range", configurable: true, active: true, description: "Synchronous motor family including the referenced SynchroVERT range.", specs: ["Range reference: SynchroVERT", "Detailed ratings: Not specified"], tone: "forest" },
  { id: "p13", reference: "BCH-POWER", name: "BCH Power Control Products", category: "Electrical Protection", brand: "BCH Electric Limited", series: "Ultra Power ACB / MCCB / RCCB / MCB / SDF", configurable: false, active: true, description: "Power-control product family listed for BCH Electric Limited.", specs: ["Families: Ultra Power ACB, MCCB, RCCB, MCB, SDF"], tone: "amber" },
  { id: "p14", reference: "BCH-MOTOR", name: "BCH Motor Control Products", category: "Motor Control", brand: "BCH Electric Limited", series: "Contactors / Relays / MPCB", configurable: true, active: true, description: "Motor-control family covering contactors, relays, accessories and motor protection products.", specs: ["Families include: Contactors, Overload Relay, MPCB, Solid State Relay"], tone: "blue" },
  { id: "p15", reference: "BCH-ENC", name: "Industrial Enclosures", category: "Enclosures", brand: "BCH Electric Limited", series: "Wall / Floor / Standing / Desk & Rack", configurable: true, active: true, description: "Industrial enclosure families including wall-mounted, floor-mounted, standing, control desk and rack formats.", specs: ["Formats: Wall-mounted, floor-mounted, standing, control desks and racks", "Dimensions and IP ratings: Not specified"], tone: "slate" },
  { id: "p16", reference: "MIS-BUSDUCT", name: "Bus Ducting Systems", category: "Electrical Panels", brand: "MIS Group", series: "Engineered system", configurable: true, active: true, description: "Engineered bus ducting system family requiring site and application inputs.", specs: ["Configuration: Application specific", "Detailed ratings: Not specified"], tone: "forest" },
];

export const dealers = [
  { id: "d1", code: "DLR-1042", name: "Apex Process Systems", contact: "Aarav Mehta", phone: "+91 98765 10240", email: "projects@apexprocess.demo", city: "Pune", status: "Active", assignee: "Maya Rao" },
  { id: "d2", code: "DLR-1071", name: "Vector Industrial Controls", contact: "Riya Sen", phone: "+91 98765 10710", email: "riya@vectorcontrols.demo", city: "Indore", status: "Active", assignee: "Kabir Shah" },
  { id: "d3", code: "DLR-1098", name: "Pioneer Automation Works", contact: "Dev Malhotra", phone: "+91 98765 10980", email: "dev@pioneerautomation.demo", city: "Jaipur", status: "Active", assignee: "Maya Rao" },
  { id: "d4", code: "DLR-1120", name: "Coastal Electrotech", contact: "Zoya Khan", phone: "+91 98765 11200", email: "projects@coastalelectro.demo", city: "Kochi", status: "Review", assignee: "Neil D'Souza" },
];

const snapshot = (productId, quantity, applicationNote = "") => {
  const product = products.find((item) => item.id === productId);
  return { id: `${productId}-${quantity}`, productId, reference: product.reference, name: product.name, series: product.series, quantity, applicationNote };
};

export const initialOrders = [
  {
    id: "o1", code: "ORD-2025-0184", dealerId: "d1", date: "2025-05-08", source: "Dealer request", recordType: "Confirmed order", status: "Partially shipped", paymentStatus: "Payment schedule active",
    items: [snapshot("p1", 2, "For process-line motor feeders."), snapshot("p4", 6, "Application details shared with sales.")],
    commercial: { stage: "Terms approved", approval: "Approved by authorized reviewer", updatedBy: "Anika Verma", updatedAt: "8 May 2025, 14:20", notes: ["Commercial values are restricted to authorized internal systems.", "Technical scope approved before conversion."] },
    shipments: [
      { id: "s1", code: "SHP-250511-A", status: "Delivered", items: "NE300 × 3", estimatedDispatch: "2025-05-11", estimatedDelivery: "2025-05-15", actualDispatch: "2025-05-11", actualDelivery: "2025-05-14", carrier: "Authorized carrier / REF-872910" },
      { id: "s2", code: "SHP-250518-B", status: "In transit", items: "NE300 × 3", estimatedDispatch: "2025-05-18", estimatedDelivery: "2025-05-23", actualDispatch: "2025-05-19", actualDelivery: null, carrier: "Authorized carrier / REF-551029" },
    ],
    updates: ["Second shipment dispatched one day after the estimate.", "First shipment delivered and acknowledged."],
  },
  { id: "o2", code: "REQ-2025-0176", dealerId: "d1", date: "2025-05-16", source: "Dealer request", recordType: "Request", status: "Commercial discussion", paymentStatus: "Not applicable until confirmation", items: [snapshot("p3", 1, "APFC requirement for a proposed facility expansion."), snapshot("p13", 12, "Protection-product schedule to be reviewed.")], commercial: { stage: "Commercial discussion", approval: "Pending", updatedBy: "Maya Rao", updatedAt: "19 May 2025, 11:05", notes: ["Scope clarification received.", "Commercial terms remain internal."] }, shipments: [], updates: ["Your requirements are under commercial and technical review."] },
  { id: "o3", code: "REQ-2025-0191", dealerId: "d2", date: "2025-05-14", source: "Employee entered", recordType: "Request", status: "Additional information required", paymentStatus: "Not applicable until confirmation", items: [snapshot("p7", 4), snapshot("p8", 2)], commercial: { stage: "Technical clarification", approval: "Not submitted", updatedBy: "Kabir Shah", updatedAt: "18 May 2025, 09:30", notes: ["Awaiting application architecture from dealer."] }, shipments: [], updates: ["Please provide the intended automation architecture and operating environment."] },
  { id: "o4", code: "ORD-2025-0168", dealerId: "d3", date: "2025-04-19", source: "Employee entered", recordType: "Confirmed order", status: "Delivered", paymentStatus: "Payment received", items: [snapshot("p11", 4, "Special-purpose motor application documented internally.")], commercial: { stage: "Terms approved", approval: "Approved", updatedBy: "Anika Verma", updatedAt: "18 Apr 2025, 16:10", notes: ["Converted after technical and commercial approval."] }, shipments: [{ id: "s4", code: "SHP-250422-D", status: "Delivered", items: "Industrial motors × 4", estimatedDispatch: "2025-04-22", estimatedDelivery: "2025-04-27", actualDispatch: "2025-04-22", actualDelivery: "2025-04-26", carrier: "Authorized carrier / REF-330184" }], updates: ["Delivery completed and acknowledged."] },
];

export const initialTickets = [
  { id: "w1", code: "WAR-2025-0042", dealerId: "d1", productId: "p4", orderId: "o1", date: "2025-05-15", category: "Drive operation", description: "One supplied unit requires technical inspection after an operational fault indication.", status: "Under review", eligibility: "Pending", reason: "Technical inspection scheduled.", approver: null, clientUpdates: ["Ticket received. Operating details requested."], internalUpdates: ["Product reference validated against shipment record."] },
  { id: "w2", code: "WAR-2025-0038", dealerId: "d2", productId: "p10", orderId: null, date: "2025-05-04", category: "Component operation", description: "A pilot-light component is not operating as expected.", status: "Service in progress", eligibility: "Eligible", reason: "Eligibility confirmed from supplied record and inspection evidence.", approver: "Anika Verma", clientUpdates: ["Eligibility approved. Service action is being arranged."], internalUpdates: ["Replacement process approved."] },
  { id: "w3", code: "WAR-2025-0031", dealerId: "d3", productId: "p14", orderId: null, date: "2025-04-28", category: "Application review", description: "Requested review of a contactor used outside the documented application context.", status: "Closed", eligibility: "Not eligible", reason: "Submitted application context does not meet the recorded eligibility policy.", approver: "Anika Verma", clientUpdates: ["Eligibility review completed."], internalUpdates: [] },
];

export const meetings = [
  { id: "m1", dealerId: "d1", date: "2025-05-17", channel: "Project office", summary: "Reviewed panel scope, drive quantities and second shipment timing.", attendees: "Maya Rao, Aarav Mehta", next: "Share revised application checklist" },
  { id: "m2", dealerId: "d2", date: "2025-05-13", channel: "Video call", summary: "Discussed HMI and PLC requirements for a proposed line.", attendees: "Kabir Shah, Riya Sen", next: "Confirm automation architecture" },
  { id: "m3", dealerId: "d3", date: "2025-05-09", channel: "Phone", summary: "Warranty process walkthrough and order check-in.", attendees: "Maya Rao, Dev Malhotra", next: "Send technical claim guide" },
];

export const initialFollowups = [
  { id: "f1", title: "Share revised application checklist", dealerId: "d1", owner: "Maya Rao", dueDate: "2025-05-21", status: "In Progress" },
  { id: "f2", title: "Confirm automation architecture", dealerId: "d2", owner: "Kabir Shah", dueDate: "2025-05-28", status: "Open" },
  { id: "f3", title: "Send technical claim guide", dealerId: "d3", owner: "Maya Rao", dueDate: "2025-05-12", status: "Completed" },
  { id: "f4", title: "Resolve account documentation", dealerId: "d4", owner: "Neil D'Souza", dueDate: "2025-05-16", status: "Open" },
];

export const discussions = [
  { id: "disc1", scope: "Dealer", dealerId: "d1", title: "Apex Process Systems", messages: [{ id: "msg1", author: "Maya Rao", time: "Today, 10:24", text: "Meeting recap: the MCC application checklist is due Wednesday. Technical scope must be confirmed before terms approval." }, { id: "msg2", author: "Rohan Iyer", time: "Today, 10:41", text: "I’ll review whether the drive requirement aligns with the submitted process details." }] },
  { id: "disc2", scope: "Order", dealerId: "d1", orderId: "o1", title: "ORD-2025-0184", messages: [{ id: "msg3", author: "Maya Rao", time: "Yesterday, 16:08", text: "Second shipment left the hub. Dealer has been informed of the revised estimate." }] },
  { id: "disc3", scope: "Dealer", dealerId: "d2", title: "Vector Industrial Controls", messages: [{ id: "msg4", author: "Kabir Shah", time: "Mon, 09:12", text: "PLC and HMI application architecture is still needed before technical review can proceed." }] },
];

export const notifications = [
  { id: "n1", audience: "client", dealerId: "d1", title: "Shipment SHP-250518-B is in transit", type: "Shipment", time: "12 minutes ago", read: false, path: "/client/orders/o1" },
  { id: "n2", audience: "client", dealerId: "d1", title: "Warranty ticket WAR-2025-0042 updated", type: "Warranty", time: "Yesterday", read: false, path: "/client/warranty/w1" },
  { id: "n3", audience: "client", dealerId: "d1", title: "Request REQ-2025-0176 moved to commercial discussion", type: "Request", time: "May 19", read: true, path: "/client/orders/o2" },
  { id: "n4", audience: "internal", title: "Warranty review required", type: "Warranty", time: "15 May", read: false, path: "/internal/warranty/w1" },
  { id: "n5", audience: "internal", title: "Follow-up is overdue for Coastal Electrotech", type: "Follow-up", time: "16 May", read: false, path: "/internal/followups" },
  { id: "n6", audience: "internal", title: "Order discussion updated for ORD-2025-0184", type: "Discussion", time: "Yesterday", read: false, path: "/internal/teams/disc2" },
];
