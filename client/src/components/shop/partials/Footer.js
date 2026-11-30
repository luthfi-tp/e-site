import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getAllCategory } from "../../admin/categories/FetchApi";
export default function Footer() {
  const [categories, setCategories] = useState([]);
  useEffect(() => { getAllCategory().then((result) => setCategories(((result && result.Categories) || []).filter((c) => c.cStatus === "Active").slice(0, 5))); }, []);
  return <footer className="store-footer"><div className="store-container footer-benefits"><div><strong>Shop with confidence</strong><p>Discover the latest from Hayroo.</p></div><div><strong>Secure payment</strong><p>Your payment is processed securely.</p></div><div><strong>Delivery information</strong><p>See delivery charges before you pay.</p></div></div><div className="store-container footer-columns"><Link className="store-logo" to="/">HAYROO<span>THE STORE</span></Link><div><h3>Categories</h3>{categories.map((c) => <Link key={c._id} to={`/products/category/${c._id}`}>{c.cName}</Link>)}</div><div><h3>Support</h3><a href="/#about">About Hayroo</a><a href="/#delivery">Delivery &amp; help</a><a href="/#reviews">Customer reviews</a></div><div><h3>Your account</h3><Link to="/user/orders">Track your orders</Link><Link to="/wish-list">Wishlist</Link><Link to="/cart">Shopping cart</Link></div></div><div className="footer-bottom"><div className="store-container">© {new Date().getFullYear()} Hayroo. All rights reserved.</div></div></footer>;
}
