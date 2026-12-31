"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type ReadingTheme = "parchment" | "light" | "dark";

interface ThemeContextValue {
  theme: ReadingTheme;
  setTheme: (theme: ReadingTheme) => void;
  fontScale: number;
  setFontScale: (scale: number) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "parchment",
  setTheme: () => {},
  fontScale: 1,
  setFontScale: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ReadingTheme>("parchment");
  const [fontScale, setFontScaleState] = useState<number>(1);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(
        "archive_theme"
      ) as ReadingTheme | null;
      if (
        savedTheme === "parchment" ||
        savedTheme === "light" ||
        savedTheme === "dark"
      ) {
        setThemeState(savedTheme);
        document.documentElement.setAttribute("data-theme", savedTheme);
      }
      const savedScale = Number(localStorage.getItem("archive_font_scale"));
      if (savedScale >= 0.85 && savedScale <= 1.35) {
        setFontScaleState(savedScale);
        document.documentElement.style.setProperty(
          "--reader-font-scale",
          String(savedScale)
        );
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setTheme = (next: ReadingTheme) => {
    setThemeState(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("archive_theme", next);
    } catch {
      // ignore
    }
  };

  const setFontScale = (next: number) => {
    const clamped = Math.max(0.85, Math.min(1.3, Number(next.toFixed(2))));
    setFontScaleState(clamped);
    document.documentElement.style.setProperty(
      "--reader-font-scale",
      String(clamped)
    );
    try {
      localStorage.setItem("archive_font_scale", String(clamped));
    } catch {
      // ignore
    }
  };

  return (
    <ThemeContext.Provider
      value={{ theme, setTheme, fontScale, setFontScale }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
