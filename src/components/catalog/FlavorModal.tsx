"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

import { CanSpin, type CanSpinHandle } from "@/components/can/CanSpin";
import { OPEN_FLAVOR, toast, usePack, type OpenFlavorDetail } from "@/components/catalog/PackProvider";
import { lockScroll } from "@/components/effects/SmoothScroll";
import { ArrowLeft, ArrowRight, CloseIcon, DragIcon, MinusIcon, PlusIcon } from "@/components/ui/Icons";
import { PHOTOS } from "@/data/credits";
import { FLAVORS, flavorById, lineLabel } from "@/data/flavors";
import { flyToPack } from "@/lib/flyToPack";
import { gsap } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/motion";

const TASTE = [
  ["doce", "Doce"],
  ["citrico", "Cítrico"],
  ["frutado", "Frutado"],
  ["gelo", "Gelo"],
] as const;

/**
 * Detalhe do sabor: a lata sai de onde foi clicada e vira 3D (a foto real girando em WebGL). Arraste para
 * girar (com inércia); parada, ela gira sozinha devagar. ← → troca de sabor.
 */
export function FlavorModal() {
  const [detail, setDetail] = useState<OpenFlavorDetail | null>(null);
  const [qty, setQty] = useState(1);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const can = useRef<CanSpinHandle>(null);
  const spin = useRef({ v: 0, vel: 0, dragging: false, lastX: 0 });
  const { add, getTarget } = usePack();

  const f = detail ? flavorById(detail.id) : null;
  const list = detail?.list?.length ? detail.list : FLAVORS.map((x) => x.id);
  const index = f ? list.indexOf(f.id) : -1;
  const flavors = list.flatMap((id) => flavorById(id) ?? []);

  /* abrir */
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<OpenFlavorDetail>).detail;
      setQty(1);
      setDetail(d);
    };
    window.addEventListener(OPEN_FLAVOR, on);
    return () => window.removeEventListener(OPEN_FLAVOR, on);
  }, []);

  const open = !!f;

  useEffect(() => {
    if (!open) return;
    lockScroll(true);
    return () => lockScroll(false);
  }, [open]);

  /* entrada: a lata "voa" do card até o palco */
  useEffect(() => {
    if (!open || !root.current) return;
    const el = root.current;
    const reduce = prefersReducedMotion();
    const tl = gsap.timeline();
    tl.fromTo(el.querySelector(".fm__backdrop"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, 0).fromTo(
      el.querySelector(".fm__panel"),
      { autoAlpha: 0, y: reduce ? 0 : 40, scale: reduce ? 1 : 0.97 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.7, ease: "apple" },
      0.05,
    );
    const src = detail?.source;
    const target = el.querySelector<HTMLElement>(".fm__can .canspin");
    if (!reduce && src && target && src.isConnected) {
      const a = src.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      if (a.width > 0 && b.height > 0) {
        tl.fromTo(
          target,
          { x: a.left + a.width / 2 - (b.left + b.width / 2), y: a.top + a.height / 2 - (b.top + b.height / 2), scale: a.height / b.height },
          { x: 0, y: 0, scale: 1, duration: 0.9, ease: "expo.out" },
          0,
        );
      }
    }
    tl.from(el.querySelectorAll(".fm__info > *"), { y: 24, autoAlpha: 0, stagger: 0.05, duration: 0.7, ease: "apple" }, 0.2).fromTo(
      el.querySelectorAll(".fm__bar i"),
      { scaleX: 0 },
      { scaleX: 1, duration: 0.9, stagger: 0.06, ease: "power3.out" },
      0.4,
    );
    spin.current.v = -30;
    spin.current.vel = reduce ? 0 : 14;
    return () => {
      tl.kill();
    };
    // só na abertura
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /* giro: arrasto + inércia + rotação ociosa */
  useEffect(() => {
    if (!open) return;
    const reduce = prefersReducedMotion();
    const tick = () => {
      const s = spin.current;
      if (!s.dragging) {
        s.vel *= 0.94;
        if (!reduce && Math.abs(s.vel) < 0.35) s.vel += (0.35 * Math.sign(s.vel || 1) - s.vel) * 0.05;
        s.v += s.vel;
      }
      // graus → radianos; a lata gira mostrando o próprio verso
      can.current?.set(index, index, (s.v * Math.PI) / 180);
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [open, index]);

  const close = useCallback(() => {
    const el = root.current;
    if (!el) return setDetail(null);
    gsap
      .timeline({ onComplete: () => setDetail(null) })
      .to(el.querySelector(".fm__panel"), { autoAlpha: 0, y: 30, scale: 0.98, duration: 0.35, ease: "power2.in" }, 0)
      .to(el.querySelector(".fm__backdrop"), { autoAlpha: 0, duration: 0.35 }, 0.05);
  }, []);

  const step = useCallback(
    (dir: number) => {
      if (!f || index < 0) return;
      const next = list[(index + dir + list.length) % list.length];
      setQty(1);
      setDetail((d) => (d ? { ...d, id: next, source: null } : d));
      spin.current.vel = dir * 22;
      const el = root.current;
      if (el && !prefersReducedMotion()) {
        gsap.fromTo(el.querySelector(".fm__can .canspin"), { xPercent: dir * 40, autoAlpha: 0 }, { xPercent: 0, autoAlpha: 1, duration: 0.7, ease: "apple" });
        gsap.fromTo(el.querySelectorAll(".fm__info > *"), { x: dir * 30, autoAlpha: 0 }, { x: 0, autoAlpha: 1, stagger: 0.03, duration: 0.6, ease: "apple" });
        gsap.fromTo(el.querySelectorAll(".fm__bar i"), { scaleX: 0 }, { scaleX: 1, duration: 0.8, stagger: 0.05, ease: "power3.out", delay: 0.15 });
      }
    },
    [f, index, list],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, step]);

  if (!f) return null;

  const photo = f.photo ? PHOTOS[f.photo] : null;

  const onDown = (e: React.PointerEvent) => {
    const s = spin.current;
    s.dragging = true;
    s.lastX = e.clientX;
    s.vel = 0;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const s = spin.current;
    if (!s.dragging) return;
    const dx = e.clientX - s.lastX;
    s.lastX = e.clientX;
    s.v += dx * 0.75;
    s.vel = dx * 0.75;
  };
  const onUp = () => {
    spin.current.dragging = false;
  };

  const addToPack = () => {
    const src = stage.current?.querySelector<HTMLElement>(".canspin") ?? null;
    flyToPack(src, getTarget(), () => {
      add(f.id, qty);
      toast(`${qty}× ${f.name} no seu pack`);
    });
  };

  return (
    <div className="fm" ref={root} role="dialog" aria-modal="true" aria-labelledby="fm-title" style={{ "--c": f.can.claw, "--g": f.glow, "--bgc": f.bg } as CSSProperties}>
      <div className="fm__backdrop" onClick={close} />
      <div className="fm__panel glass glass--strong">
        <button className="fm__close icon-btn" onClick={close} aria-label="Fechar">
          <CloseIcon />
        </button>

        <div
          className="fm__can"
          ref={stage}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          data-cursor="Arraste"
        >
          <i className="fm__halo" aria-hidden />
          <CanSpin flavors={flavors} ref={can} initial={index} />
          <i className="fm__floor" aria-hidden />
          <span className="fm__drag hud">
            <DragIcon width={16} height={16} /> Arraste para girar
          </span>
        </div>

        <div className="fm__info">
          <div className="fm__top">
            <span className="pill" style={{ "--pc": f.glow } as CSSProperties}>
              {lineLabel(f.line)}
            </span>
            {f.drop && <span className={`badge-new${f.limited ? " badge-new--limited" : ""}`}>{f.limited ? "LIMITADA" : `NOVO · ${f.drop}`}</span>}
          </div>
          <h2 className="fm__name display" id="fm-title">
            {f.name}
          </h2>
          <p className="fm__tag">{f.tagline}</p>
          <blockquote className="fm__quote">
            <span className="hud">Nazuna</span>“{f.quote}”
          </blockquote>
          <ul className="fm__notes">
            {f.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          <dl className="fm__stats hud">
            <div>
              <dt>Cafeína</dt>
              <dd>
                {f.caffeine}
                <small>mg</small>
              </dd>
            </div>
            <div>
              <dt>Açúcar</dt>
              <dd>
                {f.sugar}
                <small>g</small>
              </dd>
            </div>
            <div>
              <dt>Energia</dt>
              <dd>
                {f.kcal}
                <small>kcal</small>
              </dd>
            </div>
          </dl>
          <ul className="fm__taste">
            {TASTE.map(([k, label]) => (
              <li className="fm__bar" key={k}>
                <span>{label}</span>
                <b>
                  <i style={{ "--v": f.taste[k] / 100 } as CSSProperties} />
                </b>
              </li>
            ))}
          </ul>

          {photo && (
            <figure className="fm__photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.src} alt={`Foto real da lata ${f.name}`} width={photo.w} height={photo.h} loading="lazy" />
              <figcaption>
                <span className="hud">Foto real</span>A lata de verdade, fora da tela.
              </figcaption>
            </figure>
          )}

          <div className="fm__buy">
            <div className="fm__qty" role="group" aria-label="Quantidade">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Menos uma">
                <MinusIcon width={16} height={16} />
              </button>
              <b className="hud">{qty}</b>
              <button onClick={() => setQty((q) => Math.min(24, q + 1))} aria-label="Mais uma">
                <PlusIcon width={16} height={16} />
              </button>
            </div>
            <button className="btn btn--green fm__add" onClick={addToPack}>
              Pôr no pack <PlusIcon width={18} height={18} />
            </button>
          </div>
          <p className="fm__fine">Valores de referência aproximados por lata de 473 ml. Confira o rótulo.</p>
        </div>

        <div className="fm__nav">
          <button className="icon-btn" onClick={() => step(-1)} aria-label="Sabor anterior">
            <ArrowLeft />
          </button>
          <span className="hud">
            {String(index + 1).padStart(2, "0")} / {String(list.length).padStart(2, "0")}
          </span>
          <button className="icon-btn" onClick={() => step(1)} aria-label="Próximo sabor">
            <ArrowRight />
          </button>
        </div>
      </div>
    </div>
  );
}
