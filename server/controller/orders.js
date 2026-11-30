const orderModel = require("../models/orders");
const productModel = require("../models/products");
const Razorpay = require("razorpay");
const userModel = require("../models/users");
const notifications = require("../config/notifications");
const { calculateOrder } = require("../config/orderPricing");

class Order {
  async validateStock(req, res) {
    const items = req.body.allProduct;
    if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: "Your cart is empty" });
    try {
      for (const item of items) {
        const id = item.id || item._id;
        const quantity = Number(item.quantitiy || item.quantity || 0);
        const product = id && await productModel.findById(id).select("pName pQuantity");
        if (!product || !Number.isInteger(quantity) || quantity < 1 || product.pQuantity < quantity) return res.status(409).json({ error: `${product ? product.pName : "A product"} does not have enough stock` });
      }
      return res.json({ available: true });
    } catch (error) { return res.status(400).json({ error: "Unable to validate cart stock" }); }
  }

  async getAllOrders(req, res) {
    try {
      let Orders = await orderModel
        .find({})
        .populate("allProduct.id", "pName pImages pPrice")
        .populate("user", "name email")
        .sort({ _id: -1 });
      if (Orders) {
        return res.json({ Orders });
      }
    } catch (err) {
      console.log(err);
    }
  }

  async getOrderByUser(req, res) {
    let { uId } = req.body;
    if (!req.userDetails || String(req.userDetails._id) !== String(uId)) return res.status(403).json({ error: "Access denied" });
    if (!uId) {
      return res.json({ message: "All filled must be required" });
    } else {
      try {
        let Order = await orderModel
          .find({ user: uId })
          .populate("allProduct.id", "pName pImages pPrice")
          .populate("user", "name email")
          .sort({ _id: -1 });
        if (Order) {
          return res.json({ Order });
        }
      } catch (err) {
        console.log(err);
      }
    }
  }

  async postCreateOrder(req, res) {
    let { allProduct, user, amount, transactionId, address, phone, customerName, city, state, postalCode, shippingCharge, couponCode } = req.body;
    if (!req.userDetails || String(req.userDetails._id) !== String(user)) {
      return res.status(403).json({ error: "You can only place orders for your account" });
    }
    if (
      !allProduct ||
      !user ||
      !Number.isFinite(Number(amount)) || Number(amount) <= 0 ||
      !transactionId ||
      !address ||
      !phone || !customerName || !city || !state || !/^\d{6}$/.test(String(postalCode || ""))
    ) {
      return res.json({ message: "All filled must be required" });
    } else {
      const decremented = [];
      try {
        const pricing = await calculateOrder(allProduct, couponCode);
        const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
        const payment = await razorpay.payments.fetch(transactionId);
        if (!payment || payment.status !== "captured" || Number(payment.amount) !== Math.round(pricing.totalAmount * 100) || payment.currency !== "INR") {
          return res.status(402).json({ error: "Payment could not be confirmed" });
        }
        const quantities = pricing.items.reduce((map, item) => { map[String(item.id)] = item.quantitiy; return map; }, {});
        for (const id of Object.keys(quantities)) {
          const quantity = quantities[id];
          const updated = await productModel.findOneAndUpdate(
            { _id: id, pQuantity: { $gte: quantity } },
            { $inc: { pQuantity: -quantity, pSold: quantity } },
            { new: true }
          );
          if (!updated) {
            for (const item of decremented) await productModel.findByIdAndUpdate(item.id, { $inc: { pQuantity: item.quantity, pSold: -item.quantity } });
            return res.status(409).json({ error: "Some items no longer have enough stock" });
          }
          decremented.push({ id, quantity });
        }
        let newOrder = new orderModel({
          allProduct: pricing.items,
          user,
          amount: pricing.totalAmount,
          transactionId,
          paymentStatus: "Paid",
          address,
          customerName: customerName || "",
          city: city || "",
          state: state || "",
          postalCode: postalCode || "",
          shippingCharge: pricing.shippingCharge,
          phone,
        });
        let save = await newOrder.save();
        if (save) {
          // Notification lookup/delivery must not turn a successfully saved order
          // into a failed checkout (or restore stock after the order exists).
          userModel.findById(user).select("name email").then((customer) => {
            notifications.sendOrderConfirmation(save, customer || { name: customerName, email: "" });
          }).catch((error) => console.error("Could not load order notification recipient:", error.message));
          return res.json({ success: "Order created successfully" });
        }
      } catch (err) {
        for (const item of decremented) await productModel.findByIdAndUpdate(item.id, { $inc: { pQuantity: item.quantity, pSold: -item.quantity } });
        return res.status(500).json({ error: err.message || "Unable to save order" });
      }
    }
  }

  async postUpdateOrder(req, res) {
    let { oId, status } = req.body;
    const allowedStatuses = ["Confirmed", "Not processed", "Processing", "Packed", "Shipped", "Delivered", "Cancelled"];
    if (!oId || !allowedStatuses.includes(status)) {
      return res.json({ message: "All filled must be required" });
    } else {
      try {
        const updated = await orderModel.findByIdAndUpdate(oId, { status, updatedAt: Date.now() }, { new: true, runValidators: true }).populate("user", "name email");
        if (!updated) return res.status(404).json({ error: "Order not found" });
        notifications.sendStatusUpdate(updated);
        return res.json({ success: "Order updated successfully" });
      } catch (error) { return res.status(400).json({ error: "Unable to update order" }); }
    }
  }

  async postDeleteOrder(req, res) {
    let { oId } = req.body;
    if (!oId) {
      return res.json({ error: "All filled must be required" });
    } else {
      try {
        let deleteOrder = await orderModel.findByIdAndDelete(oId);
        if (deleteOrder) {
          return res.json({ success: "Order deleted successfully" });
        }
      } catch (error) {
        console.log(error);
      }
    }
  }
}

const ordersController = new Order();
module.exports = ordersController;
