"use client";

import { useEffect, useRef, useState } from "react";

import { TOAST, usePack } from "@/components/catalog/PackProvider";
import { scrollToTarget } from "@/components/effects/SmoothScroll";
import { CanIcon } from "@/components/ui/Icons";
import { gsap } from "@/lib/gsap";

export function Toast() {
  const ref = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");

  useEffect(() => {
    let tl: gsap.core.Timeline | null = null;
    const on = (e: Event) => {
      setText((e as CustomEvent<string>).detail);
      tl?.kill();
      tl = gsap
        .timeline()
        .fromTo(ref.current, { autoAlpha: 0, y: 20, scale: 0.94 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(2)" })
        .to(ref.current, { autoAlpha: 0, y: 10, duration: 0.4, ease: "power2.in" }, "+=1.8");
    };
    window.addEventListener(TOAST, on);
    return () => window.removeEventListener(TOAST, on);
  }, []);

  return (
    <div className="toast glass glass--strong" ref={ref} role="status" aria-live="polite">
      <i />
      {text}
    </div>
  );
}

/** barra inferior do celular: o polegar alcança tudo */
export function MobileDock() {
  const { count, setOpen, registerTarget } = usePack();
  const pack = useRef<HTMLButtonElement>(null);
  useEffect(() => registerTarget(pack.current), [registerTarget]);

  return (
    <nav className="dock glass glass--strong" aria-label="Atalhos">
      <button className="dock__btn" onClick={() => scrollToTarget("#sabores")}>
        <span className="jp">味</span>
        Sabores
      </button>
      <button className="dock__btn" onClick={() => scrollToTarget("#novidades")}>
        <span className="jp">新</span>
        Novos
      </button>
      <button className="dock__btn" onClick={() => scrollToTarget("#catalogo")}>
        <span className="jp">棚</span>
        Catálogo
      </button>
      <button className="dock__btn dock__btn--pack" ref={pack} onClick={() => setOpen(true)} aria-label={`Meu pack: ${count} latas`}>
        <CanIcon />
        Pack
        {count > 0 && <b className="dock__count">{count}</b>}
      </button>
    </nav>
  );
}
