import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./AuthContext";
import { LangProvider } from "./i18n";
import "./index.css";

// Enlaces antiguos con # (cubeflowdb.com/#/caso/pll-5): se pasan a la dirección normal
if (location.hash.startsWith("#/")) history.replaceState(null, "", location.hash.slice(1));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <LangProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </LangProvider>
    </BrowserRouter>
  </StrictMode>
);
