import React, { Fragment, useState, useEffect, useContext } from "react";
import { useParams, useHistory } from "react-router-dom";
import { ProductDetailsContext } from "./index";
import { LayoutContext } from "../layout";
import Submenu from "./Submenu";
import ProductDetailsSectionTwo from "./ProductDetailsSectionTwo";

import { getSingleProduct } from "./FetchApi";
import { cartListProduct } from "../partials/FetchApi";

import { isWishReq, unWishReq, isWish } from "../home/Mixins";
import { slideImage, cartList } from "./Mixins";
import { totalCost } from "../partials/Mixins";
import { formatINR } from "../../../utils/currency";

import { Feature } from '../../FeatureAccess';
const apiURL = process.env.REACT_APP_API_URL;

const ProductDetailsSection = (props) => {
  let { id } = useParams();
  const history = useHistory();

  const { data, dispatch } = useContext(ProductDetailsContext);
  const { data: layoutData, dispatch: layoutDispatch } =
    useContext(LayoutContext); // Layout Context

  const sProduct = layoutData.singleProductDetail;
  const [pImages, setPimages] = useState(null);
  const [count, setCount] = useState(0); // Slide change state
  const [variantId, setVariantId] = useState('');
  const selectedVariant = sProduct && (sProduct.variants || []).find((v) => v._id === variantId);
  const [quantitiy, setQuantitiy] = useState(1);
  const [cartMessage, setCartMessage] = useState('');
  const available = sProduct ? (selectedVariant ? selectedVariant.stock : (sProduct.variants || []).length ? 0 : sProduct.pQuantity) : 0;
  const saveCartLine = () => {
    if (!sProduct || available < quantitiy) { setCartMessage('Select an available size and color with enough stock.'); return false; }
    const cart = JSON.parse(localStorage.getItem('cart') || '[]');
    const line = { id: sProduct._id, quantitiy, price: sProduct.pPrice, variantId, variantLabel: selectedVariant ? [selectedVariant.size, selectedVariant.color].filter(Boolean).join(' / ') : '' };
    const index = cart.findIndex((item) => item.id === line.id && (item.variantId || '') === variantId);
    if (index >= 0) cart[index] = line; else cart.push(line);
    localStorage.setItem('cart', JSON.stringify(cart));
    layoutDispatch({ type: 'inCart', payload: cartList() });
    layoutDispatch({ type: 'cartTotalCost', payload: totalCost() });
    fetchCartProduct();
    setCartMessage('Added to your cart.');
    return true;
  };

  const [wList, setWlist] = useState(
    JSON.parse(localStorage.getItem("wishList"))
  ); // Wishlist State Control

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchData = async () => {
    dispatch({ type: "loading", payload: true });
    try {
      let responseData = await getSingleProduct(id);
      setTimeout(() => {
        if (responseData.Product) {
          layoutDispatch({
            type: "singleProductDetail",
            payload: responseData.Product,
          }); // Dispatch in layout context
          setPimages(responseData.Product.pImages);
          dispatch({ type: "loading", payload: false });
          layoutDispatch({ type: "inCart", payload: cartList() }); // This function change cart in cart state
        }
        if (responseData.error) {
          console.log(responseData.error);
        }
      }, 500);
    } catch (error) {
      console.log(error);
    }
    fetchCartProduct(); // Updating cart total
  };

  const fetchCartProduct = async () => {
    try {
      let responseData = await cartListProduct();
      if (responseData && responseData.Products) {
        layoutDispatch({ type: "cartProduct", payload: responseData.Products }); // Layout context Cartproduct fetch and dispatch
      }
    } catch (error) {
      console.log(error);
    }
  };

  const buyNow = () => {
    if (!saveCartLine()) return;
    if (localStorage.getItem("jwt")) {
      history.push("/checkout");
    } else {
      layoutDispatch({ type: "loginSignupModalToggle", payload: true });
    }
  };

  if (data.loading) {
    return (
      <div className="col-span-2 md:col-span-3 lg:col-span-4 flex items-center justify-center h-screen">
        <svg
          className="w-12 h-12 animate-spin text-gray-600"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
          ></path>
        </svg>
      </div>
    );
  } else if (!sProduct) {
    return <div>No product</div>;
  }
  return (
    <Fragment>
      <Submenu
        value={{
          categoryId: sProduct.pCategory?._id,
          product: sProduct.pName,
          category: sProduct.pCategory?.cName || "Collection",
        }}
      />
      <section className="store-container product-detail-main">
        <div className="grid grid-cols-2 md:grid-cols-12">
          <div className="hidden md:block md:col-span-1 md:flex md:flex-col md:space-y-4 md:mr-2">
            <img
              onClick={(e) =>
                slideImage("increase", 0, count, setCount, pImages)
              }
              className={`${
                count === 0 ? "" : "opacity-25"
              } cursor-pointer w-20 h-20 object-cover object-center`}
              src={`${apiURL}/uploads/products/${sProduct.pImages[0]}`}
              alt={`${sProduct.pName} thumbnail`}
            />
            <img
              onClick={(e) =>
                slideImage("increase", 1, count, setCount, pImages)
              }
              className={`${
                count === 1 ? "" : "opacity-25"
              } cursor-pointer w-20 h-20 object-cover object-center`}
              src={`${apiURL}/uploads/products/${sProduct.pImages[1]}`}
              alt={`${sProduct.pName} thumbnail`}
            />
          </div>
          <div className="col-span-2 md:col-span-7">
            <div className="relative">
              <img
                className="w-full"
                src={`${apiURL}/uploads/products/${sProduct.pImages[count]}`}
                alt={sProduct.pName}
              />
              <div className="absolute inset-0 flex justify-between items-center mb-4">
                <svg
                  onClick={(e) =>
                    slideImage("decrease", null, count, setCount, pImages)
                  }
                  className="flex justify-center  w-12 h-12 text-gray-700 opacity-25 cursor-pointer hover:text-yellow-700 hover:opacity-100"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
                <svg
                  onClick={(e) =>
                    slideImage("increase", null, count, setCount, pImages)
                  }
                  className="flex justify-center  w-12 h-12 text-gray-700 opacity-25 cursor-pointer hover:text-yellow-700 hover:opacity-100"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </div>
            </div>
          </div>
          <div className="col-span-2 mt-8 md:mt-0 md:col-span-4 md:ml-6 lg:ml-12">
            <div className="flex flex-col leading-8">
              <div className="text-2xl tracking-wider">{sProduct.pName}</div>
              <div className="flex justify-between items-center">
                <span className="text-xl tracking-wider text-yellow-700">
                  {formatINR(sProduct.pPrice)}
                </span>
                <span>
                  <svg
                    onClick={(e) => isWishReq(e, sProduct._id, setWlist)}
                    className={`${
                      isWish(sProduct._id, wList) && "hidden"
                    } w-5 h-5 md:w-6 md:h-6 cursor-pointer text-yellow-700`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                    />
                  </svg>
                  <svg
                    onClick={(e) => unWishReq(e, sProduct._id, setWlist)}
                    className={`${
                      !isWish(sProduct._id, wList) && "hidden"
                    } w-5 h-5 md:w-6 md:h-6 cursor-pointer text-yellow-700`}
                    fill="currentColor"
                    viewBox="0 0 20 20"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      fillRule="evenodd"
                      d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z"
                      clipRule="evenodd"
                    />
                  </svg>
                </span>
              </div>
            </div>
            <div className="my-4 md:my-6 text-gray-600">
              {sProduct.pDescription}
            </div>
            <div className="my-4 md:my-6">
              {(sProduct.variants || []).length > 0 && <label className="block mb-4">Size / Color<select className="border p-2 w-full" value={variantId} onChange={(e) => { setVariantId(e.target.value); setQuantitiy(1); setCartMessage(''); }}><option value="">Select a variant</option>{sProduct.variants.map((v) => <option key={v._id} value={v._id} disabled={v.stock < 1}>{[v.size, v.color, v.sku].filter(Boolean).join(' / ')} · {v.stock} available</option>)}</select></label>}
              <div className="flex justify-between items-center px-4 py-2 border">
                <label htmlFor="product-quantity">Quantity</label>
                <input id="product-quantity" type="number" min="1" max={available || 1} value={quantitiy} className="border p-2 w-20" onChange={(e) => setQuantitiy(Math.max(1, Math.min(available || 1, Number(e.target.value) || 1)))} />
              </div>
              <Feature name="checkout" fallback={<p>New orders are currently unavailable.</p>}><div className="product-action-row">
                <button type="button" disabled={!available} onClick={saveCartLine} className="product-action-button product-cart-button" style={{ background: '#303031', opacity: available ? 1 : 0.5 }}>Add to cart</button>
                <button type="button" disabled={!available} onClick={buyNow} className="product-action-button product-buy-button" style={{ opacity: available ? 1 : 0.5 }}>Buy now</button>
              </div>
              </Feature>{!available && <p>{(sProduct.variants || []).length && !variantId ? 'Choose your size and color above.' : 'Out of stock'}</p>}
              {cartMessage && <p role="status">{cartMessage}</p>}

            </div>
          </div>
        </div>
      </section>
      {/* Product Details Section two */}
      <ProductDetailsSectionTwo />
    </Fragment>
  );
};

export default ProductDetailsSection;
