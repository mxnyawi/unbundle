import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/figtree";
import "./styles.css";
import { App } from "./App";
import { hasOwnHeader } from "./lib/routes";

// The Worker serves these without the static headers, since each has its own;
// this covers the dev server, which serves index.html as it is.
if (hasOwnHeader(location.pathname)) {
  document.getElementById("top")?.remove();
  document.getElementById("home-top")?.remove();
  document.getElementById("page")?.removeAttribute("class");
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
