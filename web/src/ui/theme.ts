import { useEffect, useState } from "react";

export type Theme = "dark" | "light";
const KEY = "chemlab-theme";

export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") return saved;
    return "light";
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(KEY, theme);
  }, [theme]);
  return [theme, () => setTheme((t) => (t === "dark" ? "light" : "dark"))];
}

export function useNavCollapsed(): [boolean, () => void] {
  const [c, setC] = useState(() => {
    const s = localStorage.getItem("chemlab-nav");
    return s === null ? window.innerWidth < 960 : s === "1";
  });
  useEffect(() => { localStorage.setItem("chemlab-nav", c ? "1" : "0"); }, [c]);
  return [c, () => setC((x) => !x)];
}
