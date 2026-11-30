import React, { useState } from "react";
import { Link } from "react-router-dom";
import { formatINR } from "../../../utils/currency";
const apiURL = process.env.REACT_APP_API_URL;
export default function ProductCard({ product }) {
  const [saved, setSaved] = useState(() => JSON.parse(localStorage.getItem("wishList") || "[]").includes(product._id));
  const toggleWish = () => { const list = JSON.parse(localStorage.getItem("wishList") || "[]"); const next = list.includes(product._id) ? list.filter((id) => id !== product._id) : [...list, product._id]; localStorage.setItem("wishList", JSON.stringify(next)); setSaved(next.includes(product._id)); };
  return <article className="catalog-card"><div className="catalog-image"><Link to={`/products/${product._id}`}>{product.pImages && product.pImages[0] && <img src={`${apiURL}/uploads/products/${product.pImages[0]}`} alt={product.pName} />}</Link><button className="catalog-wishlist" type="button" onClick={toggleWish} aria-label={`${saved ? "Remove" : "Add"} ${product.pName} ${saved ? "from" : "to"} wishlist`} aria-pressed={saved}>{saved ? "♥" : "♡"}</button></div><Link to={`/products/${product._id}`}><div className="catalog-name">{product.pName}</div><div className="catalog-category">{product.pCategory && product.pCategory.cName}</div>{Number(product.pQuantity) > 0 ? <div className="catalog-price">{formatINR(product.pPrice)}</div> : <div className="catalog-sold">Out of stock</div>}</Link></article>;
}
