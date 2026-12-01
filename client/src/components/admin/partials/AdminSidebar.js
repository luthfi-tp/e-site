import React, { useEffect, useState } from "react";
import axios from 'axios';
import { NavLink } from "react-router-dom";
import { useFeatures, sectionFeature } from '../../FeatureAccess';
const links = [
  { to: "/admin/dashboard", label: "Dashboard", icon: "▦", exact: true },
  { to: "/admin/dashboard/categories", label: "Categories", icon: "▤" },
  { to: "/admin/dashboard/products", label: "Products", icon: "□" },
  { to: "/admin/dashboard/orders", label: "Orders", icon: "☷" },
  { to: "/admin/dashboard/management", label: "Store management", icon: "⚙" },
];
const tools = [['orders', 'Order actions', 'orders'], ['returns', 'Returns', 'returns'], ['fulfillment', 'Shipping', 'shipping'], ['inventory', 'Stock', 'inventory'], ['payments', 'Payments', 'payments'], ['customers', 'Customers', 'customers'], ['reports', 'Reports', 'reports'], ['campaigns', 'Email campaigns', 'marketing'], ['abandoned', 'Saved carts', 'marketing'], ['catalog', 'Product tools', 'catalog'], ['navigation', 'Shop menu', 'storefront'], ['settings', 'Business & tax', 'settings'], ['staff', 'Staff access', 'settings'], ['audit', 'Activity history', 'settings'], ['connections', 'Connections', 'settings']];
export default function AdminSidebar() {
  const { features } = useFeatures();
  const [access, setAccess] = useState(null);
  useEffect(() => { axios.get(`${process.env.REACT_APP_API_URL}/api/commerce/access`).then((r) => setAccess(r.data)).catch(() => setAccess({ permissions: [] })); }, []);
  const allowed = (area) => access?.owner || access?.permissions?.includes(area);
  const areas = ['settings', 'catalog', 'catalog', 'orders', 'settings'];
  const visible = tools.filter(([section, , area]) => allowed(area) && features[sectionFeature[section]]);
  const group = (title, rows) => rows.length ? <div className="admin-nav-group" key={title}><h2>{title}</h2>{rows.map(([section, label]) => <NavLink key={section} to={`/admin/dashboard/tools/${section}`} activeClassName="active">{label}</NavLink>)}</div> : null;
  return <nav className="admin-sidebar" aria-label="Admin navigation">
    <p className="admin-nav-label">YOUR SHOP</p>
    {links.filter((_, i) => allowed(areas[i]) && (i === 1 || i === 2 ? features.catalog : i === 3 ? features.orders : true)).map((link) => <NavLink key={link.to} exact={link.exact} to={link.to} activeClassName="active">{link.label}</NavLink>)}
    {access?.superAdmin && <NavLink to="/super-admin" activeClassName="active">Private feature controls</NavLink>}
    {group('ORDERS', visible.filter(([s]) => ['orders', 'returns', 'fulfillment', 'payments'].includes(s)))}
    {group('PRODUCTS', visible.filter(([s]) => ['inventory', 'catalog'].includes(s)))}
    {group('CUSTOMERS', visible.filter(([s]) => ['customers', 'campaigns', 'abandoned'].includes(s)))}
    {group('INSIGHTS', visible.filter(([s]) => ['reports', 'audit'].includes(s)))}
    {group('SETTINGS', visible.filter(([s]) => ['navigation', 'settings', 'staff', 'connections'].includes(s)))}
  </nav>;
}
