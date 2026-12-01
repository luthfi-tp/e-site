import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import axios from 'axios';
const Context = createContext({ features: {}, ready: false, refresh: async () => {} });
export function FeatureProvider({ children }) {
  const [features, setFeatures] = useState({}), [ready, setReady] = useState(false);
  const refresh = useCallback(async () => {
    try { const r = await axios.get(`${process.env.REACT_APP_API_URL}/api/features`); setFeatures(r.data.features || {}); }
    catch (e) { setFeatures({}); }
    finally { setReady(true); }
  }, []);
  useEffect(() => { refresh(); const timer = setInterval(refresh, 30000); window.addEventListener('focus', refresh); return () => { clearInterval(timer); window.removeEventListener('focus', refresh); }; }, [refresh]);
  return <Context.Provider value={{ features, ready, refresh }}>{children}</Context.Provider>;
}
export const useFeatures = () => useContext(Context);
export function Feature({ name, children, fallback = null }) { const { features } = useFeatures(); return features[name] === true ? children : fallback; }
export const sectionFeature = { returns: 'returns', payments: 'payments', customers: 'customers', campaigns: 'campaigns', abandoned: 'recovery', reports: 'reports', settings: 'tax', staff: 'staff', audit: 'audit', navigation: 'navigation', connections: 'integrations', catalog: 'catalog', orders: 'orders', inventory: 'inventory', fulfillment: 'shipping' };
export function FeaturePage({ name, children }) {
  const { features, ready } = useFeatures();
  if (!ready) return <p className="p-8" role="status">Loading shop settings…</p>;
  return features[name] ? children : <div className="p-8"><h1 className="text-xl">This feature is unavailable</h1><p>Contact your service provider to enable it.</p><a href="/">Go to shop</a></div>;
}
