import React, { Fragment, useContext } from "react";
import { Link } from "react-router-dom";
import { LayoutContext } from "../layout";

const OrderSuccessMessage = () => {
  const { data, dispatch } = useContext(LayoutContext);
  const visible = Boolean(data.orderSuccess);
  const orderId = typeof data.orderSuccess === "string" ? data.orderSuccess : data.orderSuccess?.id || '';
  const close = () => dispatch({ type: "orderSuccess", payload: false });

  if (!visible) return null;
  return (
    <Fragment>
      <div className="order-confirmation-splash" role="dialog" aria-modal="true" aria-labelledby="order-confirmed-title">
        <div className="order-confirmation-card">
          <button type="button" className="order-confirmation-close" onClick={close} aria-label="Close order confirmation">×</button>
          <div className="order-confirmation-check" aria-hidden="true">✓</div>
          <p className="order-confirmation-eyebrow">{data.orderSuccess?.cod ? 'CASH ON DELIVERY' : 'PAYMENT SUCCESSFUL'}</p>
          <h2 id="order-confirmed-title">Order confirmed</h2>
          <p className="order-confirmation-copy">Thank you for shopping with Hayroo. We’ll keep you updated as your order moves through delivery.</p>
          {orderId && <div className="order-confirmation-id"><span>Order ID</span><strong>{orderId}</strong></div>}
          <div className="order-confirmation-actions">
            <Link to="/user/orders" onClick={close}>View my orders</Link>
            <Link to="/" onClick={close} className="secondary">Continue shopping</Link>
          </div>
        </div>
      </div>
    </Fragment>
  );
};

export default OrderSuccessMessage;
