import { StrictMode, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/geist";
import "./styles.css";
import { Nav } from "./nav";
import Analysis from "./pages/Analysis";
import Daily from "./pages/Daily";
import Login from "./pages/Login";
import Monthly from "./pages/Monthly";
import Settings from "./pages/Settings";
import Weekly from "./pages/Weekly";
import { usePath } from "./router";
import { StoreProvider } from "./store";

const PAGES: Record<string, ComponentType> = {
  "/weekly": Weekly, "/monthly": Monthly, "/analysis": Analysis, "/settings": Settings,
};

function App() {
  const path = usePath();
  if (path === "/login") return <Login />;
  const Page = PAGES[path] ?? Daily;
  return (
    <div className="shell">
      <Nav />
      <main><StoreProvider><Page /></StoreProvider></main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
