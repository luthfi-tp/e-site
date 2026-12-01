const Razorpay = require("razorpay");
const crypto = require("crypto");
const { calculateOrder } = require("../config/orderPricing");

function getRazorpayInstance() {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
}

class RazorpayController {
  async createOrder(req, res) {
    try {
      if (req.body.couponCode && !(await require('../config/features').load()).features.coupons) return res.status(403).json({ error: 'Coupons are not enabled for this shop' });
      const pricing = await calculateOrder(req.body.allProduct, req.body.couponCode, req.body.state);
      const razorpay = getRazorpayInstance();
      const options = {
        amount: Math.round(pricing.totalAmount * 100), // amount in paise
        currency: "INR",
        receipt: `receipt_${Date.now()}`,
      };

      const order = await razorpay.orders.create(options);
      await require('../models/commerce').Payment.create({ user: req.userDetails._id, providerOrderId: order.id, amount: pricing.totalAmount, status: 'Started' });
      return res.json({ success: true, order, ...pricing, items: pricing.items.map(({ unitCost, ...item }) => item) });
    } catch (err) {
      console.error("Razorpay createOrder error:", err);
      return res.status(500).json({
        error: (err && err.error && err.error.description) || err.message || "Failed to create Razorpay order",
      });
    }
  }

  verifyPayment(req, res) {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        error: "Missing Razorpay payment verification parameters",
      });
    }

    try {
      const body = `${razorpay_order_id}|${razorpay_payment_id}`;
      const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(body)
        .digest("hex");

      const isAuthentic =
        expectedSignature.length === razorpay_signature.length &&
        crypto.timingSafeEqual(
          Buffer.from(expectedSignature, "utf8"),
          Buffer.from(razorpay_signature, "utf8")
        );

      if (isAuthentic) {
        return res.json({
          success: true,
          paymentId: razorpay_payment_id,
          orderId: razorpay_order_id,
        });
      }

      return res.status(400).json({
        success: false,
        error: "Payment signature verification failed",
      });
    } catch (err) {
      console.error("Razorpay verifyPayment error:", err);
      return res.status(500).json({
        success: false,
        error: "Error verifying payment signature",
      });
    }
  }
}

const razorpayController = new RazorpayController();
module.exports = razorpayController;
