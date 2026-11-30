const productModel = require("../models/products");
const couponModel = require("../models/coupons");
const settingsModel = require("../models/storeSettings");

exports.calculateOrder = async (cart, couponCode) => {
  if (!Array.isArray(cart) || !cart.length) throw new Error("Your cart is empty");
  const quantities = {};
  cart.forEach((item) => {
    const id = String(item.id || item._id || "");
    const quantity = Number(item.quantitiy || item.quantity || 0);
    if (!id || !Number.isInteger(quantity) || quantity < 1) throw new Error("Your cart contains an invalid quantity");
    quantities[id] = (quantities[id] || 0) + quantity;
  });
  const products = await productModel.find({ _id: { $in: Object.keys(quantities) } }).select("pName pPrice pQuantity").lean();
  const byId = products.reduce((map, product) => { map[String(product._id)] = product; return map; }, {});
  const items = Object.keys(quantities).map((id) => {
    const product = byId[id];
    const quantity = quantities[id];
    if (!product) throw new Error("A product in your cart is no longer available");
    if (product.pQuantity < quantity) throw new Error(`${product.pName} does not have enough stock`);
    return { id: product._id, quantitiy: quantity, product };
  });
  const subtotal = items.reduce((sum, item) => sum + Number(item.product.pPrice) * item.quantitiy, 0);
  let discount = 0;
  if (couponCode) {
    const coupon = await couponModel.findOne({ code: String(couponCode).trim().toUpperCase(), enabled: true }).lean();
    const now = new Date();
    if (!coupon || (coupon.startsAt && coupon.startsAt > now) || (coupon.expiresAt && coupon.expiresAt < now)) throw new Error("Coupon is invalid or expired");
    if (subtotal < Number(coupon.minimumAmount || 0)) throw new Error(`Minimum order amount is ₹${coupon.minimumAmount}`);
    discount = Math.min(subtotal, coupon.discountType === "percentage" ? subtotal * coupon.discountValue / 100 : coupon.discountValue);
  }
  const settings = await settingsModel.findOne({ key: "store" }).lean();
  const threshold = Number((settings && settings.freeShippingThreshold) || 0);
  const flatCharge = Number((settings && settings.flatDeliveryCharge) || 0);
  const shippingCharge = threshold > 0 && subtotal >= threshold ? 0 : flatCharge;
  const totalAmount = Math.round((subtotal - discount + shippingCharge) * 100) / 100;
  if (totalAmount <= 0) throw new Error("Order total must be greater than zero");
  return { items: items.map(({ id, quantitiy }) => ({ id, quantitiy })), subtotal, discount: Math.round(discount * 100) / 100, shippingCharge, totalAmount };
};
