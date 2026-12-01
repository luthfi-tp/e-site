import React, { useEffect, useState } from 'react';
import { Route, Redirect } from 'react-router-dom';
import axios from 'axios';
import { isAuthenticate, isAdmin } from './fetchApi';
import { FeaturePage, sectionFeature } from '../../FeatureAccess';

const sectionAreas = { returns: 'returns', payments: 'payments', customers: 'customers', campaigns: 'marketing', abandoned: 'marketing', reports: 'reports', settings: 'settings', staff: 'settings', audit: 'settings', navigation: 'storefront', connections: 'settings', catalog: 'catalog', orders: 'orders', inventory: 'inventory', fulfillment: 'shipping' };
function StaffPage({ component: Component, routeProps }) {
  const [access, setAccess] = useState(null);
  useEffect(() => { axios.get(`${process.env.REACT_APP_API_URL}/api/commerce/access`).then((r) => setAccess(r.data)).catch(() => setAccess({ permissions: [] })); }, []);
  if (!access) return <p className="p-8" role="status">Loading your shop access…</p>;
  const feature = sectionFeature[routeProps.location.pathname.split('/tools/')[1]] || (/\/(products|categories)$/.test(routeProps.location.pathname) ? 'catalog' : routeProps.location.pathname.endsWith('/orders') ? 'orders' : null);
  const content = feature ? <FeaturePage name={feature}><Component {...routeProps} /></FeaturePage> : <Component {...routeProps} />;
  if (access.owner) return content;
  const permissions = access.permissions || [];
  if (!permissions.length) return <Redirect to="/user/profile" />;
  const path = routeProps.location.pathname;
  const section = path.split('/tools/')[1];
  const area = section ? sectionAreas[section] : path.endsWith('/products') || path.endsWith('/categories') ? 'catalog' : path.endsWith('/orders') ? 'orders' : 'settings';
  if (!permissions.includes(area)) {
    const first = Object.keys(sectionAreas).find((key) => permissions.includes(sectionAreas[key]));
    return <Redirect to={`/admin/dashboard/tools/${first}`} />;
  }
  return content;
}
export default function AdminProtectedRoute({ component, ...rest }) {
  return <Route {...rest} render={(props) => isAdmin() && isAuthenticate() ? <StaffPage component={component} routeProps={props} /> : <Redirect to="/user/profile" />} />;
}
