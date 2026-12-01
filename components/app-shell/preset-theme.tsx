"use client";
import { useEffect } from "react";

/**
 * Ставит пресет кабинета на <html>: выпадающие списки и окна рисуются порталом в <body>,
 * и без этого получали бы цвета обычной темы, а не кабинета агентства.
 */
export function PresetTheme({ preset }: { preset: string }) {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.preset = preset;
    return () => {
      delete root.dataset.preset;
    };
  }, [preset]);
  return null;
}
