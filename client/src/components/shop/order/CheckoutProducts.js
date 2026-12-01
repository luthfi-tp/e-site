import React, { Fragment, useEffect, useContext, useState } from "react";
import { useHistory } from "react-router-dom";
import { LayoutContext } from "../layout";
import { totalCost } from "../partials/Mixins";

import { cartListProduct } from "../partials/FetchApi";
import { fetchData, pay } from "./Action";
import axios from "axios";
import { formatINR } from "../../../utils/currency";

import { Feature, useFeatures } from '../../FeatureAccess';
const apiURL = process.env.REACT_APP_API_URL;
const INDIA_STATES = ["Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry"];

export const CheckoutComponent = (props) => {
  const { features } = useFeatures();
  const history = useHistory();
  const { data, dispatch } = useContext(LayoutContext);

  const [state, setState] = useState({
    customerName: "",
    address: "",
    phone: "",
    city: "",
    state: "",
    postalCode: "",
    error: false,
    success: false,
  });
  const [couponCode, setCouponCode] = useState("");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [appliedCouponCode, setAppliedCouponCode] = useState("");
  const [couponMessage, setCouponMessage] = useState("");
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [pinStatus, setPinStatus] = useState("");
  const [quote, setQuote] = useState(null), [quoteError, setQuoteError] = useState(''), [options, setOptions] = useState({ codEnabled: false });
  useEffect(() => { axios.get(`${apiURL}/api/commerce/public`).then((r) => setOptions(r.data)).catch(() => {}); }, []);
  useEffect(() => {
    let active = true; setQuote(null); setQuoteError('');
    const timer = setTimeout(() => axios.post(`${apiURL}/api/commerce/quote`, { items: JSON.parse(localStorage.getItem('cart') || '[]'), state: state.state, couponCode: appliedCouponCode }).then((r) => { if (active) setQuote(r.data); }).catch((e) => { if (active) setQuoteError(e.response?.data?.error || 'Unable to calculate total'); }), 300);
    return () => { active = false; clearTimeout(timer); };
  }, [state.state, appliedCouponCode]);
  useEffect(() => {
    if (!features.coupons) { setAppliedCouponCode(''); setCouponCode(''); setCouponDiscount(0); setCouponMessage(''); }
    setState((previous) => ({ ...previous, paymentMethod: features.onlinePayments ? (features.cod && options.codEnabled ? previous.paymentMethod || 'Online' : 'Online') : 'COD' }));
  }, [features.coupons, features.onlinePayments, features.cod, options.codEnabled]);
  const applyCoupon = async () => {
    try {
      const result = await axios.post(`${apiURL}/api/coupons/validate`, { code: couponCode, subtotal: totalCost() });
      setCouponDiscount(result.data.discount || 0);
      setAppliedCouponCode(result.data.code || "");
      setCouponMessage(`Coupon ${result.data.code} applied`);
    } catch (error) {
      setCouponDiscount(0);
      setAppliedCouponCode("");
      setCouponMessage((error.response && error.response.data && error.response.data.error) || "Unable to validate coupon");
    }
  };

  useEffect(() => {
    fetchData(cartListProduct, dispatch);
    try {
      const session = JSON.parse(localStorage.getItem("jwt") || "null");
      const userId = session && session.user && session.user._id;
      if (userId) axios.post(`${apiURL}/api/user/signle-user`, { uId: userId }).then((response) => setSavedAddresses(response.data.User?.addresses || [])).catch(() => {});
    } catch (error) { /* Ignore invalid local session data. */ }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const pin = String(state.postalCode || "").replace(/\D/g, "").slice(0, 6);
    if (pin !== state.postalCode) {
      setState((previous) => ({ ...previous, postalCode: pin }));
    }
    if (pin.length !== 6) {
      setPinStatus("");
      return undefined;
    }
    let active = true;
    setPinStatus("Finding location…");
    fetch(`https://api.postalpincode.in/pincode/${pin}`)
      .then((response) => response.json())
      .then((result) => {
        const office = result && result[0] && result[0].PostOffice && result[0].PostOffice[0];
        if (!active) return;
        if (!office) {
          setPinStatus("PIN code not found");
          return;
        }
        setState((previous) => ({ ...previous, city: office.District || office.Block || previous.city, state: office.State || previous.state }));
        setPinStatus(`${office.District || office.State} selected`);
      })
      .catch(() => active && setPinStatus("Could not identify this PIN code"));
    return () => { active = false; };
  }, [state.postalCode]);

  if (data.loading) {
    return (
      <div className="flex items-center justify-center h-screen">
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
        Please wait untill finish
      </div>
    );
  }
  return (
    <Fragment>
      <section className="mx-4 mt-20 md:mx-12 md:mt-32 lg:mt-24">
        <div className="text-2xl mx-2">Order</div>
        {/* Product List */}
        <div className="flex flex-col md:flex md:space-x-2 md:flex-row">
          <div className="md:w-1/2">
            <CheckoutProducts products={data.cartProduct} />
          </div>
          <div className="w-full order-first md:order-last md:w-1/2">
            <div
              onBlur={(e) => setState({ ...state, error: false })}
              className="p-4 md:p-8"
            >
              {state.error ? (
                <div className="bg-red-200 py-2 px-4 rounded mb-4">
                  {state.error}
                </div>
              ) : (
                ""
              )}
              <div className="flex flex-col py-2">
                {savedAddresses.length > 0 && <label className="pb-2">Use a saved address<select className="border px-4 py-2 w-full mb-2" defaultValue="" onChange={(e) => { const saved = savedAddresses[Number(e.target.value)]; if (saved) setState({ ...state, customerName: saved.name || state.customerName, address: saved.address || "", phone: saved.phone || state.phone, city: saved.city || "", state: saved.state || "", postalCode: saved.postalCode || "", error: false }); }}><option value="">Enter a new address</option>{savedAddresses.map((saved, index) => <option value={index} key={index}>{saved.label || "Address"} · {[saved.city, saved.postalCode].filter(Boolean).join(" ")}</option>)}</select></label>}
                <label htmlFor="customerName" className="pb-2">Recipient name</label>
                <input value={state.customerName} onChange={(e) => setState({ ...state, customerName: e.target.value, error: false })} type="text" id="customerName" className="border px-4 py-2" placeholder="Full name" />
              </div>
              <div className="flex flex-col py-2">
                <label htmlFor="address" className="pb-2">
                  Delivery Address
                </label>
                <input
                  value={state.address}
                  onChange={(e) =>
                    setState({
                      ...state,
                      address: e.target.value,
                      error: false,
                    })
                  }
                  type="text"
                  id="address"
                  className="border px-4 py-2"
                  placeholder="Address..."
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 py-2">
                <label className="flex flex-col">City<input value={state.city} onChange={(e) => setState({ ...state, city: e.target.value, error: false })} className="border px-4 py-2 mt-2" placeholder="City" /></label>
                <label className="flex flex-col">State<select value={state.state} onChange={(e) => setState({ ...state, state: e.target.value, error: false })} className="border px-4 py-2 mt-2 bg-white"><option value="">Select state</option>{INDIA_STATES.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
                <label className="flex flex-col">PIN code<input value={state.postalCode} onChange={(e) => setState({ ...state, postalCode: e.target.value.replace(/\D/g, "").slice(0, 6), error: false })} inputMode="numeric" maxLength="6" className="border px-4 py-2 mt-2" placeholder="6 digit PIN" />{pinStatus && <span className="text-xs text-gray-500 mt-1">{pinStatus}</span>}</label>
              </div>
              <div className="flex flex-col py-2 mb-4">
                <label htmlFor="phone" className="pb-2">
                  Phone
                </label>
                <input
                  value={state.phone}
                  onChange={(e) =>
                    setState({
                      ...state,
                      phone: e.target.value,
                      error: false,
                    })
                  }
                  type="tel"
                  inputMode="tel"
                  id="phone"
                  className="border px-4 py-2"
                  placeholder="+91"
                />
              </div>
              <Feature name="coupons"><div className="flex gap-2 mb-2">
                <input className="border px-3 py-2 flex-1" value={couponCode} onChange={(e) => { setCouponCode(e.target.value); setCouponDiscount(0); setAppliedCouponCode(""); setCouponMessage(""); }} placeholder="Coupon code" />
                <button type="button" onClick={applyCoupon} className="px-4 py-2 bg-gray-200 rounded">Apply</button>
              </div>
              </Feature>{couponMessage && <div className="text-sm text-gray-600 mb-2">{couponMessage}</div>}
              {couponDiscount > 0 && <div className="text-sm mb-3">Discount: −{formatINR(couponDiscount)}</div>}
              <div className="border rounded p-4 my-4">{quote ? <><p>Items: {formatINR(quote.subtotal)}</p><p>Discount: −{formatINR(quote.discount)}</p><p>Delivery: {formatINR(quote.shippingCharge)}</p><p>Tax ({quote.tax.rate}%): {formatINR(quote.tax.amount)}</p><strong>Total to pay: {formatINR(quote.totalAmount)}</strong></> : <p role="status">{quoteError || 'Calculating total…'}</p>}</div>
              {features.cod && options.codEnabled && <label className="block mb-4">Payment method<select className="border p-3 w-full" value={state.paymentMethod || 'Online'} onChange={(e) => setState({ ...state, paymentMethod: e.target.value })}>{features.onlinePayments && <option value="Online">Pay online (UPI / card)</option>}<option value="COD">Cash on delivery</option></select></label>}
              <button type="button" disabled={!quote || (!features.onlinePayments && !(features.cod && options.codEnabled))}
                onClick={(e) =>
                  quote && pay(data, dispatch, state, setState, () => quote.totalAmount, history, quote.shippingCharge, appliedCouponCode)
                }
                className="w-full px-4 py-2 text-center text-white font-semibold cursor-pointer"
                style={{ background: "#303031" }}
              >
                {state.paymentMethod === 'COD' ? 'Place cash-on-delivery order' : 'Pay now (UPI / Razorpay)'}
              </button>
            </div>
          </div>
        </div>
      </section>
    </Fragment>
  );
};

const CheckoutProducts = ({ products }) => {
  const history = useHistory();

  return (
    <Fragment>
      <div className="grid grid-cols-2 md:grid-cols-1">
        {products !== null && products.length > 0 ? (
          JSON.parse(localStorage.getItem("cart") || "[]").map((line, index) => {
            const product = products.find((p) => p._id === line.id);
            if (!product) return <p key={index}>An item is unavailable. Please update your cart.</p>;
            return (
              <div
                key={index}
                className="col-span-1 m-2 md:py-6 md:border-t md:border-b md:my-2 md:mx-0 md:flex md:items-center md:justify-between"
              >
                <div className="md:flex md:items-center md:space-x-4">
                  <img
                    onClick={(e) => history.push(`/products/${product._id}`)}
                    className="cursor-pointer md:h-20 md:w-20 object-cover object-center"
                    src={`${apiURL}/uploads/products/${product.pImages[0]}`}
                    alt="wishListproduct"
                  />
                  <div className="text-lg md:ml-6 truncate">
                    {product.pName}
                    <p className="text-sm text-gray-500">{line.variantLabel || ''}</p>
                  </div>
                  <div className="md:ml-6 font-semibold text-gray-600 text-sm">
                    Price : {formatINR(product.pPrice)}{" "}
                  </div>
                  <div className="md:ml-6 font-semibold text-gray-600 text-sm">
                    Quantity : {line.quantitiy}
                  </div>
                  <div className="font-semibold text-gray-600 text-sm">
                    Subtotal : {formatINR(line.quantitiy * product.pPrice)}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div>No product found for checkout</div>
        )}
      </div>
    </Fragment>
  );
};

export default CheckoutProducts;
