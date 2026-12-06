import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  advanceOrderShipment,
  addTeamsConversationMember as addTeamsConversationMemberInRepository,
  addTeamsProjectMember as addTeamsProjectMemberInRepository,
  approveOrderRequest,
  convertOrderRequest,
  createTeamsConversation as createTeamsConversationInRepository,
  createTeamsProject as createTeamsProjectInRepository,
  createOrderShipment,
  insertDiscussionMessage,
  insertFollowup,
  insertMISDealer,
  insertMeeting,
  insertWarrantyTicket,
  loadDirectory,
  loadFollowups,
  loadMISUsers,
  loadMeetings,
  loadNotifications,
  loadOrders,
  loadTeamsConversations,
  loadTeamsEligibleMembers,
  loadTeamsMessages,
  loadTeamsProjectMembers,
  loadTeamsProjects,
  loadWarrantyTickets,
  markNotificationsRead,
  reviewWarrantyTicket,
  submitOrderRequest,
  updateNotificationRead,
  updateFollowupStatus as updateFollowupStatusInRepository,
  deleteTeamsConversation as deleteTeamsConversationInRepository,
  deleteTeamsProject as deleteTeamsProjectInRepository,
  removeTeamsConversationMember as removeTeamsConversationMemberInRepository,
  removeTeamsProjectMember as removeTeamsProjectMemberInRepository,
  renameTeamsConversation as renameTeamsConversationInRepository,
  renameTeamsProject as renameTeamsProjectInRepository,
} from "../lib/misRepository";
import {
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

const demoEmployeeProfiles = Object.values(accounts)
  .filter((account) => account.role === "employee")
  .map((account) => ({ id: account.id, full_name: account.name, role: account.role, is_active: true }));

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
  const { internalUpdates, decisionHistory, warrantyUpdates, ...safeTicket } = ticket;
  return {
    ...safeTicket,
    warrantyUpdates: warrantyUpdates?.filter((update) => update.visibility === "client"),
  };
}

export function AppProvider({ children }) {
  const [authReady, setAuthReady] = useState(false);
  const restored = useMemo(() => demoMode ? loadWorkspace() : {}, []);
  const [user, setUser] = useState(null);
  const [enquiry, setEnquiry] = useState(demoMode ? restored.enquiry || [] : []);
  const [orders, setOrders] = useState(demoMode ? restored.orders || initialOrders : []);
  const [tickets, setTickets] = useState(demoMode ? restored.tickets || initialTickets : []);
  const [followups, setFollowups] = useState(demoMode ? restored.followups || initialFollowups : []);
  const [eligibleEmployees, setEligibleEmployees] = useState(demoMode ? demoEmployeeProfiles : []);
  const [eligibleEmployeesLoading, setEligibleEmployeesLoading] = useState(false);
  const [meetings, setMeetings] = useState(demoMode ? restored.meetings || initialMeetings : []);
  const [teamsProjects, setTeamsProjects] = useState([]);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [teamsError, setTeamsError] = useState("");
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
      setEligibleEmployees([]);
      setEligibleEmployeesLoading(false);
      setMeetings([]);
      setAllNotifications([]);
      return;
    }
    let alive = true;
    setCatalogProducts([]);
    setDealerRecords([]);
    setOrders([]);
    setTickets([]);
    setFollowups([]);
    setEligibleEmployees([]);
    setEligibleEmployeesLoading(user.role === "admin");
    setMeetings([]);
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
    loadWarrantyTickets()
      .then((records) => { if (alive) setTickets(records); })
      .catch((error) => {
        console.error("Live warranty data could not be loaded:", error);
        if (alive) notify(error.message);
      });
    loadMeetings()
      .then((records) => { if (alive) setMeetings(records); })
      .catch((error) => {
        console.error("Live meeting data could not be loaded:", error);
        if (alive) notify(error.message);
      });
    loadFollowups()
      .then((records) => { if (alive) setFollowups(records); })
      .catch((error) => {
        console.error("Live follow-up data could not be loaded:", error);
        if (alive) notify(error.message);
      });
    if (user.role === "employee") {
      setEligibleEmployees([{
        id: user.id,
        full_name: user.name,
        role: user.role,
        is_active: true,
      }]);
    } else if (user.role === "admin") {
      loadMISUsers()
        .then((profiles) => {
          if (alive) {
            setEligibleEmployees(profiles.filter((profile) => profile.role === "employee" && profile.is_active === true));
          }
        })
        .catch((error) => {
          console.error("Eligible employee profiles could not be loaded:", error);
          if (alive) notify(error.message);
        })
        .finally(() => {
          if (alive) setEligibleEmployeesLoading(false);
        });
    } else {
      setEligibleEmployeesLoading(false);
    }
    loadNotifications()
      .then((rows) => { if (alive) setAllNotifications(rows); })
      .catch((error) => {
        console.error("Live notifications could not be loaded:", error);
        if (alive) notify(error.message);
      });
    return () => { alive = false; };
  }, [user?.id, user?.role]);

  useEffect(() => {
    let alive = true;
    setTeamsProjects([]);
    setTeamsLoading(false);
    if (demoMode) {
      setTeamsError(user && ["employee", "admin"].includes(user.role)
        ? "Project Teams requires a live Supabase account. Demo accounts do not have database access."
        : "");
      return () => { alive = false; };
    }
    if (!user || !["employee", "admin"].includes(user.role)) {
      setTeamsError("");
      return () => { alive = false; };
    }
    setTeamsError("");
    setTeamsLoading(true);
    loadTeamsProjects()
      .then((projects) => { if (alive) setTeamsProjects(projects); })
      .catch((error) => {
        console.error("Live Teams projects could not be loaded:", error);
        if (alive) setTeamsError(error.message);
      })
      .finally(() => { if (alive) setTeamsLoading(false); });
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
      notifications: allNotifications,
    }));
  }, [enquiry, orders, tickets, followups, meetings, allNotifications]);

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

  const ensureTeamsAvailable = useCallback(() => {
    if (demoMode) {
      throw new Error("Project Teams requires a live Supabase account. Demo accounts do not have database access.");
    }
    if (!user || !["employee", "admin"].includes(user.role)) {
      throw new Error("An authenticated internal account is required to use Project Teams.");
    }
  }, [user?.id, user?.role]);

  const refreshTeamsProjects = useCallback(async () => {
    ensureTeamsAvailable();
    try {
      const projects = await loadTeamsProjects();
      setTeamsProjects(projects);
      setTeamsError("");
      return projects;
    } catch (error) {
      setTeamsError(error.message);
      throw error;
    }
  }, [ensureTeamsAvailable]);

  const loadTeamsProjectMembersAction = useCallback((projectId) => {
    ensureTeamsAvailable();
    return loadTeamsProjectMembers(projectId);
  }, [ensureTeamsAvailable]);

  const loadTeamsEligibleMembersAction = useCallback((projectId) => {
    ensureTeamsAvailable();
    return loadTeamsEligibleMembers(projectId);
  }, [ensureTeamsAvailable]);

  const loadTeamsConversationsAction = useCallback((projectId) => {
    ensureTeamsAvailable();
    return loadTeamsConversations(projectId);
  }, [ensureTeamsAvailable]);

  const loadTeamsMessagesAction = useCallback((discussionId) => {
    ensureTeamsAvailable();
    return loadTeamsMessages(discussionId);
  }, [ensureTeamsAvailable]);

  const createTeamsProjectAction = useCallback(async (name) => {
    ensureTeamsAvailable();
    const project = await createTeamsProjectInRepository(name);
    setTeamsProjects((current) => current.some((item) => item.id === project.id)
      ? current
      : [...current, project].sort((first, second) => first.name.localeCompare(second.name)));
    try {
      await refreshTeamsProjects();
    } catch (error) {
      console.error("Teams project was created but the project list could not be refreshed:", error);
    }
    return project;
  }, [ensureTeamsAvailable, refreshTeamsProjects]);

  const renameTeamsProjectAction = useCallback(async (projectId, name) => {
    ensureTeamsAvailable();
    const project = await renameTeamsProjectInRepository(projectId, name);
    setTeamsProjects((current) => current.map((item) => item.id === project.id
      ? { ...item, ...project, memberIds: item.memberIds }
      : item));
    return project;
  }, [ensureTeamsAvailable]);

  const deleteTeamsProjectAction = useCallback(async (projectId) => {
    ensureTeamsAvailable();
    await deleteTeamsProjectInRepository(projectId);
    setTeamsProjects((current) => current.filter((project) => project.id !== projectId));
    try {
      await refreshTeamsProjects();
    } catch (error) {
      console.error("Teams project was deleted but the project list could not be refreshed:", error);
    }
  }, [ensureTeamsAvailable, refreshTeamsProjects]);

  const addTeamsProjectMemberAction = useCallback(async (projectId, profileId) => {
    ensureTeamsAvailable();
    await addTeamsProjectMemberInRepository(projectId, profileId);
    setTeamsProjects((current) => current.map((project) => project.id === projectId
      ? { ...project, memberIds: [...new Set([...project.memberIds, profileId])] }
      : project));
  }, [ensureTeamsAvailable]);

  const removeTeamsProjectMemberAction = useCallback(async (projectId, profileId) => {
    ensureTeamsAvailable();
    await removeTeamsProjectMemberInRepository(projectId, profileId);
    setTeamsProjects((current) => current.map((project) => project.id === projectId
      ? { ...project, memberIds: project.memberIds.filter((id) => id !== profileId) }
      : project));
  }, [ensureTeamsAvailable]);

  const createTeamsConversationAction = useCallback((projectId, title, purpose) => {
    ensureTeamsAvailable();
    return createTeamsConversationInRepository(projectId, title, purpose);
  }, [ensureTeamsAvailable]);

  const renameTeamsConversationAction = useCallback((discussionId, title, purpose) => {
    ensureTeamsAvailable();
    return renameTeamsConversationInRepository(discussionId, title, purpose);
  }, [ensureTeamsAvailable]);

  const deleteTeamsConversationAction = useCallback((discussionId) => {
    ensureTeamsAvailable();
    return deleteTeamsConversationInRepository(discussionId);
  }, [ensureTeamsAvailable]);

  const addTeamsConversationMemberAction = useCallback((discussionId, profileId) => {
    ensureTeamsAvailable();
    return addTeamsConversationMemberInRepository(discussionId, profileId);
  }, [ensureTeamsAvailable]);

  const removeTeamsConversationMemberAction = useCallback((discussionId, profileId) => {
    ensureTeamsAvailable();
    return removeTeamsConversationMemberInRepository(discussionId, profileId);
  }, [ensureTeamsAvailable]);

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

  async function updateFollowupStatus(id, status) {
    if (demoMode) {
      setFollowups((current) => current.map((item) => item.id === id ? { ...item, status } : item));
      notify(status === "Completed" ? "Follow-up marked complete." : "Follow-up status updated.");
      return;
    }

    const updated = await updateFollowupStatusInRepository(id, status);
    let refreshError;
    const applyUpdatedFollowup = (current) => current.some((item) => item.id === updated.id)
      ? current.map((item) => item.id === updated.id ? updated : item)
      : [...current, updated];
    try {
      const refreshed = await loadFollowups();
      if (refreshed.some((item) => item.id === updated.id)) {
        setFollowups(refreshed);
      } else {
        refreshError = new Error("The updated follow-up was not returned by the follow-up list.");
        setFollowups(applyUpdatedFollowup);
      }
    } catch (error) {
      console.error("Follow-up was updated but the list could not be refreshed:", error);
      refreshError = error;
      setFollowups(applyUpdatedFollowup);
    }
    notify(refreshError
      ? `Follow-up status was saved, but the list could not be refreshed: ${refreshError.message}`
      : status === "Completed" ? "Follow-up marked complete." : "Follow-up status updated.");
    return updated;
  }

  async function createFollowup(values) {
    if (!["employee", "admin"].includes(user?.role)) {
      throw new Error("Only internal users can create follow-ups.");
    }
    const title = typeof values.title === "string" ? values.title.trim() : "";
    const dealerId = typeof values.dealerId === "string" ? values.dealerId.trim() : "";
    const dueDate = typeof values.dueDate === "string" ? values.dueDate.trim() : "";
    if (!title || !dealerId || !dueDate) {
      throw new Error("Title, dealer, assigned employee, and due date are required.");
    }
    if (!dealerRecords.some((dealer) => dealer.id === dealerId)) {
      throw new Error("Select an existing dealer.");
    }

    const ownerId = user.role === "employee" ? user.id : values.ownerId;
    const owner = user.role === "employee"
      ? { id: user.id, full_name: user.name, role: "employee", is_active: true }
      : eligibleEmployees.find((employee) => employee.id === ownerId);
    if (!owner || owner.is_active !== true || owner.role !== "employee") {
      throw new Error("Choose an active employee to assign this follow-up.");
    }
    const ownerName = owner.full_name;
    const followupValues = { title, dealerId, ownerId, ownerName, dueDate };

    if (demoMode) {
      const created = {
        id: crypto.randomUUID(),
        ...followupValues,
        owner: ownerName,
        status: "Open",
      };
      setFollowups((current) => [created, ...current]);
      notify("Follow-up created.");
      return created;
    }

    const created = await insertFollowup(followupValues);
    let refreshError;
    const applyCreatedFollowup = (current) => [created, ...current.filter((item) => item.id !== created.id)];
    try {
      const refreshed = await loadFollowups();
      if (refreshed.some((item) => item.id === created.id)) {
        setFollowups(refreshed);
      } else {
        refreshError = new Error("The new follow-up was not returned by the follow-up list.");
        setFollowups(applyCreatedFollowup);
      }
    } catch (error) {
      console.error("Follow-up was created but the list could not be refreshed:", error);
      refreshError = error;
      setFollowups(applyCreatedFollowup);
    }
    notify(refreshError
      ? `Follow-up was created, but the list could not be refreshed: ${refreshError.message}`
      : "Follow-up created.");
    return created;
  }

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

  async function createTicket(values) {
    if (user?.role !== "client" || !user.dealerId) throw new Error("Only a signed-in dealer can submit a warranty ticket.");
    if (!demoMode) {
      const created = await insertWarrantyTicket(values);
      let refreshError;
      try {
        const refreshed = await loadWarrantyTickets();
        const ticket = refreshed.find((item) => item.id === created.id);
        if (ticket) {
          setTickets(refreshed);
        } else {
          refreshError = new Error("The new ticket was not returned by the warranty list.");
          setTickets((current) => [created, ...current.filter((item) => item.id !== created.id)]);
        }
      } catch (error) {
        console.error("Warranty ticket was submitted but the list could not be refreshed:", error);
        refreshError = error;
        setTickets((current) => [created, ...current.filter((item) => item.id !== created.id)]);
      }
      notify(refreshError
        ? `Ticket ${created.code} was submitted, but the warranty list could not be refreshed: ${refreshError.message}`
        : `${created.code} submitted successfully.`);
      return created;
    }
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

  async function decideWarranty(ticketId, decision, reason) {
    if (!["employee", "admin"].includes(user?.role)) throw new Error("Only internal users can decide warranty eligibility.");
    if (!demoMode) {
      const ticket = tickets.find((item) => item.id === ticketId);
      if (!ticket) throw new Error("Warranty ticket not found.");
      const reviewed = await reviewWarrantyTicket(ticketId, decision, reason);
      let refreshError;
      try {
        const refreshed = await loadWarrantyTickets();
        const refreshedTicket = refreshed.find((item) => item.id === ticketId);
        if (refreshedTicket) {
          setTickets(refreshed);
        } else {
          refreshError = new Error("The reviewed ticket was not returned by the warranty list.");
          setTickets((current) => current.map((item) => item.id === ticketId ? reviewed : item));
        }
      } catch (error) {
        console.error("Warranty review was saved but the list could not be refreshed:", error);
        refreshError = error;
        setTickets((current) => current.map((item) => item.id === ticketId ? reviewed : item));
      }
      notify(refreshError
        ? `The warranty review was saved, but the warranty list could not be refreshed: ${refreshError.message}`
        : "Warranty decision recorded.");
      return reviewed;
    }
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

  async function createMeeting(values) {
    if (!demoMode) {
      const created = await insertMeeting(values);
      let refreshError;
      try {
        const refreshed = await loadMeetings();
        if (refreshed.some((item) => item.id === created.id)) {
          setMeetings(refreshed);
        } else {
          refreshError = new Error("The new meeting was not returned by the meeting list.");
          setMeetings((current) => [created, ...current.filter((item) => item.id !== created.id)]);
        }
      } catch (error) {
        console.error("Meeting was recorded but the list could not be refreshed:", error);
        refreshError = error;
        setMeetings((current) => [created, ...current.filter((item) => item.id !== created.id)]);
      }
      notify(refreshError
        ? `The meeting was recorded, but the meeting list could not be refreshed: ${refreshError.message}`
        : "Meeting recorded.");
      return created;
    }
    if (!["employee", "admin"].includes(user?.role)) throw new Error("Only internal users can record meetings.");
    if (!values.dealerId || !values.date || !values.summary.trim() || !values.attendees.trim()) throw new Error("Dealer, date, attendees, and summary are required.");
    const meeting = { id: crypto.randomUUID(), ...values, date: values.date.slice(0, 10), summary: values.summary.trim(), attendees: values.attendees.trim(), next: values.next.trim(), createdBy: user.id };
    setMeetings((current) => [meeting, ...current]);
    notify("Meeting recorded.");
    return meeting;
  }

  const sendTeamsMessage = useCallback((discussionId, text) => {
    ensureTeamsAvailable();
    return insertDiscussionMessage(discussionId, text);
  }, [ensureTeamsAvailable]);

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
    user, authReady, demoMode, products: catalogProducts, dealers: dealerRecords, eligibleEmployees, eligibleEmployeesLoading, enquiry, orders: visibleOrders, tickets: visibleTickets, followups, meetings, teamsProjects, teamsLoading, teamsError, notifications, toast,
    login, logout, addToEnquiry, setEnquiry, submitRequest, approveCommercialTerms, convertRequestToOrder,
    addShipment, advanceShipment, createTicket, decideWarranty, createMeeting, updateFollowupStatus, createFollowup,
    refreshTeamsProjects, loadTeamsProjectMembers: loadTeamsProjectMembersAction, loadTeamsEligibleMembers: loadTeamsEligibleMembersAction,
    loadTeamsConversations: loadTeamsConversationsAction, loadTeamsMessages: loadTeamsMessagesAction,
    createTeamsProject: createTeamsProjectAction, renameTeamsProject: renameTeamsProjectAction, deleteTeamsProject: deleteTeamsProjectAction,
    addTeamsProjectMember: addTeamsProjectMemberAction, removeTeamsProjectMember: removeTeamsProjectMemberAction,
    createTeamsConversation: createTeamsConversationAction, renameTeamsConversation: renameTeamsConversationAction, deleteTeamsConversation: deleteTeamsConversationAction,
    addTeamsConversationMember: addTeamsConversationMemberAction,
    removeTeamsConversationMember: removeTeamsConversationMemberAction, sendTeamsMessage,
    setNotificationRead, markAllNotificationsRead, resetDemoWorkspace, notify, refreshDirectory, addDealer,
  }), [user, authReady, demoMode, catalogProducts, dealerRecords, eligibleEmployees, eligibleEmployeesLoading, enquiry, visibleOrders, visibleTickets, followups, meetings, teamsProjects, teamsLoading, teamsError, notifications, toast, refreshDirectory, refreshTeamsProjects, loadTeamsProjectMembersAction, loadTeamsEligibleMembersAction, loadTeamsConversationsAction, loadTeamsMessagesAction, createTeamsProjectAction, renameTeamsProjectAction, deleteTeamsProjectAction, addTeamsProjectMemberAction, removeTeamsProjectMemberAction, createTeamsConversationAction, renameTeamsConversationAction, deleteTeamsConversationAction, addTeamsConversationMemberAction, removeTeamsConversationMemberAction, sendTeamsMessage]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within AppProvider.");
  }
  return context;
}
