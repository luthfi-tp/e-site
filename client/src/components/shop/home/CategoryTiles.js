import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getAllCategory } from "../../admin/categories/FetchApi";
const apiURL = process.env.REACT_APP_API_URL;
export default function CategoryTiles({ heading, description }) {
  const [categories, setCategories] = useState(null);
  useEffect(() => { getAllCategory().then((result) => setCategories(((result && result.Categories) || []).filter((category) => category.cStatus === "Active"))); }, []);
  return <section className="category-section store-container" aria-labelledby="category-heading"><h1 id="category-heading">{heading || "Shop By Category"}</h1><p>{description || "Browse our collections and find your next favorite piece."}</p>{categories && categories.length > 0 ? <div className="category-tiles">{categories.map((category) => <Link key={category._id} to={`/products/category/${category._id}`} className="category-tile">{category.cImage ? <img src={`${apiURL}/uploads/categories/${category.cImage}`} alt="" /> : <span className="category-placeholder">{category.cName.slice(0, 1)}</span>}<span>{category.cName}</span></Link>)}</div> : categories && <p>Our collections are coming soon.</p>}</section>;
}
