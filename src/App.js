import React from "react";
import { Provider } from "react-redux";
import store from "./data/store";
import { Routers } from "./Router";

function App() {
  return (
    <Provider store={store}>
      <Routers />
    </Provider>
  );
}

export default App;
