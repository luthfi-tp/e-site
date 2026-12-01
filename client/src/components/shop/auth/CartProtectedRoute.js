import React from "react";
import { Route, Redirect } from "react-router-dom";
import { isAuthenticate } from "./fetchApi";
import { FeaturePage } from '../../FeatureAccess';

const CartProtectedRoute = ({ component: Component, ...rest }) => (
  <Route
    {...rest}
    render={(props) =>
      JSON.parse(localStorage.getItem("cart") || '[]').length !== 0 &&
      isAuthenticate() ? (
        <FeaturePage name="checkout"><Component {...props} /></FeaturePage>
      ) : (
        <Redirect
          to={{
            pathname: "/",
            state: { from: props.location },
          }}
        />
      )
    }
  />
);

export default CartProtectedRoute;
