import React from "react";
import { createRoot } from "react-dom/client";
import { MoonWitnessAssetProvider } from "@rocksoul/ui";
import "@rocksoul/ui/styles.css";
import "./style.css";
import { App } from "./App";
import { LocaleProvider } from "./i18n/locale";

const ASSET_BASE =
  "https://raw.githubusercontent.com/bjo163/rocksoul-assets/7d924d5915364b222e1d1287e493f4b742e283a3/moonwitness";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Mount target #root not found in document.");
}

createRoot(rootElement).render(
  <React.StrictMode>
    <LocaleProvider>
      <MoonWitnessAssetProvider baseUrl={ASSET_BASE}>
        <App />
      </MoonWitnessAssetProvider>
    </LocaleProvider>
  </React.StrictMode>
);
