import React, { useContext, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { getAllProduct } from "../../admin/products/FetchApi";
import { HomeContext } from "./index";
import ProductCard from "./ProductCard";

export default function SingleProduct() {
  const { data, dispatch } = useContext(HomeContext);
  const location = useLocation();
  useEffect(() => {
    dispatch({ type: "loading", payload: true });
    getAllProduct().then((result) => {
      dispatch({ type: "setProducts", payload: ((result && result.Products) || []).filter((product) => product.pStatus === "Active") });
      dispatch({ type: "loading", payload: false });
    });
  }, [dispatch]);
  useEffect(() => {
    dispatch({ type: "searchHandleInReducer", payload: new URLSearchParams(location.search).get("search") || "" });
  }, [location.search, data.allProducts, dispatch]);
  if (data.loading) return <p className="catalog-empty">Loading products…</p>;
  return data.products && data.products.length ? data.products.map((product) => <ProductCard key={product._id} product={product} />) : <p className="catalog-empty">No products found.</p>;
}
