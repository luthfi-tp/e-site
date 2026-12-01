import React from "react";
import {
  Home,
  WishList,
  ProtectedRoute,
  AdminProtectedRoute,
  CartProtectedRoute,
  PageNotFound,
  ProductDetails,
  ProductByCategory,
  CheckoutPage,
} from "./shop";
import { DashboardAdmin, Categories, Products, Orders, Management } from "./admin";
import { UserProfile, UserOrders, SettingUser } from "./shop/dashboardUser";

import { BrowserRouter as Router, Switch, Route } from "react-router-dom";
import SEO from "./SEO";
import PasswordReset from "./shop/auth/PasswordReset";
import CartPage from "./shop/partials/CartPage";
import StoreTools from './admin/StoreTools';
import SuperAdmin from './admin/SuperAdmin';
import InformationPage from './shop/pages/StoreInformation';

/* Routing All page will be here */
const Routes = (props) => {
  return (
    <Router>
      <SEO />
      <Switch>
        <Route exact path="/super-admin" component={SuperAdmin} />
        {/* Shop & Public Routes */}
        <Route exact path="/" component={Home} />
        <Route exact path="/forgot-password" component={PasswordReset} />
        <Route exact path="/reset-password" component={PasswordReset} />
        <Route exact path="/about" render={() => <InformationPage type="about" />} />
        <Route exact path="/contact" render={() => <InformationPage type="contact" />} />
        <Route exact path="/shipping" render={() => <InformationPage type="shipping" />} />
        <Route exact path="/returns" render={() => <InformationPage type="returns" />} />
        <Route exact path="/cancellation" render={() => <InformationPage type="cancellation" />} />
        <Route exact path="/payment-and-delivery" render={() => <InformationPage type="payment" />} />
        <Route exact path="/privacy" render={() => <InformationPage type="privacy" />} />
        <Route exact path="/terms" render={() => <InformationPage type="terms" />} />
        <Route exact path="/faq" render={() => <InformationPage type="faq" />} />
        <Route exact path="/wish-list" component={WishList} />
        <Route exact path="/cart" component={CartPage} />
        <Route exact path="/products/:id" component={ProductDetails} />
        <Route
          exact
          path="/products/category/:catId"
          component={ProductByCategory}
        />
        <CartProtectedRoute
          exact={true}
          path="/checkout"
          component={CheckoutPage}
        />
        {/* Shop & Public Routes End */}

        {/* Admin Routes */}
        <AdminProtectedRoute exact path="/admin/dashboard/tools/:section" component={StoreTools} />
        <AdminProtectedRoute
          exact={true}
          path="/admin/dashboard"
          component={DashboardAdmin}
        />
        <AdminProtectedRoute
          exact={true}
          path="/admin/dashboard/categories"
          component={Categories}
        />
        <AdminProtectedRoute
          exact={true}
          path="/admin/dashboard/products"
          component={Products}
        />
        <AdminProtectedRoute
          exact={true}
          path="/admin/dashboard/orders"
          component={Orders}
        />
        <AdminProtectedRoute
          exact={true}
          path="/admin/dashboard/management"
          component={Management}
        />
        {/* Admin Routes End */}

        {/* User Dashboard */}
        <ProtectedRoute
          exact={true}
          path="/user/profile"
          component={UserProfile}
        />
        <ProtectedRoute
          exact={true}
          path="/user/orders"
          component={UserOrders}
        />
        <ProtectedRoute
          exact={true}
          path="/user/setting"
          component={SettingUser}
        />
        {/* User Dashboard End */}

        {/* 404 Page */}
        <Route component={PageNotFound} />
      </Switch>
    </Router>
  );
};

export default Routes;
