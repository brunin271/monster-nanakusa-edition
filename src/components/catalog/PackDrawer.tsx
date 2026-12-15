"use client";

import { useEffect, useRef } from "react";

import { Can2D } from "@/components/can/Can2D";
import { usePack } from "@/components/catalog/PackProvider";
import { lockScroll, scrollToTarget } from "@/components/effects/SmoothScroll";
import { CloseIcon, ExternalIcon, MinusIcon, PlusIcon } from "@/components/ui/Icons";
import { flavorById, lineLabel } from "@/data/flavors";
import { SITE } from "@/data/site";
import { gsap } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/motion";

/** "Meu pack": as latas escolhidas, com quantidade — guardado no navegador */
export function PackDrawer() {
  const { items, count, setQty, clear, open, setOpen } = usePack();
  const root = useRef<HTMLDivElement>(null);
  const entries = Object.entries(items)
    .map(([id, q]) => ({ f: flavorById(id), q }))
    .filter((e): e is { f: NonNullable<typeof e.f>; q: number } => !!e.f);
  const caffeine = entries.reduce((a, e) => a + e.f.caffeine * e.q, 0);

  const first = useRef(true);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = prefersReducedMotion();
    if (open) {
      first.current = false;
      lockScroll(true);
      gsap.set(el, { visibility: "visible" });
      gsap.fromTo(el.querySelector(".pd__backdrop"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 });
      gsap.fromTo(el.querySelector(".pd__panel"), { xPercent: reduce ? 0 : 105, x: 0 }, { xPercent: 0, duration: 0.75, ease: "expo.out" });
      gsap.fromTo(el.querySelectorAll(".pd__item"), { x: 40, autoAlpha: 0 }, { x: 0, autoAlpha: 1, stagger: 0.05, duration: 0.6, ease: "apple", delay: 0.15 });
      const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
      window.addEventListener("keydown", onKey);
      return () => {
        lockScroll(false);
        window.removeEventListener("keydown", onKey);
      };
    }
    if (first.current) {
      first.current = false;
      gsap.set(el.querySelector(".pd__panel"), { xPercent: 105, x: 0 });
      gsap.set(el, { visibility: "hidden" });
      return;
    }
    gsap.to(el.querySelector(".pd__backdrop"), { autoAlpha: 0, duration: 0.3 });
    gsap.to(el.querySelector(".pd__panel"), {
      xPercent: 105,
      duration: 0.45,
      ease: "power3.in",
      onComplete: () => {
        gsap.set(el, { visibility: "hidden" });
      },
    });
  }, [open, setOpen]);

  return (
    <div className="pd" ref={root} aria-hidden={!open}>
      <div className="pd__backdrop" onClick={() => setOpen(false)} />
      <aside className="pd__panel glass glass--strong" role="dialog" aria-modal="true" aria-labelledby="pd-title">
        <header className="pd__head">
          <div>
            <p className="eyebrow eyebrow--green">Meu pack</p>
            <h2 className="pd__title display" id="pd-title">
              {count} {count === 1 ? "lata" : "latas"}
            </h2>
          </div>
          <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Fechar pack">
            <CloseIcon />
          </button>
        </header>

        {entries.length === 0 ? (
          <div className="pd__empty">
            <p>Seu pack está vazio. A noite é longa — escolha suas latas.</p>
            <button
              className="btn btn--green btn--sm"
              onClick={() => {
                setOpen(false);
                window.setTimeout(() => scrollToTarget("#catalogo"), 300);
              }}
            >
              Abrir a geladeira
            </button>
          </div>
        ) : (
          <ul className="pd__list">
            {entries.map(({ f, q }) => (
              <li className="pd__item" key={f.id}>
                <span className="pd__can">
                  <Can2D flavor={f} />
                </span>
                <span className="pd__meta">
                  <b>{f.name}</b>
                  <small>{lineLabel(f.line)}</small>
                </span>
                <span className="pd__qty">
                  <button onClick={() => setQty(f.id, q - 1)} aria-label={`Remover uma ${f.name}`}>
                    <MinusIcon width={14} height={14} />
                  </button>
                  <b className="hud">{q}</b>
                  <button onClick={() => setQty(f.id, q + 1)} aria-label={`Adicionar uma ${f.name}`}>
                    <PlusIcon width={14} height={14} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}

        {entries.length > 0 && (
          <footer className="pd__foot">
            <p className="pd__sum hud">
              <span>Cafeína total</span>
              <b>{caffeine} mg</b>
            </p>
            <p className="pd__warn">Vai com calma: o pack é pra noite toda, não pra um gole só.</p>
            <a className="btn btn--green" href={SITE.official} target="_blank" rel="noreferrer">
              Onde comprar <ExternalIcon width={18} height={18} />
            </a>
            <button className="pd__clear" onClick={clear}>
              Esvaziar pack
            </button>
          </footer>
        )}
      </aside>
    </div>
  );
}
