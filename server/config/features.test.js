const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = require('crypto').randomBytes(48).toString('hex');
const policy = require('./features');
const Control = require('../models/featureControl');
const User = require('../models/users');
const router = require('../routes/superAdmin');
const response = () => ({ statusCode: 200, status(code) { this.statusCode = code; return this; }, set() { return this; }, json(body) { this.body = body; return this; } });

test('login guard rejects missing tokens and tokens forged with the former public secret', () => {
  const guard = require('../middleware/auth').loginCheck;
  const forged = require('jsonwebtoken').sign({ _id: 'b'.repeat(24), role: 1 }, 'SecretKey');
  for (const headers of [{}, { token: forged }, { token: 'invalid-token' }]) {
    const res = response(); let advanced = false;
    guard({ headers }, res, () => { advanced = true; });
    assert.equal(res.statusCode, 401); assert.equal(advanced, false);
  }
});

test('no configured seller account grants no super-admin access, including shop owners', () => {
  const original = process.env.SUPER_ADMIN_USER_IDS;
  delete process.env.SUPER_ADMIN_USER_IDS;
  assert.equal(policy.isSuperAdmin({ _id: 'a'.repeat(24), userRole: 1, email: 'owner@example.com' }), false);
  process.env.SUPER_ADMIN_USER_IDS = 'b'.repeat(24);
  assert.equal(policy.isSuperAdmin({ _id: 'a'.repeat(24), userRole: 1, role: 'superadmin' }), false);
  assert.equal(policy.isSuperAdmin({ _id: 'b'.repeat(24) }), true);
  if (original === undefined) delete process.env.SUPER_ADMIN_USER_IDS; else process.env.SUPER_ADMIN_USER_IDS = original;
});
test('disabling a parent disables dependent capabilities, and re-enabling preserves choices', () => {
  const off = policy.effective({ orders: false, checkout: false, csv: false });
  for (const key of ['shipping', 'courierSync', 'returns', 'payments', 'whatsapp', 'cod', 'onlinePayments']) assert.equal(off[key], false, key);
  assert.equal(off.catalog, true);
  const on = policy.effective({ orders: true, checkout: true, csv: false });
  assert.equal(on.courierSync, true); assert.equal(on.csv, false);
});
test('legacy routes, mixed case, query strings, and customer routes cannot bypass feature gates', () => {
  const id = 'a'.repeat(24);
  const cases = [
    ['POST', '/API/Admin/Inventory/STOCK/?ignore=1', 'inventory'],
    ['POST', '/api/product/add-product', 'catalog'],
    ['POST', '/api/category/delete-category', 'catalog'],
    ['PATCH', `/api/admin/fulfillment/${id}`, 'shipping'],
    ['POST', `/api/commerce/my/orders/${id}/return`, 'returns'],
    ['GET', `/api/commerce/my/orders/${id}/invoice`, 'invoices'],
    ['POST', '/api/catalog-tools/import', 'csv'],
    ['PATCH', '/api/commerce/staff', 'staff'],
    ['POST', '/api/razorpay/create-order', 'onlinePayments'],
    ['POST', '/api/braintree/payment', 'onlinePayments'],
    ['POST', '/api/coupons/validate', 'coupons'],
    ['GET', '/api/admin/customers', 'customers'],
    ['POST', '/api/customize/dashboard-data', 'reports'],
    ['POST', `/api/integrations/orders/${id}/whatsapp`, 'whatsapp'],
  ];
  for (const [method, path, expected] of cases) assert.deepEqual(policy.routeFeatures(method, path), [expected], path);
  assert.deepEqual(policy.routeFeatures('POST', '/api/order/create-order', { paymentMethod: 'COD' }), ['cod']);
  assert.deepEqual(policy.routeFeatures('POST', '/api/razorpay/webhook'), []);
  assert.deepEqual(policy.routeFeatures('POST', '/api/order/create-order', { paymentMethod: 'Online' }), []);
});
test('disabled APIs reject even owner calls and fail closed when the policy store is unavailable', async () => {
  const original = Control.findById;
  try {
    Control.findById = () => ({ lean: async () => ({ features: { payments: false } }) });
    let advanced = false; const res = response();
    await policy.gate({ method: 'POST', path: `/api/commerce/payments/${'a'.repeat(24)}/refund`, body: {}, isOwner: true }, res, () => { advanced = true; });
    assert.equal(res.statusCode, 403); assert.equal(advanced, false); assert.equal(res.body.code, 'FEATURE_DISABLED');
    Control.findById = () => ({ lean: async () => { throw new Error('Database unavailable'); } });
    const down = response(); await policy.gate({ method: 'GET', path: '/api/admin/inventory' }, down, () => { advanced = true; });
    assert.equal(down.statusCode, 503); assert.equal(advanced, false);
  } finally { Control.findById = original; }
});
test('super-admin router rejects ordinary shop admins using database identity', async () => {
  const original = User.findById, env = process.env.SUPER_ADMIN_USER_IDS;
  try {
    process.env.SUPER_ADMIN_USER_IDS = 'b'.repeat(24);
    User.findById = () => ({ select: async () => ({ _id: 'a'.repeat(24), userRole: 1 }) });
    let advanced = false; const res = response();
    await router.stack[1].handle({ userDetails: { _id: 'a'.repeat(24), role: 1, superAdmin: true } }, res, () => { advanced = true; });
    assert.equal(res.statusCode, 403); assert.equal(advanced, false);
    User.findById = () => ({ select: async () => ({ _id: 'b'.repeat(24) }) });
    await router.stack[1].handle({ userDetails: { _id: 'b'.repeat(24) } }, response(), () => { advanced = true; });
    assert.equal(advanced, true);
  } finally { User.findById = original; if (env === undefined) delete process.env.SUPER_ADMIN_USER_IDS; else process.env.SUPER_ADMIN_USER_IDS = env; }
});
test('switch endpoint rejects unknown fields, non-booleans and stale revisions', async () => {
  const handler = router.stack.find((layer) => layer.route?.methods.patch).route.stack[0].handle;
  for (const body of [{ features: { superAdmin: true }, revision: 0 }, { features: { orders: 'false' }, revision: 0 }, { features: {}, revision: -1 }]) {
    const res = response(); await handler({ body }, res); assert.equal(res.statusCode, 400);
  }
  const original = Control.findById;
  try {
    Control.findById = () => ({ lean: async () => ({ features: {}, revision: 4 }) });
    const res = response(); await handler({ body: { features: { orders: false }, revision: 3 } }, res); assert.equal(res.statusCode, 409);
  } finally { Control.findById = original; }
});
