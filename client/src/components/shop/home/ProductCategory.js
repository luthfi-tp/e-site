import React, { useContext } from "react";
import { HomeContext } from "./index";
export default function ProductCategory() {
  const { data, dispatch } = useContext(HomeContext);
  return <div className="home-filter-controls"><label><input type="checkbox" checked={data.inStock} onChange={(e) => dispatch({ type: "filterProducts", payload: { inStock: e.target.checked } })} /> In stock</label><label>Maximum price <input type="number" min="0" placeholder="Any price" value={data.maxPrice} onChange={(e) => dispatch({ type: "filterProducts", payload: { maxPrice: e.target.value } })} /></label><button type="button" onClick={() => dispatch({ type: "filterProducts", payload: { inStock: false, maxPrice: "" } })}>Clear filters</button></div>;
}
