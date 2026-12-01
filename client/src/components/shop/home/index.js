import React, { Fragment, createContext, useEffect, useReducer, useState } from "react";
import axios from "axios";
import { useHistory } from "react-router-dom";
import Layout from "../layout";
import Slider from "./Slider";
import CategoryTiles from "./CategoryTiles";
import ProductCategory from "./ProductCategory";
import { homeState, homeReducer } from "./HomeContext";
import SingleProduct from "./SingleProduct";
import { LayoutContext } from "../layout";
import { Feature } from '../../FeatureAccess';

export const HomeContext = createContext();

const HomeComponent = () => {
  const { data, dispatch } = React.useContext(HomeContext);
  const { dispatch: layoutDispatch } = React.useContext(LayoutContext);
  const [delivery, setDelivery] = useState(null);
  const [storefront, setStorefront] = useState(null);
  const history = useHistory();

  useEffect(() => {
    axios.get(`${process.env.REACT_APP_API_URL}/api/shipping`).then(({ data }) => setDelivery(data)).catch(() => setDelivery(null));
    axios.get(`${process.env.REACT_APP_API_URL}/api/storefront`).then(({ data }) => setStorefront(data)).catch(() => setStorefront(null));
  }, []);

  const reviews = (data.allProducts || []).reduce((all, product) => {
    (product.pRatingsReviews || []).forEach((review) => {
      if ((!review.moderationStatus || review.moderationStatus === "Approved") && review.review) all.push({ ...review, productName: product.pName, productId: product._id });
    });
    return all;
  }, []).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).slice(0, 3);

  const deliveryMessage = !delivery ? "Delivery charges are shown at checkout." : Number(delivery.flatDeliveryCharge) === 0
    ? "Free delivery on all orders."
    : delivery.freeShippingThreshold > 0
      ? `Delivery is ₹${Number(delivery.flatDeliveryCharge).toLocaleString("en-IN")}; free on orders of ₹${Number(delivery.freeShippingThreshold).toLocaleString("en-IN")} or more.`
      : `Flat delivery charge: ₹${Number(delivery.flatDeliveryCharge).toLocaleString("en-IN")}.`;
  return (
    <Fragment>
      <CategoryTiles heading={storefront?.categoryHeading} description={storefront?.categoryText} />
      <Slider />
      <div className="store-container featured-title"><div><p>THE HAYROO EDIT</p><h2>{storefront?.featuredHeading || "Featured Products"}</h2></div><a href="#shop">Shop the collection</a></div>
      <div className="store-container home-filters"><ProductCategory /></div>
      {/* Product Section */}
      <div className="store-container flex justify-end items-center gap-2">
        <label htmlFor="product-sort" className="text-sm text-gray-600">Sort by</label>
        <select id="product-sort" className="border px-3 py-2 bg-white" defaultValue="featured" onChange={(e) => dispatch({ type: "sortProducts", payload: e.target.value })}>
          <option value="featured">Featured</option>
          <option value="price-low">Price: low to high</option>
          <option value="price-high">Price: high to low</option>
          <option value="name">Name</option>
        </select>
      </div>
      <section id="shop" aria-label="Featured products" className="store-container catalog-grid featured-grid">
        <SingleProduct />
      </section>

      <section className="mx-4 md:mx-8 my-12 border-t border-b border-gray-200 py-10" aria-label="Shopping information">
        <div className="grid gap-8 md:grid-cols-3">
          <div id="about" className="scroll-mt-24">
            <p className="text-xs uppercase tracking-widest text-yellow-700">About Hayroo</p>
            <h2 className="mt-2 text-xl font-semibold text-gray-800">{storefront?.aboutHeading || "A simpler way to shop"}</h2>
            <p className="mt-3 text-sm leading-6 text-gray-600">{storefront?.aboutText || "Browse the Hayroo collection, compare product details, and shop securely through our online store."}</p>
          </div>
          <div id="delivery" className="scroll-mt-24">
            <p className="text-xs uppercase tracking-widest text-yellow-700">Delivery</p>
            <h2 className="mt-2 text-xl font-semibold text-gray-800">Clear delivery pricing</h2>
            <p className="mt-3 text-sm leading-6 text-gray-600">{deliveryMessage} Your final delivery charge is shown in checkout before payment.</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest text-yellow-700">Need help?</p>
            <h2 className="mt-2 text-xl font-semibold text-gray-800">{storefront?.helpHeading || "We’re here to help"}</h2>
            <p className="mt-3 text-sm leading-6 text-gray-600">{storefront?.helpText || "Sign in to review your orders, or open a product page for its details and customer feedback."}</p>
            <button onClick={() => localStorage.getItem("jwt") ? history.push("/user/orders") : layoutDispatch({ type: "loginSignupModalToggle", payload: true })} className="mt-3 text-sm font-medium text-yellow-700 hover:text-yellow-800">{localStorage.getItem("jwt") ? "View my orders →" : "Sign in to view orders →"}</button>
          </div>
        </div>
      </section>

      <Feature name="reviews"><section id="reviews" className="mx-4 md:mx-8 my-12 scroll-mt-24" aria-labelledby="reviews-heading">
        <div className="flex items-end justify-between border-b pb-3">
          <div><p className="text-xs uppercase tracking-widest text-yellow-700">Customer feedback</p><h2 id="reviews-heading" className="mt-1 text-2xl font-semibold text-gray-800">What shoppers are saying</h2></div>
          <span className="hidden sm:block text-sm text-gray-500">Recent product reviews</span>
        </div>
        <div className="grid gap-4 py-5 md:grid-cols-3">
          {reviews.map((review, index) => <button key={`${review.productId}-${review._id || index}`} onClick={() => history.push(`/products/${review.productId}`)} className="border border-gray-200 p-5 text-left hover:border-yellow-700">
            <div className="text-yellow-700" aria-label={`${review.rating || "Customer"} rating`}>{review.rating ? `${review.rating} / 5` : "Customer review"}</div>
            <p className="mt-3 text-sm leading-6 text-gray-700">“{review.review}”</p>
            <p className="mt-4 text-xs text-gray-500">Review for {review.productName}</p>
          </button>)}
          {reviews.length === 0 && <p className="py-4 text-sm text-gray-500">Customer reviews will appear here as shoppers share feedback on products.</p>}
        </div>
      </section></Feature>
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
