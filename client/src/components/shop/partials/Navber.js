import React, { useContext, useEffect, useState } from "react";
import { Link, useHistory, useLocation } from "react-router-dom";
import { LayoutContext } from "../layout";
import { getAllCategory } from "../../admin/categories/FetchApi";
import { isAdmin } from "../auth/fetchApi";
import { logout } from "./Action";
import "./style.css";
import TrackOrder from "./TrackOrder";
import axios from 'axios';
import StoreActivity from './StoreActivity';
import { Feature } from '../../FeatureAccess';

export default function Navber() {
  const { data, dispatch } = useContext(LayoutContext);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState("");
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [menu, setMenu] = useState([]);
  useEffect(() => { axios.get(`${process.env.REACT_APP_API_URL}/api/commerce/public`).then((r) => setMenu(r.data.navigation || [])).catch(() => {}); }, []);
  const history = useHistory();
  const location = useLocation();
  useEffect(() => { getAllCategory().then((result) => setCategories(((result && result.Categories) || []).filter((c) => c.cStatus === "Active"))); }, []);
  const search = (event) => { event.preventDefault(); history.push(`/?search=${encodeURIComponent(query.trim())}#shop`); };
  const account = () => { if (localStorage.getItem("jwt")) history.push(isAdmin() ? "/admin/dashboard" : "/user/orders"); else dispatch({ type: "loginSignupModalToggle", payload: true }); };
  const cartCount = (data.inCart || JSON.parse(localStorage.getItem("cart") || "[]")).length;
  return <><StoreActivity /><header className="store-header">
    <div className="store-header-main store-container">
      <Link to="/" className="store-logo" aria-label="Hayroo home">HAYROO<span>THE STORE</span></Link>
      <form className="store-search" onSubmit={search}><span aria-hidden="true">⌕</span><input aria-label="Search products" placeholder="Search products..." value={query} onChange={(event) => setQuery(event.target.value)} /><button type="submit">Search</button></form>
      <Feature name="tracking"><button className="store-track" onClick={() => setTrackingOpen(true)}>Track order</button></Feature>
      <Link to="/wish-list" className="store-icon-link" aria-label="Wishlist">♡</Link>
      {localStorage.getItem("jwt") ? <details className="store-account"><summary aria-label="Account">♙</summary><div>{isAdmin() ? <Link to="/admin/dashboard">Admin dashboard</Link> : <><Link to="/user/orders">My orders</Link><Link to="/user/profile">My profile</Link><Link to="/user/setting">Account settings</Link></>}<button onClick={logout}>Sign out</button></div></details> : <button className="store-icon-link" onClick={account} aria-label="Sign in">♙</button>}
      <Link to="/cart" className="store-cart-link" aria-label={`Cart, ${cartCount} items`}>♧{cartCount > 0 && <span>{cartCount}</span>}</Link>
      {localStorage.getItem("jwt") && <button className="store-signout" onClick={logout}>Sign out</button>}
    </div>
    <nav className="store-category-nav" aria-label="Shop categories"><div>{menu.length ? menu.map((item, i) => <Link key={i} to={item.path} className={location.pathname === item.path ? 'active' : ''}>{item.label}</Link>) : <><Link className={location.pathname === "/" ? "active" : ""} to="/">Home</Link>{categories.slice(0, 5).map((c) => <Link className={location.pathname === `/products/category/${c._id}` ? "active" : ""} key={c._id} to={`/products/category/${c._id}`}>{c.cName}</Link>)}{categories.length > 5 && <details><summary>More</summary><div className="store-more">{categories.slice(5).map((c) => <Link key={c._id} to={`/products/category/${c._id}`}>{c.cName}</Link>)}</div></details>}</>}</div></nav>
  </header>{trackingOpen && <Feature name="tracking"><TrackOrder onClose={() => setTrackingOpen(false)} /></Feature>}</>;
}
