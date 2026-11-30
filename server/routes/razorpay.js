const express = require("express");
const router = express.Router();
const razorpayController = require("../controller/razorpay");

router.post("/razorpay/create-order", razorpayController.createOrder);
router.post("/razorpay/verify-payment", razorpayController.verifyPayment);

module.exports = router;
