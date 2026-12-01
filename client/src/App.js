import React, { Fragment, useReducer } from "react";
import Routes from "./components";
import { FeatureProvider } from './components/FeatureAccess';
import { LayoutContext, layoutState, layoutReducer } from "./components/shop";

function App() {
  const [data, dispatch] = useReducer(layoutReducer, layoutState);
  return (
    <Fragment>
      <LayoutContext.Provider value={{ data, dispatch }}>
        <FeatureProvider><Routes /></FeatureProvider>
      </LayoutContext.Provider>
    </Fragment>
  );
}

export default App;
