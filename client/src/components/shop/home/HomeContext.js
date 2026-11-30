export const homeState = {
  categoryListDropdown: false,
  filterListDropdown: false,
  searchDropdown: false,
  products: null,
  allProducts: null,
  loading: false,
  sliderImages: [],
};

export const homeReducer = (state, action) => {
  switch (action.type) {
    case "categoryListDropdown":
      return {
        ...state,
        categoryListDropdown: action.payload,
        filterListDropdown: false,
        searchDropdown: false,
      };
    case "filterListDropdown":
      return {
        ...state,
        categoryListDropdown: false,
        filterListDropdown: action.payload,
        searchDropdown: false,
      };
    case "searchDropdown":
      return {
        ...state,
        categoryListDropdown: false,
        filterListDropdown: false,
        searchDropdown: action.payload,
      };
    case "setProducts":
      return {
        ...state,
        products: action.payload,
        allProducts: action.payload,
      };
    case "searchHandleInReducer":
      return {
        ...state,
        products: (state.allProducts || []).filter((item) =>
          `${item.pName || ""} ${item.pDescription || ""}`.toLowerCase().includes(String(action.payload || "").toLowerCase())
        ),
      };
    case "sortProducts": {
      const products = [...(action.payload === "featured" ? (state.allProducts || state.products || []) : (state.products || []))];
      if (action.payload === "price-low") products.sort((a, b) => Number(a.pPrice) - Number(b.pPrice));
      if (action.payload === "price-high") products.sort((a, b) => Number(b.pPrice) - Number(a.pPrice));
      if (action.payload === "name") products.sort((a, b) => String(a.pName).localeCompare(String(b.pName)));
      return { ...state, products };
    }
    case "loading":
      return {
        ...state,
        loading: action.payload,
      };
    case "sliderImages":
      return {
        ...state,
        sliderImages: action.payload,
      };
    default:
      return state;
  }
};
