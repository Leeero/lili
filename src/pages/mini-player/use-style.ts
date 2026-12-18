import { useEffect } from "react";

export const useStyle = () => {
  useEffect(() => {
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    document.body.style.margin = "0";
    document.body.style.overflow = "hidden";

    const rootEl: HTMLDivElement | null = document.querySelector("#root");
    if (rootEl) {
      rootEl.style.background = "var(--ink-1)";
      rootEl.style.overflow = "hidden";
      rootEl.style.borderRadius = "10px";
      rootEl.style.border = "1px solid var(--line-strong)";
      rootEl.style.boxShadow = "var(--shadow-menu)";
    }

    return () => {
      const rootEl: HTMLDivElement | null = document.querySelector("#root");
      if (rootEl) {
        document.documentElement.style.removeProperty("background");
        document.body.style.removeProperty("background");
        document.body.style.removeProperty("margin");
        document.body.style.removeProperty("overflow");
        rootEl.style.removeProperty("background");
        rootEl.style.removeProperty("overflow");
        rootEl.style.removeProperty("border-radius");
        rootEl.style.removeProperty("border");
        rootEl.style.removeProperty("box-shadow");
      }
    };
  }, []);
};
