import { createBrowserRouter, Navigate } from "react-router";
import LoginPage from "../features/auth/LoginPage";
import PasswordRecoveryPage from "../features/auth/PasswordRecoveryPage";
import {
  BrochurePage, EnquiryPage, Catalogue, ClientHome, ClientOrderDetail, ClientOrders, NotificationsPage,
  ProductDetail, WarrantyDetail, WarrantyPage,
} from "../features/client/ClientPages";
import {
  Dashboard, DealerProfile, DealersPage, FollowupsPage, InternalCatalogue, InternalNotifications,
  InternalOrderDetail, InternalOrders, MeetingsPage, OfflineOrder, TeamsPage, WarrantyQueue, WarrantyReview,
} from "../features/internal/InternalPages";
import { AuditPage, SettingsPage, UsersPage } from "../features/admin/AdminPages";
import { ClientLayout, InternalLayout, Protected, RootRedirect } from "./layouts";

function NotFound() {
  return <main className="not-found"><p>404</p><h1>Page not found</h1><a href="/">Return to MIS Group</a></main>;
}

export const router = createBrowserRouter([
  { path: "/", Component: RootRedirect },
  { path: "/login", Component: LoginPage },
  { path: "/reset-password", Component: PasswordRecoveryPage },
  {
    element: <Protected roles={["client"]} />,
    children: [{
      Component: ClientLayout,
      children: [
        { path: "/client", element: <Navigate to="/client/home" replace /> },
        { path: "/client/home", Component: ClientHome },
        { path: "/client/catalogue", Component: Catalogue },
        { path: "/client/catalogue/:productId", Component: ProductDetail },
        { path: "/client/brochure", Component: BrochurePage },
        { path: "/client/cart", element: <Navigate to="/client/enquiry" replace /> },
        { path: "/client/enquiry", Component: EnquiryPage },
        { path: "/client/orders", Component: ClientOrders },
        { path: "/client/orders/:orderId", Component: ClientOrderDetail },
        { path: "/client/warranty", Component: WarrantyPage },
        { path: "/client/warranty/:ticketId", Component: WarrantyDetail },
        { path: "/client/notifications", Component: NotificationsPage },
      ],
    }],
  },
  {
    element: <Protected roles={["employee", "admin"]} />,
    children: [{
      Component: InternalLayout,
      children: [
        { path: "/internal", element: <Navigate to="/internal/dashboard" replace /> },
        { path: "/internal/dashboard", Component: Dashboard },
        { path: "/internal/dealers", Component: DealersPage },
        { path: "/internal/dealers/:dealerId", Component: DealerProfile },
        { path: "/internal/catalogue", Component: InternalCatalogue },
        { path: "/internal/orders", Component: InternalOrders },
        { path: "/internal/orders/new", Component: OfflineOrder },
        { path: "/internal/orders/:orderId", Component: InternalOrderDetail },
        { path: "/internal/meetings", Component: MeetingsPage },
        { path: "/internal/followups", Component: FollowupsPage },
        { path: "/internal/warranty", Component: WarrantyQueue },
        { path: "/internal/warranty/:ticketId", Component: WarrantyReview },
        { path: "/internal/teams", Component: TeamsPage },
        { path: "/internal/teams/:discussionId", Component: TeamsPage },
        { path: "/internal/notifications", Component: InternalNotifications },
      ],
    }],
  },
  {
    element: <Protected roles={["admin"]} />,
    children: [{
      Component: InternalLayout,
      children: [
        { path: "/admin/users", Component: UsersPage },
        { path: "/admin/settings", Component: SettingsPage },
        { path: "/admin/audit", Component: AuditPage },
      ],
    }],
  },
  { path: "*", Component: NotFound },
]);
