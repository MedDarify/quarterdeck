import { configureStore } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import { useDispatch } from "react-redux";
import { api } from "./api";

export function makeStore() {
  const store = configureStore({ reducer: { [api.reducerPath]: api.reducer }, middleware: (d) => d().concat(api.middleware) });
  setupListeners(store.dispatch); // loads again when the network comes back
  return store;
}
export type Store = ReturnType<typeof makeStore>;
export const useStoreDispatch = useDispatch.withTypes<Store["dispatch"]>();
