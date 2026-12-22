"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Building2 } from "lucide-react";

const SESSION_KEY = "c360_preloaded_v1";

export function Preloader() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const alreadyShown = sessionStorage.getItem(SESSION_KEY);
      if (alreadyShown) return;

      setVisible(true);
      sessionStorage.setItem(SESSION_KEY, "1");

      const timer = window.setTimeout(() => {
        setVisible(false);
      }, 1150);

      return () => window.clearTimeout(timer);
    } catch {
      // Fallback if storage is restricted
      setVisible(false);
    }
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="c360-preloader"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            pointerEvents: "none",
            transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
          }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-navy-950 text-white px-6"
          role="status"
          aria-live="polite"
          aria-label="Loading Community360"
        >
          {/* Ambient radial glow */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(20,184,166,0.18),transparent_55%)]" />

          <motion.div
            initial={{ opacity: 0, scale: 0.88, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex flex-col items-center"
          >
            {/* Pulsing outer ring + icon badge */}
            <div className="relative flex h-20 w-20 items-center justify-center">
              <motion.span
                aria-hidden="true"
                initial={{ scale: 0.85, opacity: 0.6 }}
                animate={{ scale: 1.35, opacity: 0 }}
                transition={{
                  duration: 1.15,
                  repeat: Infinity,
                  ease: "easeOut",
                }}
                className="absolute inset-0 rounded-3xl border border-teal-400/60"
              />
              <motion.div
                initial={{ rotate: -6, scale: 0.9 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 20 }}
                className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-teal-600 text-navy-950 shadow-[0_0_40px_rgba(20,184,166,0.4)]"
              >
                <Building2 className="h-8 w-8" strokeWidth={2.2} />
              </motion.div>
            </div>

            {/* Wordmark */}
            <motion.h1
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.14, duration: 0.38, ease: "easeOut" }}
              className="mt-5 text-2xl font-bold tracking-tight"
            >
              Community<span className="text-teal-300">360</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.24, duration: 0.35 }}
              className="mt-1 text-xs font-medium uppercase tracking-[0.2em] text-slate-400"
            >
              Smart Society OS
            </motion.p>

            {/* Animated progress bar */}
            <div className="mt-7 h-1 w-44 overflow-hidden rounded-full bg-white/10">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
                className="h-full origin-left rounded-full bg-gradient-to-r from-teal-500 via-teal-300 to-emerald-300"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
