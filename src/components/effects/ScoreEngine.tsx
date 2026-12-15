"use client";

import { useEffect } from "react";

import { gsap } from "@/lib/gsap";

/**
 * Camada de "jogo" do site: rolar soma pontos (SCORE) e rajadas rápidas de
 * rolagem fazem COMBO. Atualiza qualquer [data-score] / [data-combo] direto
 * no DOM, sem re-render.
 */
export function ScoreEngine() {
  useEffect(() => {
    let score = 1930; // o placar da ilustração de referência
    let shown = -1;
    let combo = 0;
    let shownCombo = -1;
    let lastY = window.scrollY;
    let lastBurst = 0;
    let idle = 0;

    const tick = () => {
      const y = window.scrollY;
      const dy = Math.abs(y - lastY);
      lastY = y;
      if (dy > 0) score += Math.round(dy / 6);
      const now = performance.now();
      if (dy > 38) {
        if (now - lastBurst > 260) combo++;
        lastBurst = now;
        idle = now;
      } else if (combo && now - idle > 1400) {
        combo = 0;
      }
      if (score !== shown) {
        shown = score;
        const s = String(Math.min(score, 999999)).padStart(6, "0");
        document.querySelectorAll<HTMLElement>("[data-score]").forEach((el) => (el.textContent = s));
      }
      if (combo !== shownCombo) {
        shownCombo = combo;
        document.querySelectorAll<HTMLElement>("[data-combo]").forEach((el) => {
          el.textContent = combo > 1 ? `${combo}x` : String(combo);
          if (combo > 1) gsap.fromTo(el, { scale: 1.5 }, { scale: 1, duration: 0.4, ease: "back.out(3)", overwrite: true });
        });
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return null;
}
