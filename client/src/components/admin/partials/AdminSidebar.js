import React, { useEffect, useState } from "react";
import axios from 'axios';
import { NavLink } from "react-router-dom";
const links = [
  { to: "/admin/dashboard", label: "Dashboard", icon: "▦", exact: true },
  { to: "/admin/dashboard/categories", label: "Categories", icon: "▤" },
  { to: "/admin/dashboard/products", label: "Products", icon: "□" },
  { to: "/admin/dashboard/orders", label: "Orders", icon: "☷" },
  { to: "/admin/dashboard/management", label: "Store management", icon: "⚙" },
];
const tools = [['orders', 'Order actions', 'orders'], ['returns', 'Returns', 'returns'], ['fulfillment', 'Shipping', 'shipping'], ['inventory', 'Stock', 'inventory'], ['payments', 'Payments', 'payments'], ['customers', 'Customers', 'customers'], ['reports', 'Reports', 'reports'], ['campaigns', 'Email campaigns', 'marketing'], ['abandoned', 'Saved carts', 'marketing'], ['catalog', 'Product tools', 'catalog'], ['navigation', 'Shop menu', 'storefront'], ['settings', 'Business & tax', 'settings'], ['staff', 'Staff access', 'settings'], ['audit', 'Activity history', 'settings'], ['connections', 'Connections', 'settings']];
export default function AdminSidebar() {
  const [access, setAccess] = useState(null);
  useEffect(() => { axios.get(`${process.env.REACT_APP_API_URL}/api/commerce/access`).then((r) => setAccess(r.data)).catch(() => setAccess({ permissions: [] })); }, []);
  const allowed = (area) => access?.owner || access?.permissions?.includes(area);
  const areas = ['reports', 'catalog', 'catalog', 'orders', 'settings'];
  return <nav className="admin-sidebar" aria-label="Admin navigation"><p>YOUR SHOP</p>{links.filter((_, i) => allowed(areas[i])).map((link) => <NavLink key={link.to} exact={link.exact} to={link.to} activeClassName="active">{link.label}</NavLink>)}{tools.filter(([, , area]) => allowed(area)).map(([section, label]) => <NavLink key={section} to={`/admin/dashboard/tools/${section}`} activeClassName="active">{label}</NavLink>)}</nav>;
}
