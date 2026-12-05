import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  advanceOrderShipment,
  approveOrderRequest,
  convertOrderRequest,
  createOrderShipment,
  insertMISDealer,
  loadDirectory,
  loadNotifications,
  loadOrders,
  markNotificationsRead,
  submitOrderRequest,
  updateNotificationRead,
} from "../lib/misRepository";
import {
  discussions as initialDiscussions,
  initialFollowups,
  initialOrders,
  initialTickets,
  meetings as initialMeetings,
  notifications as seedNotifications,
  dealers as demoDealers,
  products as demoProducts,
} from "../data/demoData";

// Keep one context identity when Vite hot-reloads this module while React Router
// preserves its existing route tree.
const AppContext = globalThis.__MIS_APP_CONTEXT__ ?? createContext(null);
globalThis.__MIS_APP_CONTEXT__ = AppContext;

const accounts = {
  "dealer@mis.demo": { id: "u1", name: "Aarav Mehta", role: "client", dealerId: "d1", email: "dealer@mis.demo" },
  "ops@mis.demo": { id: "u2", name: "Maya Rao", role: "employee", email: "ops@mis.demo" },
  "admin@mis.demo": { id: "u3", name: "Anika Verma", role: "admin", email: "admin@mis.demo" },
};

const workspaceKey = "mis-demo-workspace-v2";
const demoMode = import.meta.env.VITE_MIS_DEMO_MODE === "true";

function loadWorkspace() {
  try {
    return JSON.parse(localStorage.getItem(workspaceKey)) || {};
  } catch {
    localStorage.removeItem(workspaceKey);
    return {};
  }
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function timestamp() {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());
}

function nextCode(records, prefix, start) {
  const highest = records.reduce((maximum, record) => {
    const match = record.code?.match(new RegExp(`^${prefix}-\\d{4}-(\\d+)$`));
    return match ? Math.max(maximum, Number(match[1])) : maximum;
  }, start - 1);
  return `${prefix}-${new Date().getFullYear()}-${String(highest + 1).padStart(4, "0")}`;
}

function clientSafeOrder(order) {
  const { commercial, overallNote, ...safeOrder } = order;
  return safeOrder;
}

function clientSafeTicket(ticket) {
  const { internalUpdates, decisionHistory, ...safeTicket } = ticket;
  return safeTicket;
}

export function AppProvider({ children }) {
  const [authReady, setAuthReady] = useState(false);
  const restored = useMemo(() => demoMode ? loadWorkspace() : {}, []);
  const [user, setUser] = useState(null);
  const [enquiry, setEnquiry] = useState(demoMode ? restored.enquiry || [] : []);
  const [orders, setOrders] = useState(demoMode ? restored.orders || initialOrders : []);
  const [tickets, setTickets] = useState(demoMode ? restored.tickets || initialTickets : []);
  const [followups, setFollowups] = useState(demoMode ? restored.followups || initialFollowups : []);
  const [meetings, setMeetings] = useState(demoMode ? restored.meetings || initialMeetings : []);
  const [discussions, setDiscussions] = useState(demoMode ? restored.discussions || initialDiscussions : []);
  const [allNotifications, setAllNotifications] = useState(demoMode ? restored.notifications || seedNotifications : []);
  const [catalogProducts, setCatalogProducts] = useState(demoMode ? demoProducts : []);
  const [dealerRecords, setDealerRecords] = useState(demoMode ? demoDealers : []);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (demoMode) {
      try {
        const saved = JSON.parse(sessionStorage.getItem("mis-user") || "null");
        const account = saved && accounts[saved.email];
        if (account && account.id === saved.id) setUser(account);
      } catch {
        sessionStorage.removeItem("mis-user");
      }
      setAuthReady(true);
      return undefined;
    }
    let alive = true;
    const resolveUser = async (authUser) => {
      if (!authUser) return null;
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", authUser.id)
        .maybeSingle();
      if (error) throw error;
      if (!profile || profile.is_active === false) {
        await supabase.auth.signOut();
        throw new Error("This account has no active MIS profile. Ask an administrator to activate it.");
      }
      if (!["client", "employee", "admin"].includes(profile.role)) {
        await supabase.auth.signOut();
        throw new Error("This account has an unsupported MIS role.");
      }
      return {
        id: authUser.id,
        email: authUser.email,
        name: profile.full_name || profile.name || authUser.user_metadata?.full_name || authUser.email,
        role: profile.role,
        dealerId: profile.dealer_id || null,
      };
    };
    const applySession = async (session) => {
      try {
        const nextUser = await resolveUser(session?.user);
        if (alive) setUser(nextUser);
      } catch (error) {
        console.error("MIS profile lookup failed:", error);
        if (alive) setUser(null);
      } finally {
        if (alive) setAuthReady(true);
      }
    };
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.error("Supabase session restore failed:", error);
      return applySession(data?.session);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      queueMicrotask(() => { void applySession(session); });
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (demoMode) return;
    if (!user) {
      setCatalogProducts([]);
      setDealerRecords([]);
      setOrders([]);
      setTickets([]);
      setFollowups([]);
      setMeetings([]);
      setDiscussions([]);
      setAllNotifications([]);
      return;
    }
    let alive = true;
    setCatalogProducts([]);
    setDealerRecords([]);
    setOrders([]);
    setAllNotifications([]);
    loadDirectory()
      .then((directory) => {
        if (!alive) return;
        setCatalogProducts(directory.products);
        setDealerRecords(directory.dealers);
      })
      .catch((error) => {
        console.error("Live dealer/product data could not be loaded:", error);
        if (alive) notify(error.message);
      });
    loadOrders()
      .then((records) => { if (alive) setOrders(records); })
      .catch((error) => {
        console.error("Live order data could not be loaded:", error);
        if (alive) notify(error.message);
      });
    loadNotifications()
      .then((rows) => { if (alive) setAllNotifications(rows); })
      .catch((error) => {
        console.error("Live notifications could not be loaded:", error);
        if (alive) notify(error.message);
      });
    return () => { alive = false; };
  }, [user?.id, user?.role]);

  useEffect(() => {
    if (!demoMode) return;
    localStorage.setItem(workspaceKey, JSON.stringify({
      enquiry,
      orders,
      tickets,
      followups,
      meetings,
      discussions,
      notifications: allNotifications,
    }));
  }, [enquiry, orders, tickets, followups, meetings, discussions, allNotifications]);

  async function login(email, password) {
    if (demoMode) {
      const account = accounts[email.toLowerCase()];
      if (account && password === "demo123") {
        setUser(account);
        sessionStorage.setItem("mis-user", JSON.stringify(account));
        return account;
      }
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    const account = await (async () => {
      const { data: profile, error: profileError } = await supabase
        .from("profiles").select("*").eq("id", data.user.id).maybeSingle();
      if (profileError) throw profileError;
      if (!profile || profile.is_active === false || !["client", "employee", "admin"].includes(profile.role)) {
        await supabase.auth.signOut();
        throw new Error("No active MIS profile is linked to this login. Ask an administrator to set up the account.");
      }
      return { id: data.user.id, email: data.user.email, name: profile.full_name || profile.name || data.user.user_metadata?.full_name || data.user.email, role: profile.role, dealerId: profile.dealer_id || null };
    })();
    setUser(account);
    setAuthReady(true);
    return account;
  }

  async function logout() {
    setUser(null);
    sessionStorage.removeItem("mis-user");
    if (!demoMode || !accounts[user?.email]?.id) {
      const { error } = await supabase.auth.signOut();
      if (error) console.error("Supabase sign out failed:", error);
    }
  }

  function notify(message) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  }

  async function refreshNotifications() {
    try {
      setAllNotifications(await loadNotifications());
    } catch (error) {
      console.error("Live notifications could not be refreshed:", error);
    }
  }

  const refreshDirectory = useCallback(async () => {
    if (demoMode) return { products: catalogProducts, dealers: dealerRecords };
    const directory = await loadDirectory();
    setCatalogProducts(directory.products);
    setDealerRecords(directory.dealers);
    return directory;
  }, [demoMode, catalogProducts, dealerRecords]);

  async function addDealer(values) {
    if (user?.role !== "admin") throw new Error("Only an administrator can create a dealer record.");
    const dealer = await insertMISDealer(values);
    setDealerRecords((current) => [...current, dealer]);
    notify(`${dealer.name} added to the dealer directory.`);
    return dealer;
  }

  function addToEnquiry(productId, quantity = 1, applicationNote = "") {
    const product = catalogProducts.find((item) => item.id === productId);
    const normalizedQuantity = Number(quantity);
    if (user?.role !== "client" || !product?.active || !Number.isInteger(normalizedQuantity) || normalizedQuantity < 1) {
      throw new Error("Choose an active product and a valid whole-number quantity.");
    }
    setEnquiry((current) => {
      const existing = current.find((item) => item.productId === productId);
      return existing
        ? current.map((item) => item.productId === productId ? { ...item, quantity: item.quantity + normalizedQuantity, applicationNote: applicationNote || item.applicationNote } : item)
        : [...current, { productId, quantity: normalizedQuantity, applicationNote }];
    });
    notify(`${product.name} added to your enquiry.`);
  }

  async function submitRequest(items, dealerId = user?.dealerId, source = "Dealer request", overallNote = "") {
    if (!user || !["client", "employee", "admin"].includes(user.role)) throw new Error("Authentication is required.");
    if (user.role === "client" && dealerId !== user.dealerId) throw new Error("A dealer can only submit its own request.");
    if (!dealerId || !items.length) throw new Error("A dealer and at least one product are required.");
    const normalizedItems = items.map((item) => {
      const product = catalogProducts.find((entry) => entry.id === item.productId && entry.active);
      const quantity = Number(item.quantity);
      if (!product || !Number.isInteger(quantity) || quantity < 1) throw new Error("Every request line needs an active product and a positive whole-number quantity.");
      return { product, quantity, applicationNote: item.applicationNote?.trim() || "" };
    });
    const orderId = crypto.randomUUID();
    const order = {
      id: orderId, code: nextCode(orders, "REQ", 192), dealerId, source,
      date: today(), recordType: "Request", status: "Request submitted", paymentStatus: "Not applicable until confirmation",
      shipments: [], dealerNote: overallNote.trim(), createdBy: user.id,
      commercial: { stage: "Awaiting review", approval: "Not submitted", updatedBy: user.name, updatedAt: timestamp(), notes: [] },
      updates: ["Your request has been submitted. Our team will review your requirements and follow up."],
      items: normalizedItems.map(({ product, quantity, applicationNote }, index) => {
        return { id: `${orderId}-${product.id}-${index}`, productId: product.id, reference: product.reference, name: product.name, series: product.series, quantity, applicationNote };
      }),
    };
    if (!demoMode) {
      const submittedOrderId = await submitOrderRequest({
        dealerId,
        dealerNote: order.dealerNote,
        items: normalizedItems.map(({ product, quantity, applicationNote }) => ({
          productId: product.id,
          quantity,
          applicationNote,
        })),
      });
      const refreshed = await loadOrders();
      setOrders(refreshed);
      await refreshNotifications();
      const createdOrder = refreshed.find((item) => item.id === submittedOrderId);
      if (!createdOrder) throw new Error("The request was submitted, but it could not be reloaded. Refresh the order list before trying again.");
      if (source === "Dealer request") setEnquiry([]);
      notify(`${createdOrder.code} created successfully.`);
      return createdOrder;
    }
    setOrders((current) => [order, ...current]);
    if (source === "Dealer request") setEnquiry([]);
    createNotification({
      audience: "internal",
      title: `New request ${order.code} requires review`,
      type: "Request",
      path: `/internal/orders/${order.id}`,
    });
    notify(`${order.code} created successfully.`);
    return order;
  }

  async function approveCommercialTerms(orderId, note) {
    if (!["employee", "admin"].includes(user?.role)) throw new Error("Only internal users can approve commercial terms.");
    const order = orders.find((item) => item.id === orderId);
    if (!order || order.recordType !== "Request" || order.convertedOrderId) throw new Error("Only an unconverted request can be approved.");
    if (!demoMode) {
      await approveOrderRequest(orderId, note);
      setOrders(await loadOrders());
      notify("Commercial approval recorded.");
      return;
    }
    setOrders((current) => current.map((item) => item.id === orderId ? {
      ...item,
      status: "Commercial terms approved internally",
      commercial: {
        ...item.commercial,
        stage: "Terms approved",
        approval: "Approved",
        updatedBy: user.name,
        updatedAt: timestamp(),
        notes: [...item.commercial.notes, note.trim() || "Terms approved by authorized reviewer."],
      },
    } : item));
    notify("Commercial approval recorded.");
  }

  async function convertRequestToOrder(requestId) {
    if (!["employee", "admin"].includes(user?.role)) throw new Error("Only internal users can convert requests.");
    const request = orders.find((item) => item.id === requestId);
    if (!request || request.recordType !== "Request" || request.commercial.approval !== "Approved") throw new Error("The request must have approved commercial terms.");
    if (request.convertedOrderId) return orders.find((item) => item.id === request.convertedOrderId);
    if (!demoMode) {
      const newOrderId = await convertOrderRequest(requestId);
      const refreshed = await loadOrders();
      setOrders(refreshed);
      await refreshNotifications();
      const confirmedOrder = refreshed.find((item) => item.id === newOrderId);
      if (!confirmedOrder) throw new Error("The request was converted, but the confirmed order could not be reloaded. Refresh the order list before trying again.");
      notify("Request converted to a confirmed order.");
      return confirmedOrder;
    }
    const orderId = crypto.randomUUID();
    const order = {
      ...request,
      id: orderId,
      code: nextCode(orders, "ORD", 185),
      date: today(),
      recordType: "Confirmed order",
      status: "Processing and fulfilment",
      paymentStatus: "Payment schedule pending",
      originatingRequestId: request.id,
      originatingRequestCode: request.code,
      convertedOrderId: undefined,
      convertedAt: timestamp(),
      convertedBy: user.id,
      commercial: {
        ...request.commercial,
        stage: "Converted to order",
        updatedBy: user.name,
        updatedAt: timestamp(),
        notes: [...request.commercial.notes, "Approved request converted to a confirmed order."],
      },
      updates: [...request.updates, "Your request has been approved and converted to a confirmed order."],
      shipments: [],
    };
    setOrders((current) => [
      order,
      ...current.map((item) => item.id === requestId ? {
        ...item,
        status: "Converted to confirmed order",
        convertedOrderId: order.id,
      } : item),
    ]);
    createNotification({
      audience: "client",
      dealerId: request.dealerId,
      title: `${request.code} converted to confirmed order ${order.code}`,
      type: "Order",
      path: `/client/orders/${order.id}`,
    });
    notify("Request converted to a confirmed order.");
    return order;
  }

  async function addShipment(orderId, values) {
    if (!["employee", "admin"].includes(user?.role)) throw new Error("Only internal users can create shipments.");
    const order = orders.find((item) => item.id === orderId);
    if (!order || order.recordType !== "Confirmed order") throw new Error("Shipments require a confirmed order.");
    if (!values.code.trim() || !values.estimatedDispatch || !values.estimatedDelivery) throw new Error("Shipment number and estimated dates are required.");
    if (values.estimatedDelivery < values.estimatedDispatch) throw new Error("Estimated delivery cannot be before dispatch.");
    if (orders.some((item) => item.shipments.some((shipment) => shipment.code.toLowerCase() === values.code.trim().toLowerCase()))) throw new Error("Shipment number already exists.");
    const shipmentLines = (values.items || []).filter((item) => Number(item.quantity) > 0).map((item) => ({
      orderItemId: item.orderItemId,
      quantity: Number(item.quantity),
    }));
    if (!shipmentLines.length || shipmentLines.some((item) => !Number.isInteger(item.quantity) || item.quantity < 1)) {
      throw new Error("Allocate a positive whole-number quantity from at least one order line.");
    }
    if (!demoMode) {
      const shipmentId = await createOrderShipment({ ...values, orderId, items: shipmentLines });
      const refreshed = await loadOrders();
      setOrders(refreshed);
      await refreshNotifications();
      const created = refreshed.find((item) => item.id === orderId)?.shipments.find((item) => item.id === shipmentId);
      if (!created) throw new Error("The shipment was created, but it could not be reloaded. Refresh this order before continuing.");
      notify(`${created.code} added successfully.`);
      return created;
    }
    const allocatedLines = shipmentLines.map((line) => {
      const orderLine = order.items.find((item) => item.id === line.orderItemId);
      return { ...line, productId: orderLine?.productId, name: orderLine?.name };
    });
    const shipment = {
      id: crypto.randomUUID(),
      code: values.code.trim(),
      status: values.status,
      items: allocatedLines.map((item) => `${item.name} × ${item.quantity}`).join(", "),
      lines: allocatedLines,
      estimatedDispatch: values.estimatedDispatch,
      estimatedDelivery: values.estimatedDelivery,
      actualDispatch: values.status === "Preparing" ? null : today(),
      actualDelivery: null,
      carrier: null,
      updatedAt: timestamp(),
      updatedBy: user.id,
    };
    setOrders((current) => current.map((item) => item.id === orderId ? {
      ...item,
      status: values.status === "In transit" ? "Partially shipped" : item.status,
      shipments: [...item.shipments, shipment],
      updates: [`Shipment ${shipment.code} added with status ${shipment.status}.`, ...item.updates],
    } : item));
    createNotification({
      audience: "client",
      dealerId: order.dealerId,
      title: `Shipment ${shipment.code} added to ${order.code}`,
      type: "Shipment",
      path: `/client/orders/${order.id}`,
    });
    notify(`${shipment.code} added successfully.`);
    return shipment;
  }

  async function advanceShipment(orderId, shipmentId) {
    if (!["employee", "admin"].includes(user?.role)) throw new Error("Only internal users can update shipments.");
    const order = orders.find((item) => item.id === orderId);
    const shipment = order?.shipments.find((item) => item.id === shipmentId);
    if (!order || !shipment) throw new Error("Shipment not found.");
    if (!demoMode) {
      const nextStatus = await advanceOrderShipment(orderId, shipmentId, shipment.status);
      setOrders(await loadOrders());
      await refreshNotifications();
      notify(`${shipment.code} moved to ${nextStatus}.`);
      return;
    }
    const transitions = {
      Preparing: "Dispatched",
      Dispatched: "In transit",
      "In transit": "Delivered",
    };
    const nextStatus = transitions[shipment.status];
    if (!nextStatus) throw new Error("This shipment has no further milestone.");
    const milestoneDate = today();
    const updatedShipment = {
      ...shipment,
      status: nextStatus,
      actualDispatch: nextStatus === "Dispatched" ? milestoneDate : shipment.actualDispatch,
      actualDelivery: nextStatus === "Delivered" ? milestoneDate : shipment.actualDelivery,
      updatedAt: timestamp(),
      updatedBy: user.id,
    };
    const updatedShipments = order.shipments.map((item) => item.id === shipmentId ? updatedShipment : item);
    const orderStatus = updatedShipments.every((item) => item.status === "Delivered")
      ? "Delivered"
      : updatedShipments.some((item) => ["Dispatched", "In transit", "Delivered"].includes(item.status))
        ? "Partially shipped"
        : order.status;
    setOrders((current) => current.map((item) => item.id === orderId ? {
      ...item,
      status: orderStatus,
      shipments: updatedShipments,
      updates: [`Shipment ${shipment.code} moved to ${nextStatus}.`, ...item.updates],
    } : item));
    createNotification({
      audience: "client",
      dealerId: order.dealerId,
      title: `Shipment ${shipment.code} is ${nextStatus.toLowerCase()}`,
      type: "Shipment",
      path: `/client/orders/${order.id}`,
    });
    notify(`${shipment.code} moved to ${nextStatus}.`);
  }

  function createTicket(values) {
    if (!demoMode) throw new Error("Warranty case submission is not connected to Supabase yet. The demo workflow remains available in demo mode.");
    if (user?.role !== "client" || !user.dealerId) throw new Error("Only a signed-in dealer can submit a warranty ticket.");
    const product = catalogProducts.find((item) => item.id === values.productId);
    const relatedOrder = values.orderId ? orders.find((item) => item.id === values.orderId && item.dealerId === user.dealerId && item.recordType === "Confirmed order") : null;
    if (!product || !values.category || values.description.trim().length < 12) throw new Error("Valid product, category, and issue details are required.");
    if (values.orderId && !relatedOrder) throw new Error("Select a confirmed order belonging to your dealer account.");
    if (relatedOrder && !relatedOrder.items.some((item) => item.productId === product.id)) throw new Error("The selected product is not part of that order.");
    const ticket = {
      id: crypto.randomUUID(), code: nextCode(tickets, "WAR", 43), dealerId: user.dealerId,
      date: today(), status: "Submitted", eligibility: "Pending", reason: "Awaiting review.", approver: null,
      approverId: null, decisionAt: null, decisionHistory: [],
      clientUpdates: ["Ticket received. Our service team will review it."], internalUpdates: [], ...values,
    };
    setTickets((current) => [ticket, ...current]);
    createNotification({
      audience: "internal",
      title: `Warranty ticket ${ticket.code} requires review`,
      type: "Warranty",
      path: `/internal/warranty/${ticket.id}`,
    });
    notify(`${ticket.code} submitted successfully.`);
    return ticket;
  }

  function decideWarranty(ticketId, decision, reason) {
    if (!demoMode) throw new Error("Warranty review is not connected to Supabase yet. The demo workflow remains available in demo mode.");
    if (!["employee", "admin"].includes(user?.role)) throw new Error("Only internal users can decide warranty eligibility.");
    if (!["Eligible", "Not eligible", "More information required"].includes(decision) || reason.trim().length < 12) throw new Error("A valid decision and reason are required.");
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket) throw new Error("Warranty ticket not found.");
    const decidedAt = timestamp();
    const historyEntry = { id: crypto.randomUUID(), decision, reason: reason.trim(), approverId: user.id, approver: user.name, decidedAt };
    setTickets((current) => current.map((item) => item.id === ticketId ? {
      ...item,
      eligibility: decision,
      status: decision === "More information required" ? "Information required" : "Eligibility decided",
      reason: reason.trim(),
      approver: user.name,
      approverId: user.id,
      decisionAt: decidedAt,
      decisionHistory: [...(item.decisionHistory || []), historyEntry],
      clientUpdates: [`Eligibility decision: ${decision}.`, ...item.clientUpdates],
      internalUpdates: [`${decision} recorded by ${user.name} on ${decidedAt}.`, ...item.internalUpdates],
    } : item));
    createNotification({
      audience: "client",
      dealerId: ticket.dealerId,
      title: `Warranty ticket ${ticket.code}: ${decision}`,
      type: "Warranty",
      path: `/client/warranty/${ticket.id}`,
    });
    notify("Warranty decision recorded with authenticated demo identity and timestamp.");
  }

  function createMeeting(values) {
    if (!demoMode) throw new Error("Meeting records are not connected to Supabase yet. The demo workflow remains available in demo mode.");
    if (!["employee", "admin"].includes(user?.role)) throw new Error("Only internal users can record meetings.");
    if (!values.dealerId || !values.date || !values.summary.trim() || !values.attendees.trim()) throw new Error("Dealer, date, attendees, and summary are required.");
    const meeting = { id: crypto.randomUUID(), ...values, date: values.date.slice(0, 10), summary: values.summary.trim(), attendees: values.attendees.trim(), next: values.next.trim(), createdBy: user.id };
    setMeetings((current) => [meeting, ...current]);
    notify("Meeting recorded.");
    return meeting;
  }

  function sendDiscussionMessage(discussionId, text) {
    if (!demoMode) {
      notify("Internal discussions are not connected to Supabase yet.");
      return;
    }
    if (!["employee", "admin"].includes(user?.role)) throw new Error("Only internal users can post messages.");
    if (!text.trim()) return;
    const message = { id: crypto.randomUUID(), authorId: user.id, author: user.name, time: timestamp(), text: text.trim() };
    setDiscussions((current) => current.map((discussion) => discussion.id === discussionId ? { ...discussion, messages: [...discussion.messages, message] } : discussion));
  }

  function createNotification(notification) {
    setAllNotifications((current) => [{
      id: crypto.randomUUID(),
      time: "Just now",
      read: false,
      ...notification,
    }, ...current]);
  }

  async function setNotificationRead(notificationId, read) {
    if (!demoMode) {
      try {
        await updateNotificationRead(notificationId, read);
        setAllNotifications(await loadNotifications());
      } catch (error) {
        notify(error.message);
      }
      return;
    }
    setAllNotifications((current) => current.map((item) => item.id === notificationId ? { ...item, read } : item));
  }

  async function markAllNotificationsRead() {
    if (!demoMode) {
      try {
        await markNotificationsRead(notifications.map((item) => item.id));
        setAllNotifications(await loadNotifications());
      } catch (error) {
        notify(error.message);
      }
      return;
    }
    setAllNotifications((current) => current.map((item) => {
      const visible = user?.role === "client" ? item.audience === "client" && item.dealerId === user.dealerId : item.audience === "internal";
      return visible ? { ...item, read: true } : item;
    }));
  }

  function resetDemoWorkspace() {
    localStorage.removeItem(workspaceKey);
    window.location.reload();
  }

  const visibleOrders = user?.role === "client" ? orders.filter((item) => item.dealerId === user.dealerId).map(clientSafeOrder) : orders;
  const visibleTickets = user?.role === "client" ? tickets.filter((item) => item.dealerId === user.dealerId).map(clientSafeTicket) : tickets;
  const notifications = allNotifications.filter((item) => user?.role === "client"
    ? item.audience === "client" && item.dealerId === user.dealerId
    : item.audience === "internal");

  const value = useMemo(() => ({
    user, authReady, demoMode, products: catalogProducts, dealers: dealerRecords, enquiry, orders: visibleOrders, tickets: visibleTickets, followups, meetings, discussions, notifications, toast,
    login, logout, addToEnquiry, setEnquiry, submitRequest, approveCommercialTerms, convertRequestToOrder,
    addShipment, advanceShipment, createTicket, decideWarranty, createMeeting, sendDiscussionMessage, setFollowups,
    setNotificationRead, markAllNotificationsRead, resetDemoWorkspace, notify, refreshDirectory, addDealer,
  }), [user, authReady, demoMode, catalogProducts, dealerRecords, enquiry, visibleOrders, visibleTickets, followups, meetings, discussions, notifications, toast, refreshDirectory]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within AppProvider.");
  }
  return context;
}
