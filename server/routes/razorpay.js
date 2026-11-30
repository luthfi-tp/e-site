const express = require("express");
const router = express.Router();
const razorpayController = require("../controller/razorpay");
const { loginCheck } = require('../middleware/auth');
router.post('/razorpay/webhook', require('../controller/paymentWebhook'));

router.post("/razorpay/create-order", loginCheck, razorpayController.createOrder);
router.post("/razorpay/verify-payment", loginCheck, razorpayController.verifyPayment);

module.exports = router;
