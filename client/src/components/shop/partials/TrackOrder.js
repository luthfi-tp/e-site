import React, { useEffect, useRef, useState } from "react";
import axios from "axios";

export default function TrackOrder({ onClose }) {
  const [orderId, setOrderId] = useState("");
  const [method, setMethod] = useState("email");
  const [contact, setContact] = useState("");
  const [order, setOrder] = useState(null);
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const input = useRef(null);
  useEffect(() => { if (input.current) input.current.focus(); const close = (e) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", close); return () => document.removeEventListener("keydown", close); }, [onClose]);
  const submit = async (event) => {
    event.preventDefault(); setLoading(true); setError(""); setOrder(null); setOrders([]);
    try { const response = await axios.post(`${process.env.REACT_APP_API_URL}/api/order/track`, { orderId: orderId.trim() || undefined, method, contact: contact.trim() }); const found = response.data.orders || (response.data.order ? [response.data.order] : []); setOrders(found); setOrder(found[0] || null); }
    catch (err) { setError(err.response?.data?.error || "Could not track your order. Please try again."); }
    finally { setLoading(false); }
  };
  const steps = ["Confirmed", "Processing", "Packed", "Shipped", "Delivered"];
  return <div className="tracking-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className="tracking-dialog" role="dialog" aria-modal="true" aria-labelledby="tracking-title"><div className="tracking-header"><span className="tracking-icon" aria-hidden="true">▣</span><div><h2 id="tracking-title">Track Order</h2><p>Use your email or phone to find active orders</p></div><button type="button" onClick={onClose} aria-label="Close tracking dialog">×</button></div><form onSubmit={submit} className="tracking-form"><label htmlFor="track-id">Order ID <span className="tracking-optional">(optional)</span></label><input ref={input} id="track-id" value={orderId} onChange={(e) => setOrderId(e.target.value)} placeholder="HY-YYYYMMDD-XXXXXX" /><small>Leave this blank to see all active orders linked to your contact.</small><div className="tracking-tabs" role="group" aria-label="Contact method"><button type="button" className={method === "email" ? "selected" : ""} onClick={() => { setMethod("email"); setContact(""); }}>Email</button><button type="button" className={method === "phone" ? "selected" : ""} onClick={() => { setMethod("phone"); setContact(""); }}>Phone</button></div><label htmlFor="track-contact">{method === "email" ? "Email Address" : "Phone Number"}</label><input id="track-contact" type={method === "email" ? "email" : "tel"} value={contact} onChange={(e) => setContact(e.target.value)} required placeholder={method === "email" ? "Enter your email address" : "Enter your phone number"} /><small>Completed and cancelled orders are removed from this list.</small>{orders.length > 1 && <label htmlFor="track-order-select">Your active orders<select id="track-order-select" value={order ? order.id : ""} onChange={(e) => setOrder(orders.find((item) => item.id === e.target.value) || orders[0])}>{orders.map((item) => <option key={item.id} value={item.id}>{item.id} · {item.status}</option>)}</select></label>}{error && <p className="tracking-error" role="alert">{error}</p>}{order && <div className="tracking-result" role="status"><strong>{order.id}</strong><p>Order status: {order.status} · Updated {new Date(order.updatedAt).toLocaleDateString()}</p>{steps.includes(order.status) && <ol>{steps.map((step, i) => <li key={step} className={i <= steps.indexOf(order.status) ? "complete" : ""}>{step}</li>)}</ol>}</div>}<div className="tracking-actions"><button type="button" onClick={onClose}>Cancel</button><button type="submit" disabled={loading}>{loading ? "Looking up…" : "Find orders"}</button></div></form></div></div>;
}
