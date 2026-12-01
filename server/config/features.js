// Entitlements are separate from shop settings and staff permissions.
const definitions = [
  ['catalog', 'Products & categories', 'Catalog', 'Manage products, prices, photos and categories.'],
  ['inventory', 'Stock & variants', 'Catalog', 'Manage sizes, colors, stock counts and stock history.'],
  ['csv', 'Product CSV import / export', 'Catalog', 'Import and export the product catalog.', ['catalog']],
  ['seo', 'Search previews & item costs', 'Catalog', 'Edit product and category search previews, HSN codes and private item costs.', ['catalog']],
  ['reviews', 'Customer reviews', 'Catalog', 'Submit, view and moderate product reviews.'],
  ['orders', 'Order management', 'Orders', 'View and manage shop orders.'],
  ['checkout', 'Accept new orders', 'Orders', 'Allow customers to place new orders. Existing orders stay saved.'],
  ['onlinePayments', 'Online checkout payments', 'Orders', 'Accept new online payments through the configured provider.', ['checkout']],
  ['cod', 'Cash on delivery', 'Orders', 'Allow the shop to offer cash on delivery.', ['checkout', 'payments']],
  ['tracking', 'Order lookup', 'Orders', 'Let customers find orders from the Track order button.'],
  ['shipping', 'Shipping & fulfillment', 'Orders', 'Assign couriers, print address labels and manage shipments.', ['orders']],
  ['returns', 'Returns & exchanges', 'Orders', 'Customer requests and admin return/exchange decisions.', ['orders']],
  ['payments', 'Payments & refunds', 'Orders', 'Manage payment records, COD verification and refunds.', ['orders']],
  ['invoices', 'Invoice downloads', 'Orders', 'Download and print saved order invoices.'],
  ['customers', 'Customer management', 'Growth', 'View customer records and organize customer groups.'],
  ['campaigns', 'Email campaigns', 'Growth', 'Create and send campaigns to opted-in customers.'],
  ['recovery', 'Saved cart recovery', 'Growth', 'Save customer carts and send consent-based reminders.'],
  ['coupons', 'Discount coupons', 'Growth', 'Create and apply discount codes.'],
  ['reports', 'Reports & analytics', 'Growth', 'Sales reports, customer insights and session analytics.'],
  ['storefront', 'Homepage editing', 'Store settings', 'Edit homepage content and banners.'],
  ['navigation', 'Shop menu editing', 'Store settings', 'Change the shop navigation links.'],
  ['tax', 'Business & tax settings', 'Store settings', 'Configure invoice details and tax rules. Existing tax rules remain active.'],
  ['staff', 'Staff management', 'Store settings', 'Grant or remove shop staff access. Existing roles remain enforced.'],
  ['audit', 'Activity history', 'Store settings', 'View the shop audit log. Recording continues for accountability.'],
  ['integrations', 'Connection overview', 'Connections', 'View service setup status.'],
  ['courierSync', 'Automatic courier updates', 'Connections', 'Refresh shipments from Shiprocket or courier events.', ['shipping']],
  ['whatsapp', 'WhatsApp updates', 'Connections', 'Send order updates to opted-in customers.', ['orders']],
];
const catalog = definitions.map(([key, label, group, description, requires = []]) => ({ key, label, group, description, requires }));
const effective = (overrides = {}) => {
  const result = Object.fromEntries(catalog.map(({ key }) => [key, overrides[key] !== false]));
  for (let pass = 0; pass < catalog.length; pass++) for (const f of catalog) if (f.requires.some((key) => !result[key])) result[f.key] = false;
  return result;
};
const isSuperAdmin = (user) => Boolean(user && String(process.env.SUPER_ADMIN_USER_IDS || '').split(',').map((s) => s.trim()).filter(Boolean).includes(String(user._id)));
const load = async () => {
  const doc = await require('../models/featureControl').findById('store').lean();
  const overrides = doc?.features || {};
  return { features: effective(overrides), configured: Object.fromEntries(catalog.map(({ key }) => [key, overrides[key] !== false])), revision: doc?.revision || 0 };
};

// Match normalized route segments, never a query string or arbitrary substring.
const routeFeatures = (method, path, body = {}) => {
  path = path.split('?')[0].toLowerCase().replace(/\/+$/, '').replace(/\/[a-f0-9]{24}(?=\/|$)/gi, '/:id');
  if (/^\/api\/(features|super-admin)(\/|$)/.test(path)) return [];
  if (path === '/api/razorpay/webhook') return []; // Never drop an already-paid transaction's callback.
  if (/^\/api\/braintree\//.test(path) || path === '/api/razorpay/create-order') return ['onlinePayments'];
  // Online completion verifies an existing captured payment; allow it to finish after a switch changes.
  if (path === '/api/order/create-order') return body.paymentMethod === 'COD' ? ['cod'] : [];
  if (['/api/order/validate-stock', '/api/commerce/quote'].includes(path)) return ['checkout'];
  if (path === '/api/order/track') return ['tracking'];
  if (path === '/api/order/courier-webhook') return ['courierSync'];
  if (/^\/api\/order\/(get-all-orders|update-order|delete-order)$/.test(path)) return ['orders'];
  if (/^\/api\/product\/(add|edit|delete)-product$/.test(path) || /^\/api\/category\/(add|edit|delete)-category$/.test(path)) return ['catalog'];
  if (/^\/api\/product\/(add|delete)-review$/.test(path)) return ['reviews'];
  if (path === '/api/customize/dashboard-data') return ['reports'];
  if (/^\/api\/customize\/(upload|delete)-slide-image$/.test(path)) return ['storefront'];
  if (/^\/api\/catalog-tools\//.test(path)) return ['csv'];
  if (/^\/api\/coupons\//.test(path)) return ['coupons'];
  if (path === '/api/integrations') return ['integrations'];
  if (/^\/api\/integrations\/orders\/:id\/courier-sync$/.test(path)) return ['courierSync'];
  if (/^\/api\/integrations\/orders\/:id\/whatsapp$/.test(path)) return ['whatsapp'];
  const admin = path.match(/^\/api\/admin\/([^/]+)/)?.[1];
  if (admin) return [{ inventory: 'inventory', fulfillment: 'shipping', customers: 'customers', reviews: 'reviews', coupons: 'coupons', reports: 'reports', shipping: 'shipping', storefront: 'storefront' }[admin]].filter(Boolean);
  if (/^\/api\/(user\/all-user|user)$/.test(path)) return ['customers'];
  const c = path.replace(/^\/api\/commerce\//, '');
  if (c === path) return [];
  if (/^my\/orders\/:id\/return$/.test(c) || /^(my\/)?returns(\/|$)/.test(c)) return ['returns'];
  if (/^(my\/)?orders\/:id\/invoice$/.test(c)) return ['invoices'];
  if (c === 'my/cart') return ['recovery'];
  if (c === 'visit') return ['reports'];
  if (/^seo\//.test(c)) return ['seo'];
  if (/^(catalog|categories)\/:id\/seo$/.test(c)) return ['seo'];
  if (c === 'catalog/bulk') return ['catalog'];
  if (c === 'catalog-products') return ['catalog'];
  if (c === 'orders/bulk') return ['orders'];
  const section = c.split('/')[0];
  return [{ payments: 'payments', settings: 'tax', staff: 'staff', audit: 'audit', customers: 'customers', campaigns: 'campaigns', abandoned: 'recovery', recovery: 'recovery', analytics: 'reports', navigation: 'navigation' }[section]].filter(Boolean);
};
const gate = async (req, res, next) => {
  const required = routeFeatures(req.method, req.path, req.body);
  if (!required.length) return next();
  try {
    req.featureAccess = await load();
    const disabled = required.find((key) => !req.featureAccess.features[key]);
    if (disabled) return res.status(403).json({ code: 'FEATURE_DISABLED', feature: disabled, error: 'This feature is not enabled for this shop. Contact your service provider.' });
    next();
  } catch (e) { res.status(503).json({ error: 'Shop feature access is temporarily unavailable. Please try again.' }); }
};
module.exports = { catalog, effective, isSuperAdmin, load, routeFeatures, gate };
