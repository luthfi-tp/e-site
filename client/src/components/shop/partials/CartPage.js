import React, { useContext, useEffect, useState } from "react";
import { Link, useHistory } from "react-router-dom";
import axios from "axios";
import Layout, { LayoutContext } from "../layout";
import { cartListProduct } from "./FetchApi";
import { formatINR } from "../../../utils/currency";

import { Feature } from '../../FeatureAccess';
const apiURL = process.env.REACT_APP_API_URL;
function CartContent() {
  const history = useHistory();
  const { dispatch } = useContext(LayoutContext);
  const [cart, setCart] = useState(() => JSON.parse(localStorage.getItem("cart") || "[]"));
  const [products, setProducts] = useState([]);
  const [shipping, setShipping] = useState(null);
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState(null);
  const [message, setMessage] = useState("");
  useEffect(() => { cartListProduct().then((result) => setProducts((result && result.Products) || [])); axios.get(`${apiURL}/api/shipping`).then((result) => setShipping(result.data)).catch(() => {}); }, []);
  const update = (next) => { localStorage.setItem("cart", JSON.stringify(next)); setCart(next); setCoupon(null); setMessage(""); dispatch({ type: "inCart", payload: next.map((item) => item.id) }); dispatch({ type: "cartTotalCost", payload: next.reduce((sum, item) => sum + item.price * item.quantitiy, 0) }); };
  const subtotal = cart.reduce((sum, line) => { const product = products.find((p) => p._id === line.id); return sum + (product ? Number(product.pPrice) * line.quantitiy : 0); }, 0);
  const delivery = shipping ? (shipping.freeShippingThreshold > 0 && subtotal >= shipping.freeShippingThreshold ? 0 : Number(shipping.flatDeliveryCharge || 0)) : null;
  const apply = async (e) => { e.preventDefault(); try { const result = await axios.post(`${apiURL}/api/coupons/validate`, { code, subtotal }); setCoupon(result.data); setMessage(`Coupon ${result.data.code} applied. Enter it again at checkout.`); } catch (error) { setCoupon(null); setMessage(error.response?.data?.error || "Could not apply coupon."); } };
  const checkout = () => { if (localStorage.getItem("jwt")) history.push("/checkout"); else dispatch({ type: "loginSignupModalToggle", payload: true }); };
  return <main className="store-container cart-page"><Link to="/" className="cart-back">‹ &nbsp;Continue shopping</Link><h1>My Cart</h1><p className="cart-count">{cart.length} {cart.length === 1 ? "item" : "items"}</p><div className="cart-layout"><div className="cart-items">{cart.map((line, index) => { const product = products.find((p) => p._id === line.id); if (!product) return <div className="cart-item" key={`${line.id}:${line.variantId || ""}`}>Product unavailable <button onClick={() => update(cart.filter((item, i) => i !== index))}>Remove</button></div>; return <article className="cart-item" key={`${line.id}:${line.variantId || ""}`}><Link to={`/products/${product._id}`}><img src={`${apiURL}/uploads/products/${product.pImages[0]}`} alt={product.pName} /></Link><div className="cart-item-info"><Link to={`/products/${product._id}`}><h2>{product.pName}</h2></Link><p>{line.variantLabel}</p><div className="quantity-control"><button aria-label={`Decrease ${product.pName} quantity`} onClick={() => update(cart.map((item, i) => i === index ? { ...item, quantitiy: Math.max(1, item.quantitiy - 1) } : item))}>−</button><span>{line.quantitiy}</span><button aria-label={`Increase ${product.pName} quantity`} disabled={line.quantitiy >= (line.variantId ? (product.variants || []).find((v) => v._id === line.variantId)?.stock || 0 : product.pQuantity)} onClick={() => update(cart.map((item, i) => i === index ? { ...item, quantitiy: item.quantitiy + 1 } : item))}>+</button></div><strong>{formatINR(product.pPrice)}</strong></div><button className="cart-remove" onClick={() => update(cart.filter((item, i) => i !== index))} aria-label={`Remove ${product.pName}`}>×</button></article>; })}{!cart.length && <p>Your cart is empty. <Link to="/">Explore the collection</Link></p>}</div><aside className="cart-summary"><h2>Order Summary</h2><Feature name="coupons"><form onSubmit={apply}><label htmlFor="cart-coupon">Coupon code</label><div className="coupon-row"><input id="cart-coupon" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Add coupon code" /><button disabled={!cart.length || !code.trim()}>Apply</button></div></form></Feature>{message && <p className="coupon-message">{message}</p>}<div className="summary-line"><span>Subtotal</span><span>{formatINR(subtotal)}</span></div>{coupon && <div className="summary-line"><span>Discount</span><span>− {formatINR(coupon.discount)}</span></div>}<div className="summary-line"><span>Delivery</span><span>{delivery === null ? "Calculated at checkout" : formatINR(delivery)}</span></div><div className="summary-total"><strong>Estimated total</strong><strong>{formatINR(Math.max(0, subtotal - (coupon?.discount || 0) + (delivery || 0)))}</strong></div><Feature name="checkout" fallback={<p>New orders are currently unavailable.</p>}><button className="checkout-button" onClick={checkout} disabled={!cart.length}>Proceed to Checkout</button></Feature><p className="secure-note">Tax and final delivery are calculated at checkout.</p></aside></div></main>;
}
export default function CartPage() { return <Layout><CartContent /></Layout>; }
