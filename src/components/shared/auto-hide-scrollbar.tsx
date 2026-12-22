"use client";

import { useEffect } from "react";

const HIDE_DELAY_MS = 900;

/**
 * Keeps scrollbars hidden by default and reveals them only while the user
 * actively scrolls the window or any inner scrollable container (sidebars,
 * modals, tables, dropdowns). Uses a capturing passive listener and WeakMap
 * timers so it adds negligible runtime overhead and zero memory leaks.
 */
export function AutoHideScrollbar() {
  useEffect(() => {
    const timers = new WeakMap<Element, number>();

    const handleScroll = (event: Event) => {
      const rawTarget = event.target;
      const el =
        rawTarget === document || rawTarget === window
          ? document.documentElement
          : rawTarget instanceof Element
            ? rawTarget
            : null;

      if (!el) return;

      if (el.getAttribute("data-scrolling") !== "true") {
        el.setAttribute("data-scrolling", "true");
      }

      const existing = timers.get(el);
      if (existing !== undefined) {
        window.clearTimeout(existing);
      }

      const nextTimer = window.setTimeout(() => {
        el.removeAttribute("data-scrolling");
        timers.delete(el);
      }, HIDE_DELAY_MS);

      timers.set(el, nextTimer);
    };

    window.addEventListener("scroll", handleScroll, {
      capture: true,
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll, {
        capture: true,
      });
    };
  }, []);

  return null;
}
