export const homeState = { products: null, allProducts: null, loading: false, sliderImages: [], search: "", sort: "featured", maxPrice: "", inStock: false };
const selectProducts = (state) => {
  const query = state.search.toLowerCase();
  const products = (state.allProducts || []).filter((item) => `${item.pName || ""} ${item.pDescription || ""} ${(item.pCategory && item.pCategory.cName) || ""}`.toLowerCase().includes(query) && (!state.inStock || Number(item.pQuantity) > 0) && (!state.maxPrice || Number(item.pPrice) <= Number(state.maxPrice)));
  if (state.sort === "price-low") products.sort((a, b) => Number(a.pPrice) - Number(b.pPrice));
  if (state.sort === "price-high") products.sort((a, b) => Number(b.pPrice) - Number(a.pPrice));
  if (state.sort === "name") products.sort((a, b) => String(a.pName).localeCompare(String(b.pName)));
  return { ...state, products };
};
export const homeReducer = (state, action) => {
  switch (action.type) {
    case "setProducts": return selectProducts({ ...state, allProducts: action.payload });
    case "searchHandleInReducer": return selectProducts({ ...state, search: String(action.payload || "").trim() });
    case "sortProducts": return selectProducts({ ...state, sort: action.payload });
    case "filterProducts": return selectProducts({ ...state, ...action.payload });
    case "loading": return { ...state, loading: action.payload };
    case "sliderImages": return { ...state, sliderImages: action.payload };
    default: return state;
  }
};
