import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useFeatures } from '../FeatureAccess';
import './store-tools.css';
import './super-admin.css';
const endpoint = `${process.env.REACT_APP_API_URL}/api/super-admin`;
export default function SuperAdmin() {
  const [state, setState] = useState(null), [draft, setDraft] = useState({}), [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [query, setQuery] = useState('');
  const { refresh } = useFeatures();
  const load = async () => { setBusy(true); try { const r = await axios.get(endpoint); setState(r.data); setDraft(r.data.configured); setMessage(''); } catch (e) { setState(null); setMessage(e.response?.data?.error || 'Sign in with your super-admin account to continue.'); } finally { setBusy(false); } };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const effective = { ...draft };
  for (let i = 0; i < (state?.catalog.length || 0); i++) for (const f of state.catalog) if (f.requires.some((key) => !effective[key])) effective[f.key] = false;
  const changed = state?.catalog.filter((f) => draft[f.key] !== state.configured[f.key]) || [];
  const save = async () => {
    setBusy(true); setMessage('');
    try { const r = await axios.patch(endpoint, { features: draft, revision: state.revision }); setState((previous) => ({ ...previous, ...r.data })); setDraft(r.data.configured); await refresh(); setMessage('Saved. Shop access now follows these switches.'); }
    catch (e) { setMessage(e.response?.data?.error || 'Could not save. Reload before trying again.'); }
    finally { setBusy(false); }
  };
  return <div className="super-shell"><header className="super-header"><strong>HAYROO <span>SUPER ADMIN</span></strong><Link to="/admin/dashboard/management">Shop admin</Link></header><main className="store-tools super-main"><div className="tool-heading"><div><p>PRIVATE OWNER CONTROLS</p><h1>Choose this shop’s features</h1><p>Switch features on or off, then save. Shop administrators cannot edit these controls. Saved products, orders and settings are kept when a feature is off.</p></div></div>
    {message && <div className="tool-notice" role="status">{message}</div>}
    {!state ? <div className="tool-card"><p>{busy ? 'Checking your access…' : 'This area is restricted to the configured super-admin account.'}</p><Link to="/">Go to shop / sign in</Link><button className="secondary" onClick={load} disabled={busy}>Check access again</button></div> : <>
      <div className="super-summary"><span><strong>{Object.values(effective).filter(Boolean).length}</strong> features enabled</span><span>{changed.length ? `${changed.length} unsaved changes` : 'All changes saved'}</span></div>
      <label className="tool-field"><span>Find a feature</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search payments, stock, shipping…" /></label>
      <fieldset disabled={busy} className="tool-body">{[...new Set(state.catalog.map((f) => f.group))].map((group) => { const rows = state.catalog.filter((f) => f.group === group && `${f.label} ${f.description}`.toLowerCase().includes(query.toLowerCase())); return rows.length ? <section key={group} className="super-group"><h2>{group}</h2>{rows.map((f) => { const blocked = f.requires.filter((key) => !effective[key]); return <div className="super-feature" key={f.key}><div><h3 id={`feature-${f.key}`}>{f.label}</h3><p>{f.description}</p>{blocked.length > 0 && <p className="super-dependency">Enable {blocked.map((key) => state.catalog.find((x) => x.key === key)?.label).join(' and ')} to use this feature.</p>}</div><div className="super-toggle"><span>{effective[f.key] ? 'On' : 'Off'}</span><button type="button" role="switch" aria-checked={!!draft[f.key]} aria-labelledby={`feature-${f.key}`} disabled={busy || blocked.length > 0} onClick={() => setDraft({ ...draft, [f.key]: !draft[f.key] })}><span /></button></div></div>; })}</section> : null; })}</fieldset>
      <div className="super-save"><p>{changed.length ? `${changed.length} switches ready to save` : 'No unsaved changes'}</p><div><button className="secondary" disabled={busy} onClick={load}>Reload / discard changes</button><button disabled={busy || !changed.length} onClick={save}>{busy ? 'Saving…' : 'Save feature switches'}</button></div></div>
      <details className="tool-card"><summary>Recent switch changes</summary>{state.history?.length ? state.history.map((h, i) => <p key={i}>{new Date(h.at).toLocaleString()} · {h.changes.map((c) => `${state.catalog.find((f) => f.key === c.feature)?.label || c.feature}: ${c.enabled ? 'On' : 'Off'}`).join(', ')}</p>) : <p>No changes recorded yet.</p>}</details>
    </>}
  </main></div>;
}
