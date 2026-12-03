import { createRoot } from "react-dom/client";
import { App } from "./App";
import { useStore } from "./store";

if (import.meta.env.DEV) (window as unknown as { __store: typeof useStore }).__store = useStore;

createRoot(document.getElementById("root")!).render(<App />);
