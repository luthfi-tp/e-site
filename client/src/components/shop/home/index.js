import React, { Fragment, createContext, useReducer } from "react";
import Layout from "../layout";
import Slider from "./Slider";
import ProductCategory from "./ProductCategory";
import { homeState, homeReducer } from "./HomeContext";
import SingleProduct from "./SingleProduct";

export const HomeContext = createContext();

const HomeComponent = () => {
  const { dispatch } = React.useContext(HomeContext);
  return (
    <Fragment>
      <Slider />
      <section className="mx-4 md:mx-8 my-6 md:my-10 text-center" aria-labelledby="store-intro">
        <h1 id="store-intro" className="text-2xl md:text-3xl font-semibold text-gray-800">Welcome to Hayroo</h1>
        <p className="mt-2 text-gray-600">Browse our collection, discover customer favourites, and find something made for you.</p>
      </section>
      {/* Category, Search & Filter Section */}
      <section className="m-4 md:mx-8 md:my-6">
        <ProductCategory />
      </section>
      {/* Product Section */}
      <div className="mx-4 md:mx-8 flex justify-end items-center gap-2">
        <label htmlFor="product-sort" className="text-sm text-gray-600">Sort by</label>
        <select id="product-sort" className="border px-3 py-2 bg-white" defaultValue="featured" onChange={(e) => dispatch({ type: "sortProducts", payload: e.target.value })}>
          <option value="featured">Featured</option>
          <option value="price-low">Price: low to high</option>
          <option value="price-high">Price: high to low</option>
          <option value="name">Name</option>
        </select>
      </div>
      <section id="shop" aria-label="Featured products" className="m-4 md:mx-8 md:my-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        <SingleProduct />
      </section>
    </Fragment>
  );
};

const Home = (props) => {
  const [data, dispatch] = useReducer(homeReducer, homeState);
  return (
    <Fragment>
      <HomeContext.Provider value={{ data, dispatch }}>
        <Layout children={<HomeComponent />} />
      </HomeContext.Provider>
    </Fragment>
  );
};

export default Home;
