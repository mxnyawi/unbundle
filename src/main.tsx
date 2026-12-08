import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/manrope";
import "@fontsource-variable/unbounded";
import "./styles.css";
import { App } from "./App";

// The Worker serves /status without the graph page's static header; this
// covers the dev server, which serves index.html as it is.
if (location.pathname === "/status") {
  document.getElementById("top")?.remove();
  document.getElementById("page")?.removeAttribute("class");
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
