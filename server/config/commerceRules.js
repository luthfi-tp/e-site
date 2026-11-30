const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
exports.money = money;
exports.tax = (settings, state, taxable) => {
  if (!settings || !settings.taxEnabled) return { amount: 0, rate: 0, cgst: 0, sgst: 0, igst: 0 };
  if (!state) throw new Error('Choose your delivery state to calculate tax');
  const override = (settings.stateTaxRates || []).find((row) => row.state.toLowerCase() === state.trim().toLowerCase());
  const rate = override ? override.rate : settings.taxRate;
  const amount = money(taxable * rate / 100);
  const local = String(settings.originState).toLowerCase() === state.trim().toLowerCase();
  return { amount, rate, cgst: local ? money(amount / 2) : 0, sgst: local ? money(amount - money(amount / 2)) : 0, igst: local ? 0 : amount };
};
exports.refundable = (order) => money(order.amount - (order.refunds || []).filter((r) => r.status !== 'failed').reduce((sum, r) => sum + r.amount, 0));
exports.returnTransitions = {
  Requested: ['Approved', 'Rejected'], Approved: ['Received'], Received: ['Refund pending', 'Exchange shipped', 'Completed'],
  'Refund pending': ['Completed'], 'Exchange shipped': ['Completed'], Completed: [], Rejected: []
};
exports.permissions = {
  manager: ['orders', 'returns', 'payments', 'catalog', 'inventory', 'customers', 'marketing', 'reports', 'storefront', 'shipping'],
  orders: ['orders', 'returns', 'shipping'], catalog: ['catalog', 'inventory'], marketing: ['customers', 'marketing'], viewer: ['reports']
};
exports.area = (path) => {
  path = path.split('?')[0].replace(/\/[a-f0-9]{24}(?=\/|$)/gi, '/:id');
  if (/\/integrations\/orders\/:id\/courier-sync$/.test(path)) return 'shipping';
  if (/\/integrations\/orders\/:id\/whatsapp$/.test(path)) return 'orders';
  if (/^\/api\/user(?:\/|$)/.test(path) || /delete-order/.test(path)) return 'settings';
  if (/review/.test(path)) return 'catalog';
  if (/coupon/.test(path)) return 'marketing';
  if (/staff|settings|audit|integration/.test(path)) return 'settings';
  if (/refund|payment|cod/.test(path)) return 'payments';
  if (/return/.test(path)) return 'returns';
  if (/inventory/.test(path)) return 'inventory';
  if (/campaign|recovery|abandoned/.test(path)) return 'marketing';
  if (/customer/.test(path)) return 'customers';
  if (/report|analytics|dashboard/.test(path)) return 'reports';
  if (/fulfillment|shipping|courier/.test(path)) return 'shipping';
  if (/product|categor|catalog/.test(path)) return 'catalog';
  if (/storefront|customize|navigation|seo/.test(path)) return 'storefront';
  return 'orders';
};
