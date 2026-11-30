const express = require("express");
const router = express.Router();
const ordersController = require("../controller/orders");
const { loginCheck, isAdmin } = require("../middleware/auth");

// Limit anonymous order lookups without exposing whether an ID exists.
const attempts = new Map();
const limitTracking = (req, res, next) => {
  const now = Date.now();
  for (const [key, entry] of attempts) if (entry.expires <= now) attempts.delete(key);
  const key = req.ip;
  const entry = attempts.get(key) || { count: 0, expires: now + 15 * 60 * 1000 };
  entry.count += 1;
  attempts.set(key, entry);
  if (entry.count > 10) return res.status(429).json({ error: "Too many attempts. Please try again later." });
  next();
};
router.post("/track", limitTracking, ordersController.trackOrder);
router.post('/courier-webhook', require('../controller/operations').webhook);

router.get("/get-all-orders", loginCheck, isAdmin, ordersController.getAllOrders);
router.post("/order-by-user", loginCheck, ordersController.getOrderByUser);

router.post("/validate-stock", loginCheck, ordersController.validateStock);
router.post("/create-order", loginCheck, ordersController.postCreateOrder);
router.post("/update-order", loginCheck, isAdmin, ordersController.postUpdateOrder);
router.post("/delete-order", loginCheck, isAdmin, ordersController.postDeleteOrder);

module.exports = router;
