import React from "react";
import { Link } from "react-router-dom";
import "./admin.css";

export default function AdminNavber() {
  const logout = () => { localStorage.removeItem("jwt"); localStorage.removeItem("cart"); localStorage.removeItem("wishList"); window.location.href = "/"; };
  return <header className="admin-header"><Link to="/admin/dashboard" className="admin-brand">HAYROO <span>ADMIN</span></Link><div className="admin-header-actions"><Link to="/">View store</Link><button onClick={logout}>Sign out</button></div></header>;
}
