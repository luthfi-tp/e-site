const express = require("express");
const router = express.Router();
const controller = require("../controller/admin");
const { loginCheck, isAdmin } = require("../middleware/auth");
const shippingController = require("../controller/shipping");

router.use(loginCheck, isAdmin);
router.get("/customers", controller.customers);
router.get("/reviews", controller.reviews);
router.patch("/reviews", controller.moderateReview);
router.get("/coupons", controller.coupons);
router.post("/coupons", controller.saveCoupon);
router.delete("/coupons/:id", controller.deleteCoupon);
router.get("/reports", controller.report);
router.patch("/shipping", shippingController.update);
module.exports = router;
