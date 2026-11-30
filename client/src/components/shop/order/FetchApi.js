import axios from "axios";
const apiURL = process.env.REACT_APP_API_URL;

export const createRazorpayOrder = async (allProduct, couponCode, state) => {
  try {
    let res = await axios.post(`${apiURL}/api/razorpay/create-order`, {
      allProduct,
      couponCode,
      state,
    });
    return res.data;
  } catch (error) {
    console.log(error);
    return {
      error:
        (error.response && error.response.data && error.response.data.error) ||
        "Failed to initiate Razorpay order",
    };
  }
};

export const verifyRazorpayPayment = async (paymentData) => {
  try {
    let res = await axios.post(
      `${apiURL}/api/razorpay/verify-payment`,
      paymentData
    );
    return res.data;
  } catch (error) {
    console.log(error);
    return {
      success: false,
      error:
        (error.response && error.response.data && error.response.data.error) ||
        "Payment verification failed",
    };
  }
};

export const createOrder = async (orderData) => {
  try {
    let res = await axios.post(`${apiURL}/api/order/create-order`, orderData);
    return res.data;
  } catch (error) {
    console.log(error);
  }
};

export const validateOrderStock = async (allProduct) => {
  try {
    const res = await axios.post(`${apiURL}/api/order/validate-stock`, { allProduct });
    return res.data;
  } catch (error) {
    return { error: (error.response && error.response.data && error.response.data.error) || "Unable to verify item stock" };
  }
};
