import React from "react";
import ReactDOM from "react-dom";
import App from "./App";
import * as serviceWorker from "./serviceWorker";
import {SnackbarProvider} from 'notistack'
import axios from "axios";

// Send the current bearer token with API calls; public endpoints ignore it.
axios.interceptors.request.use((config) => {
  const session = localStorage.getItem("jwt");
  if (session) {
    try {
      const { token } = JSON.parse(session);
      if (token) config.headers.token = token;
    } catch (error) {
      localStorage.removeItem("jwt");
    }
  }
  return config;
});
ReactDOM.render(
  <React.StrictMode>
<SnackbarProvider maxSnack={3}> 
    <App />
    </SnackbarProvider>
  </React.StrictMode>,
  document.getElementById("root")
);

serviceWorker.unregister();
