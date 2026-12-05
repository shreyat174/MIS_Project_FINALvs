import { useState } from "react";
import {
  Bell, Boxes, ClipboardCheck, FileClock, Handshake,
  LayoutDashboard, LogOut, Menu, MessageSquare, Package, Settings, ShieldCheck, ClipboardList, Store,
  TicketCheck, UserRoundCog, Users, X,
} from "lucide-react";
import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router";
import { IconButton, PrototypeBanner, Toast } from "../components/ui";
import { useApp } from "./store";

const clientLinks = [
  ["Home", "/client/home", Store], ["Catalogue", "/client/catalogue", Boxes], ["Orders", "/client/orders", Package],
  ["Enquiry", "/client/enquiry", ClipboardList], ["Warranty Cases", "/client/warranty", ShieldCheck],
];
const internalLinks = [
  ["Dashboard", "/internal/dashboard", LayoutDashboard], ["Dealers", "/internal/dealers", Users],
  ["Catalogue", "/internal/catalogue", Boxes], ["Orders", "/internal/orders", Package],
  ["Meetings", "/internal/meetings", Handshake], ["Follow-ups", "/internal/followups", ClipboardCheck],
  ["Warranty Cases", "/internal/warranty", TicketCheck], ["Teams", "/internal/teams", MessageSquare],
];
const adminLinks = [["User management", "/admin/users", UserRoundCog], ["Settings", "/admin/settings", Settings], ["Audit history", "/admin/audit", FileClock]];

function Brand() {
  return <Link to="/" className="brand" aria-label="MIS Group operations home"><span className="brand__mark"><i>MIS</i></span><span><strong>MIS Group</strong><small>Operations platform</small></span></Link>;
}

function Shell({ mode }) {
  const { user, logout, enquiry, notifications, toast, demoMode } = useApp();
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  const links = mode === "client" ? clientLinks : [...internalLinks, ...(user.role === "admin" ? adminLinks : [])];
  const notificationPath = mode === "client" ? "/client/notifications" : "/internal/notifications";
  const unread = notifications.filter((item) => !item.read).length;

  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <aside className={`sidebar ${drawer ? "sidebar--open" : ""}`} aria-label="Primary navigation">
      <div className="sidebar__head"><Brand /><IconButton label="Close navigation" onClick={() => setDrawer(false)}><X size={20} /></IconButton></div>
      <nav>{links.map(([label, path, Icon]) => <NavLink key={path} to={path} onClick={() => setDrawer(false)} className={({ isActive }) => isActive ? "active" : ""}><Icon size={19} /><span>{label}</span>{label === "Enquiry" && enquiry.length > 0 && <em>{enquiry.reduce((sum, item) => sum + item.quantity, 0)}</em>}</NavLink>)}</nav>
      <div className="sidebar__foot"><span className="demo-pill">{demoMode ? "Demo data" : "Supabase-backed data"}</span><p>{mode === "client" ? "Dealer workspace" : user.role === "admin" ? "Admin workspace" : "Employee workspace"}</p></div>
    </aside>
    {drawer && <button className="drawer-overlay" aria-label="Close navigation" onClick={() => setDrawer(false)} />}
    <div className="workspace">
      <PrototypeBanner demoMode={demoMode} />
      <header className="topbar">
        <div className="topbar__left"><IconButton label="Open navigation" onClick={() => setDrawer(true)}><Menu size={21} /></IconButton><div className="mobile-brand"><Brand /></div><span className="breadcrumb">{location.pathname.split("/").filter(Boolean).slice(-1)[0]?.replaceAll("-", " ")}</span></div>
        <div className="topbar__actions">
          <Link className="notification-button" to={notificationPath} aria-label={`${unread} unread notifications`}><Bell size={20} />{unread > 0 && <span>{unread}</span>}</Link>
          <div className="user-menu"><span className="avatar">{user.name.split(" ").map((part) => part[0]).join("").slice(0, 2)}</span><span><strong>{user.name}</strong><small>{user.role}</small></span></div>
          <IconButton label="Sign out" onClick={logout}><LogOut size={19} /></IconButton>
        </div>
      </header>
      <main id="main-content" tabIndex="-1"><Outlet /></main>
    </div>
    <Toast message={toast} />
  </div>;
}

export function Protected({ roles }) {
  const { user, authReady } = useApp();
  if (!authReady) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={user.role === "client" ? "/client/home" : "/internal/dashboard"} replace />;
  return <Outlet />;
}

export function ClientLayout() { return <Shell mode="client" />; }
export function InternalLayout() { return <Shell mode="internal" />; }

export function RootRedirect() {
  const { user } = useApp();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === "client" ? "/client/home" : "/internal/dashboard"} replace />;
}
