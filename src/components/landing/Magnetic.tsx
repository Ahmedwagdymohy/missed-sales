"use client";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { useReducedMotion } from "./useReducedMotion";
import "./magnetic.css";

const FINE = "(hover: hover) and (pointer: fine)";

function subscribeFine(onChange: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const list = window.matchMedia(FINE);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
}

function fineNow() {
  return typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(FINE).matches;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Leans its children toward a fine pointer, by at most `strength` px, and eases back on leave.
 * Transform only, written inside rAF; no React state. Touch, coarse pointers and reduced motion get
 * the plain wrapper with no listeners. Keyboard focus never moves it.
 */
export function Magnetic({ children, strength = 10 }: { children: ReactNode; strength?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const fine = useSyncExternalStore(subscribeFine, fineNow, () => false);
  const active = fine && !reduced;

  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return;

    let frame = 0;
    // The untransformed box, measured on enter (or on the first move after a scroll).
    let box: { cx: number; cy: number; hw: number; hh: number } | null = null;
    let pointer = { x: 0, y: 0 };

    const measure = () => {
      const rect = el.getBoundingClientRect();
      // Subtract whatever translate is on screen now (possibly mid-way through the return transition).
      const current = getComputedStyle(el).transform;
      let tx = 0;
      let ty = 0;
      if (current && current !== "none") {
        const matrix = new DOMMatrixReadOnly(current);
        tx = matrix.m41;
        ty = matrix.m42;
      }
      box = {
        cx: rect.left - tx + rect.width / 2,
        cy: rect.top - ty + rect.height / 2,
        hw: Math.max(1, rect.width / 2),
        hh: Math.max(1, rect.height / 2),
      };
    };

    const write = () => {
      frame = 0;
      if (!box) return;
      const x = clamp((pointer.x - box.cx) / box.hw, -1, 1) * strength;
      const y = clamp((pointer.y - box.cy) / box.hh, -1, 1) * strength;
      el.classList.add("is-moving");
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    };

    const onEnter = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      measure();
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      if (!box) measure();
      pointer = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(write);
    };

    const reset = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      box = null;
      el.classList.remove("is-moving");
      el.style.transform = "";
    };

    // The page may scroll under a resting pointer; measure again on the next move.
    const onScroll = () => {
      box = null;
    };

    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", reset);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", reset);
      window.removeEventListener("scroll", onScroll);
      reset();
    };
  }, [active, strength]);

  return (
    <span ref={ref} className="magnetic">
      {children}
    </span>
  );
}
