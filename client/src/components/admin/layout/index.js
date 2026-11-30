import React from "react";
import AdminNavber from "../partials/AdminNavber";
import AdminSidebar from "../partials/AdminSidebar";
import AdminFooter from "../partials/AdminFooter";
export default function AdminLayout({ children }) {
  return <div className="admin-shell"><AdminNavber /><div className="admin-body"><AdminSidebar /><main className="admin-content">{children}</main></div><AdminFooter /></div>;
}
