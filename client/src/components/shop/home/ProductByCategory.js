import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Layout from "../layout";
import { productByCategory } from "../../admin/products/FetchApi";
import { getAllCategory } from "../../admin/categories/FetchApi";
import ProductCard from "./ProductCard";

function CategoryPage() {
  const { catId } = useParams();
  const [products, setProducts] = useState(null);
  const [categories, setCategories] = useState([]);
  const [inStock, setInStock] = useState(false);
  const [sort, setSort] = useState("newest");
  useEffect(() => {
    setProducts(null);
    productByCategory(catId).then((result) => setProducts(((result && result.Products) || []).filter((p) => p.pStatus === "Active")));
    getAllCategory().then((result) => setCategories((result && result.Categories) || []));
  }, [catId]);
  const category = categories.find((c) => c._id === catId);
  const items = (products || []).filter((p) => !inStock || Number(p.pQuantity) > 0).slice();
  if (sort === "low") items.sort((a, b) => a.pPrice - b.pPrice);
  if (sort === "high") items.sort((a, b) => b.pPrice - a.pPrice);
  if (sort === "name") items.sort((a, b) => a.pName.localeCompare(b.pName));
  return <><section className="collection-title"><h1>{category ? category.cName : "Collection"}</h1></section><div className="store-container collection-layout"><aside className="collection-filter"><div className="filter-heading"><strong>Filter</strong><button onClick={() => setInStock(false)}>Clear filters</button></div><h2>Availability</h2><label><input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} /> In stock</label></aside><main><div className="collection-toolbar"><span>{products ? `${items.length} products${category ? ` in ${category.cName}` : ""}` : "Loading products…"}</span><label> <span className="sr-only">Sort products</span><select value={sort} onChange={(e) => setSort(e.target.value)}><option value="newest">Newest first</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name</option></select></label></div><div className="catalog-grid">{items.map((p) => <ProductCard key={p._id} product={p} />)}{products && !items.length && <p className="catalog-empty">No products found.</p>}</div></main></div></>;
}
export default function ProductByCategory() { return <Layout><CategoryPage /></Layout>; }
