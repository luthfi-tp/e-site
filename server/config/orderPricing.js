const productModel = require("../models/products");
const couponModel = require("../models/coupons");
const settingsModel = require("../models/storeSettings");

exports.calculateOrder = async (cart, couponCode, state) => {
  if (!Array.isArray(cart) || !cart.length) throw new Error("Your cart is empty");
  const quantities = {};
  cart.forEach((item) => {
    const id = String(item.id || item._id || "");
    const quantity = Number(item.quantitiy || item.quantity || 0);
    if (!id || !Number.isInteger(quantity) || quantity < 1) throw new Error("Your cart contains an invalid quantity");
    const key = `${id}:${item.variantId || ''}`;
    quantities[key] = (quantities[key] || 0) + quantity;
  });
  const products = await productModel.find({ _id: { $in: Object.keys(quantities).map((key) => key.split(':')[0]) } }).select("pName pPrice pQuantity pStatus variants costPrice hsn").lean();
  const byId = products.reduce((map, product) => { map[String(product._id)] = product; return map; }, {});
  const items = Object.keys(quantities).map((key) => {
    const [id, variantId] = key.split(':');
    const product = byId[id];
    const quantity = quantities[key];
    if (!product) throw new Error("A product in your cart is no longer available");
    if (product.pStatus && product.pStatus !== 'Active') throw new Error('A product is no longer for sale');
    if (product.pQuantity < quantity) throw new Error(`${product.pName} does not have enough stock`);
    const variant = (product.variants || []).find((v) => String(v._id) === variantId);
    if ((product.variants || []).length && (!variant || variant.stock < quantity)) throw new Error(`Select an available size/color for ${product.pName}`);
    return { id: product._id, quantitiy: quantity, product, variantId: variant ? String(variant._id) : '', variantLabel: variant ? [variant.size, variant.color, variant.sku].filter(Boolean).join(' / ') : '' };
  });
  for (const product of products) {
    const totalQuantity = items.filter((item) => String(item.id) === String(product._id)).reduce((sum, item) => sum + item.quantitiy, 0);
    if (totalQuantity > product.pQuantity) throw new Error(`${product.pName} does not have enough stock`);
  }
  const subtotal = Math.round(items.reduce((sum, item) => sum + Number(item.product.pPrice) * item.quantitiy, 0) * 100) / 100;
  let discount = 0;
  if (couponCode) {
    const coupon = await couponModel.findOne({ code: String(couponCode).trim().toUpperCase(), enabled: true }).lean();
    const now = new Date();
    if (!coupon || (coupon.startsAt && coupon.startsAt > now) || (coupon.expiresAt && coupon.expiresAt < now)) throw new Error("Coupon is invalid or expired");
    if (subtotal < Number(coupon.minimumAmount || 0)) throw new Error(`Minimum order amount is ₹${coupon.minimumAmount}`);
    discount = Math.min(subtotal, coupon.discountType === "percentage" ? subtotal * coupon.discountValue / 100 : coupon.discountValue);
  }
  discount = Math.round(discount * 100) / 100;
  const settings = await settingsModel.findOne({ key: "store" }).lean();
  const threshold = Number((settings && settings.freeShippingThreshold) || 0);
  const flatCharge = Number((settings && settings.flatDeliveryCharge) || 0);
  const shippingCharge = threshold > 0 && subtotal >= threshold ? 0 : flatCharge;
  const tax = require('./commerceRules').tax(settings, state, subtotal - discount);
  const totalAmount = Math.round((subtotal - discount + shippingCharge + tax.amount) * 100) / 100;
  if (totalAmount <= 0) throw new Error("Order total must be greater than zero");
  return { items: items.map(({ id, quantitiy, variantId, variantLabel, product }) => ({ id, quantitiy, variantId, variantLabel, name: product.pName, unitPrice: product.pPrice, unitCost: product.costPrice, hsn: product.hsn })), subtotal, discount: Math.round(discount * 100) / 100, shippingCharge, tax, totalAmount };
};
