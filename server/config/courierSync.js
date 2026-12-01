const Order = require('../models/orders');

exports.sync = async (order) => {
  if (!(await require('./features').load()).features.courierSync) throw new Error('Courier updates are not enabled for this shop');
  if (!process.env.SHIPROCKET_TOKEN) throw new Error('Shiprocket needs setup in Connections');
  if (!order?.shipment?.trackingNumber) throw new Error('Save a shipment tracking number first');
  const response = await fetch(`https://apiv2.shiprocket.in/v1/external/courier/track/awb/${encodeURIComponent(order.shipment.trackingNumber)}`, { headers: { Authorization: `Bearer ${process.env.SHIPROCKET_TOKEN}` }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('Shiprocket could not refresh this shipment. Check the token and tracking number.');
  const result = await response.json(), track = result.tracking_data;
  if (!track || !track.track_status) throw new Error('Shiprocket has no tracking updates yet');
  const latest = track.shipment_track?.[0] || {}, text = String(latest.current_status || '').toLowerCase();
  const status = text === 'delivered' ? 'Delivered' : /shipped|transit|out for delivery|picked/.test(text) ? 'Shipped' : order.status;
  const eventId = `shiprocket-${track.shipment_status}-${latest.delivered_date || latest.current_status || ''}`;
  const set = { status };
  if (track.track_url && /^https:\/\//.test(track.track_url)) set['shipment.trackingUrl'] = track.track_url;
  const updated = await Order.findOneAndUpdate({ _id: order._id, status: order.status, 'shipment.trackingNumber': order.shipment.trackingNumber, 'shipmentEvents.eventId': { $ne: eventId }, $and: [{ status: { $nin: ['Delivered', 'Cancelled'] } }] }, { $set: set, $push: { shipmentEvents: { eventId, status, note: latest.current_status || 'Courier sync' } } }, { new: true });
  // Status is visible in customer orders immediately; no marketing message is sent here.
  return { message: `Courier status: ${latest.current_status || status}`, updated: Boolean(updated) };
};

exports.start = () => {
  if (process.env.COURIER_AUTO_SYNC !== 'true' || !process.env.SHIPROCKET_TOKEN) return;
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const orders = await Order.find({ status: { $nin: ['Delivered', 'Cancelled'] }, 'shipment.courier': /^shiprocket$/i, 'shipment.trackingNumber': { $exists: true, $ne: '' } }).sort({ _id: 1 }).cursor();
      for await (const order of orders) {
        try { await exports.sync(order); } catch (e) { console.error('Courier refresh failed for order', order.orderCode || order._id, e.message); }
      }
    } catch (e) { console.error('Courier refresh unavailable:', e.message); }
    finally { running = false; }
  };
  // Poll only after explicit server configuration. Duplicate events are ignored.
  const interval = setInterval(tick, 15 * 60 * 1000);
  interval.unref();
};
