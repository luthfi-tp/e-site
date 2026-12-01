import {
  createOrder,
  createRazorpayOrder,
  verifyRazorpayPayment,
  validateOrderStock,
} from "./FetchApi";
import axios from 'axios';

export const fetchData = async (cartListProduct, dispatch) => {
  dispatch({ type: "loading", payload: true });
  try {
    let responseData = await cartListProduct();
    if (responseData && responseData.Products) {
      setTimeout(function () {
        dispatch({ type: "cartProduct", payload: responseData.Products });
        dispatch({ type: "loading", payload: false });
      }, 1000);
    }
  } catch (error) {
    console.log(error);
  }
};

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export const pay = async (
  data,
  dispatch,
  state,
  setState,
  totalCost,
  history,
  deliveryCharge,
  couponCode
) => {
  if (!state.customerName || !state.customerName.trim()) {
    setState({ ...state, error: "Please provide the recipient name" });
    return;
  }
  if (!state.address) {
    setState({ ...state, error: "Please provide your address" });
    return;
  }
  if (!state.phone) {
    setState({ ...state, error: "Please provide your phone number" });
    return;
  }
  if (!state.city || !state.state || !/^\d{6}$/.test(String(state.postalCode || ""))) {
    setState({ ...state, error: "Please provide your city, state and valid 6 digit PIN code" });
    return;
  }
  if (!/^[+0-9()\s-]{8,18}$/.test(String(state.phone))) {
    setState({ ...state, error: "Please provide a valid phone number" });
    return;
  }

  if (state.paymentMethod === 'COD') {
    dispatch({ type: 'loading', payload: true });
    try {
      const cart = JSON.parse(localStorage.getItem('cart') || '[]');
      const session = JSON.parse(localStorage.getItem('jwt') || '{}');
      const quote = await axios.post(`${process.env.REACT_APP_API_URL}/api/commerce/quote`, { items: cart, couponCode, state: state.state });
      let key = sessionStorage.getItem('hayroo-cod-key'); if (!key) { key = window.crypto.randomUUID(); sessionStorage.setItem('hayroo-cod-key', key); }
      const response = await axios.post(`${process.env.REACT_APP_API_URL}/api/order/create-order`, { ...state, allProduct: cart, user: session.user?._id, amount: quote.data.totalAmount, couponCode, paymentMethod: 'COD', checkoutKey: key, sessionId: sessionStorage.getItem('hayroo-session') });
      if (!response.data.success) throw new Error(response.data.error || response.data.message || 'Unable to place order');
      localStorage.setItem('cart', '[]'); sessionStorage.removeItem('hayroo-cod-key');
      dispatch({ type: 'cartProduct', payload: null }); dispatch({ type: 'cartTotalCost', payload: 0 }); dispatch({ type: 'inCart', payload: [] });
      dispatch({ type: 'orderSuccess', payload: { id: response.data.orderId, cod: true } }); history.push('/');
    } catch (e) { setState({ ...state, error: e.response?.data?.error || e.message }); }
    finally { dispatch({ type: 'loading', payload: false }); }
    return;
  }
  const razorpayKey = process.env.REACT_APP_RAZORPAY_KEY_ID;
  if (!razorpayKey) {
    setState({
      ...state,
      error: "Razorpay Key ID is missing in client configuration",
    });
    return;
  }

  const sdkLoaded = await loadRazorpayScript();
  if (!sdkLoaded) {
    setState({
      ...state,
      error: "Unable to load Razorpay Checkout. Please check your connection.",
    });
    return;
  }

  const cart = JSON.parse(localStorage.getItem("cart") || "[]");
  const stockCheck = await validateOrderStock(cart);
  if (!stockCheck || !stockCheck.available) {
    setState({ ...state, error: (stockCheck && stockCheck.error) || "Some items are out of stock" });
    return;
  }
  dispatch({ type: "loading", payload: true });

  const orderRes = await createRazorpayOrder(cart, couponCode, state.state);
  if (!orderRes || !orderRes.success || !orderRes.order) {
    dispatch({ type: "loading", payload: false });
    setState({
      ...state,
      error: (orderRes && orderRes.error) || "Failed to create payment order",
    });
    return;
  }
  const amount = Number(orderRes.totalAmount);

  const jwtData = JSON.parse(localStorage.getItem("jwt") || "{}");
  const user = jwtData.user || {};

  const options = {
    key: razorpayKey,
    amount: orderRes.order.amount,
    currency: orderRes.order.currency || "INR",
    name: "Hayroo",
    description: "Order Payment",
    order_id: orderRes.order.id,
    prefill: {
      name: user.name || "",
      email: user.email || "",
      contact: String(state.phone),
    },
    config: {
      display: {
        blocks: {
          upi: {
            name: "Pay via UPI",
            instruments: [{ method: "upi" }],
          },
        },
        sequence: ["block.upi", "block.card", "block.netbanking", "block.wallet"],
        preferences: {
          show_default_blocks: true,
        },
      },
    },
    theme: {
      color: "#303031",
    },
    modal: {
      ondismiss: () => {
        dispatch({ type: "loading", payload: false });
      },
    },
    handler: async (response) => {
      try {
        const verifyRes = await verifyRazorpayPayment({
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        });

        if (!verifyRes || !verifyRes.success) {
          dispatch({ type: "loading", payload: false });
          setState({
            ...state,
            error:
              (verifyRes && verifyRes.error) || "Payment verification failed",
          });
          return;
        }

        const orderData = {
          allProduct: JSON.parse(localStorage.getItem("cart")),
          user: user._id,
          sessionId: sessionStorage.getItem('hayroo-session'),
          amount: amount,
          transactionId: response.razorpay_payment_id,
          address: state.address,
          customerName: state.customerName.trim(),
          city: state.city.trim(),
          state: state.state.trim(),
          postalCode: String(state.postalCode).trim(),
          shippingCharge: Number(deliveryCharge || 0),
          couponCode,
          phone: state.phone,
        };

        const responseData = await createOrder(orderData);
        if (responseData && responseData.success) {
          localStorage.setItem("cart", JSON.stringify([]));
          dispatch({ type: "cartProduct", payload: null });
          dispatch({ type: "cartTotalCost", payload: null });
          dispatch({ type: "inCart", payload: [] });
          dispatch({ type: "orderSuccess", payload: responseData.orderId || true });
          dispatch({ type: "loading", payload: false });
          return history.push("/");
        } else {
          dispatch({ type: "loading", payload: false });
          setState({
            ...state,
            error:
              (responseData && (responseData.error || responseData.message)) ||
              "Order creation failed after payment",
          });
        }
      } catch (error) {
        console.log(error);
        dispatch({ type: "loading", payload: false });
        setState({
          ...state,
          error: "An error occurred while completing your order",
        });
      }
    },
  };

  const rzp = new window.Razorpay(options);
  rzp.on("payment.failed", (response) => {
    axios.post(`${process.env.REACT_APP_API_URL}/api/commerce/my/payment-failed`, { providerOrderId: orderRes.order.id, note: response.error?.description || 'Payment failed in checkout' }).catch(() => {});
    dispatch({ type: "loading", payload: false });
    setState({
      ...state,
      error:
        (response.error && response.error.description) ||
        "Payment failed. Please try again.",
    });
  });

  dispatch({ type: "loading", payload: false });
  rzp.open();
};
