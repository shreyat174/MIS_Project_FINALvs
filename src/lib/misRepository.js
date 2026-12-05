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
