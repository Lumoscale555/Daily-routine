import type { ComponentType } from "react";
import "@fontsource-variable/geist";
import "./styles.css";
import { Nav } from "./nav";
import Analysis from "./pages/Analysis";
import Daily from "./pages/Daily";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Monthly from "./pages/Monthly";
import Settings from "./pages/Settings";
import Weekly from "./pages/Weekly";
import { usePath } from "./router";
import { StoreProvider } from "./store";

const PAGES: Record<string, ComponentType> = {
  "/daily": Daily, "/weekly": Weekly, "/monthly": Monthly, "/analysis": Analysis, "/settings": Settings,
};

export default function Tracker() {
  const path = usePath();
  if (path === "/login") return <Login />;
  const Page = PAGES[path];
  if (!Page) return <Home />;
  return (
    <div className="shell">
      <Nav />
      <main><StoreProvider><Page /></StoreProvider></main>
    </div>
  );
}
