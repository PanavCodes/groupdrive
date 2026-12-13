"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

function subscribeTheme(callback: () => void): () => void {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

function getThemeSnapshot(): "light" | "dark" {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function getServerThemeSnapshot(): "light" | "dark" {
  return "light";
}

export function ThemeToggle() {
  const theme = React.useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  const toggle = () => {
    const root = document.documentElement;
    const next = theme === "light" ? "dark" : "light";
    root.classList.add("theme-switching");
    if (next === "dark") {
      root.setAttribute("data-theme", "dark");
    } else {
      root.removeAttribute("data-theme");
    }
    // Force layout flush and remove transition guard cleanly so contrast settles immediately.
    void window.getComputedStyle(root).color;
    requestAnimationFrame(() => {
      root.classList.remove("theme-switching");
    });
    try {
      localStorage.setItem("convoy_theme", next);
    } catch {
      // ignore storage failures
    }
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
      title={theme === "light" ? "Dark theme" : "Light theme"}
      className="border border-transparent hover:border-[var(--border)]"
    >
      {theme === "light" ? (
        <Moon className="h-4 w-4 text-[var(--text)]" aria-hidden="true" />
      ) : (
        <Sun className="h-4 w-4 text-[var(--text)]" aria-hidden="true" />
      )}
    </Button>
  );
}
