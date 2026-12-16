"use client";

import { useRef, type CSSProperties } from "react";

import { CanSpin, type CanSpinHandle } from "@/components/can/CanSpin";
import { openFlavor } from "@/components/catalog/PackProvider";
import { getLenis, scrollToTarget } from "@/components/effects/SmoothScroll";
import { NazunaLive } from "@/components/hero/live";
import { ArrowDown, ArrowRight } from "@/components/ui/Icons";
import { SAGA, SAGA_IDS, lineLabel } from "@/data/flavors";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { clamp, isFinePointer, isMobile, prefersReducedMotion } from "@/lib/motion";

/* ────────────────────────────────────────────────────────────
   Linha do tempo (unidades de rolagem)
   0 → 1   a câmera avança até a mão dela; a lata desenhada vira energia e a
           lata real (foto girando em WebGL) toma o lugar
   1 → 2   a lata salta da mão para o centro; a ilustração encolhe até o card
   2 → N+2 cada sabor: patamar parado + meia-volta de troca (k → k+1)
   ──────────────────────────────────────────────────────────── */
const N = SAGA.length;
const TOTAL = N + 2;
const plateau = (k: number) => 2.25 + k;
/** aproximação da câmera na mão (fase 1) */
const DOLLY = 1.1;

/* pontos medidos na ilustração de referência (0–1 da imagem) */
const CAN = { x: 0.2439, y: 0.4529, h: 0.53, rot: -15.4 };
const FACE = { x: 0.432, y: 0.019, w: 0.258, h: 0.459 };

/* falas da Nazuna quando alguém cutuca */
const SAY_FIRST = "Psiu… rola pra baixo. Os sabores saem da minha mão.";
const SAY = [
  "Ei! Ainda acordado?",
  "Quer um gole? …Brincadeira. É meu.",
  "Nunca viu uma vampira de Monster na mão?",
  "Zero açúcar. Zero sono.",
  "Cutuca de novo e eu te mordo.",
  "A noite tá só começando.",
];

const RING = "夜ふかし · STAY UP LATE · MONSTER ENERGY × NAZUNA NANAKUSA · EDIÇÃO NANAKUSA · UNLEASH THE NIGHT · ";

const pad = (i: number) => String(i + 1).padStart(2, "0");
const TASTE = [
  ["doce", "Doce"],
  ["citrico", "Cítrico"],
  ["frutado", "Frutado"],
  ["gelo", "Gelo"],
] as const;

function Chars({ text, className }: { text: string; className: string }) {
  return (
    <>
      {Array.from(text).map((c, i) => (
        <span className="chm" key={i}>
          <span className={className}>{c === " " ? " " : c}</span>
        </span>
      ))}
    </>
  );
}

export function Saga() {
  const root = useRef<HTMLElement>(null);
  const can = useRef<CanSpinHandle>(null);
  const goTo = useRef<(k: number) => void>(() => {});
  const poke = useRef<() => void>(() => {});

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const q = gsap.utils.selector(el);
      const reduce = prefersReducedMotion();
      const pin = q<HTMLElement>(".saga__pin")[0];
      const hero = q<HTMLElement>(".hero")[0];
      const stage = q<HTMLElement>(".hero__stage")[0];
      const canWrap = q<HTMLElement>(".saga__can")[0];
      const card = q<HTMLElement>(".saga__card")[0];
      const bubble = q<HTMLElement>(".hero__say")[0];
      const words = q<HTMLElement>(".saga__word");
      const items = q<HTMLElement>(".saga__item");
      const quotes = q<HTMLElement>(".saga__quote");
      const navItems = q<HTMLElement>(".saga__nav-item");
      const segs = q<HTMLElement>(".saga__seg");
      const counter = q<HTMLElement>(".saga__count b")[0];

      /* ── a Nazuna viva (WebGL); sem WebGL, as camadas viram <img> ── */
      const live = NazunaLive.create(q<HTMLCanvasElement>(".hero__gl--bg")[0], q<HTMLCanvasElement>(".hero__gl--fg")[0]);
      const S = live?.state;
      // só em desenvolvimento: acesso para os testes de captura quadro a quadro
      if (process.env.NODE_ENV !== "production") (window as unknown as { __nazuna?: NazunaLive | null }).__nazuna = live;
      const goStatic = () => hero.classList.add("is-static");
      if (!live || !S) goStatic();
      else {
        if (reduce) Object.assign(S, { reveal: 1, light: 1, focus: 1, rim: 1, blink: 0 });
        live.load(isMobile()).catch(goStatic);
      }

      /* ── geometria (recalculada a cada refresh) ── */
      const G = { sx: 0, sy: 0, sw: 1, sh: 1, pw: 1, ph: 1, cx: 0, cy: 0, start: 1, ex: 0, ey: 0, tx: 0, ty: 0, s: 1, r: 20, mobile: false };
      const measure = () => {
        G.mobile = isMobile();
        G.sx = stage.offsetLeft;
        G.sy = stage.offsetTop;
        G.sw = stage.offsetWidth;
        G.sh = stage.offsetHeight;
        G.pw = pin.clientWidth;
        G.ph = pin.clientHeight;
        const canH = (canWrap.querySelector(".canspin") as HTMLElement | null)?.offsetHeight || 400;
        G.cx = G.sx + CAN.x * G.sw;
        G.cy = G.sy + CAN.y * G.sh;
        G.start = (CAN.h * G.sh) / canH;
        G.ex = G.pw / 2;
        G.ey = G.ph * (G.mobile ? 0.44 : 0.52);
        const cw = card.offsetWidth;
        G.s = cw / (FACE.w * G.sw);
        G.tx = card.offsetLeft - G.sx - G.s * FACE.x * G.sw;
        G.ty = card.offsetTop - G.sy - G.s * FACE.y * G.sh;
        G.r = parseFloat(getComputedStyle(card).borderTopLeftRadius) || 20;
      };
      measure();
      ScrollTrigger.addEventListener("refreshInit", measure);

      const proxy = { mix: 0, spin: 0 };
      let active = -1;

      const setActive = (k: number) => {
        if (k === active) return;
        active = k;
        navItems.forEach((n, i) => n.classList.toggle("is-active", i === k));
        segs.forEach((n, i) => {
          n.classList.toggle("is-active", i === k);
          n.classList.toggle("is-done", i < k);
        });
        if (counter) counter.textContent = pad(k);
        items.forEach((it, i) => it.setAttribute("aria-hidden", String(i !== k)));
      };
      setActive(0);

      /* ── estado inicial ── */
      gsap.set(canWrap, { xPercent: -50, yPercent: -50 });
      gsap.set(q(".saga__char"), { yPercent: 115, y: 0 });
      gsap.set(items, { autoAlpha: 0 });
      gsap.set(quotes, { autoAlpha: 0 });
      gsap.set(bubble, { autoAlpha: 0 });

      /* só desenha enquanto a seção está na tela */
      let inView = true;
      const vis = ScrollTrigger.create({
        trigger: el,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => {
          inView = self.isActive;
          if (!live || reduce) return;
          if (inView) live.start();
          else live.stop();
        },
      });
      if (live && !reduce) live.start();

      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: el,
          start: "top top",
          end: "bottom bottom",
          scrub: reduce ? true : 0.9,
          invalidateOnRefresh: true,
        },
      });

      /* ── fase 1: câmera na mão; a lata desenhada vira energia e a real acende ── */
      tl.fromTo(
        stage,
        { x: 0, y: 0, scale: 1, clipPath: "inset(0% 0% 0% 0% round 0px)" },
        {
          x: () => (1 - DOLLY) * CAN.x * G.sw,
          y: () => (1 - DOLLY) * CAN.y * G.sh,
          scale: DOLLY,
          duration: 1,
          ease: "power1.in",
        },
        0,
      )
        .fromTo(
          canWrap,
          { x: () => G.cx, y: () => G.cy, rotation: CAN.rot, scale: () => G.start },
          { scale: () => G.start * DOLLY, duration: 1, ease: "power1.in" },
          0,
        )
        .fromTo(canWrap, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.22 }, 0.5)
        .fromTo(".saga__burst", { autoAlpha: 0, scale: 0.2 }, { autoAlpha: 1, scale: 1, duration: 0.2, ease: "power2.out" }, 0.46)
        .to(".saga__burst", { autoAlpha: 0, scale: 1.6, duration: 0.3, ease: "power1.in" }, 0.66)
        .to(".hero__name", { yPercent: 18, autoAlpha: 0, duration: 0.5, ease: "power2.in" }, 0)
        .to(".hero__copy", { y: -40, autoAlpha: 0, duration: 0.45, ease: "power2.in" }, 0)
        .to(".hero__ringwrap", { autoAlpha: 0, scale: 1.12, duration: 0.6, ease: "power1.in" }, 0)
        .to(".hero__saywrap, .hero__scroll", { autoAlpha: 0, duration: 0.2 }, 0);
      if (S) tl.fromTo(S, { dissolve: 0 }, { dissolve: 1, duration: 0.42 }, 0.44);

      /* ── fase 2: a lata salta da mão; a ilustração vira o card ── */
      tl.to(
        stage,
        {
          x: () => G.tx,
          y: () => G.ty,
          scale: () => G.s,
          clipPath: () =>
            `inset(${FACE.y * 100}% ${(1 - FACE.x - FACE.w) * 100}% ${(1 - FACE.y - FACE.h) * 100}% ${FACE.x * 100}% round ${G.r / G.s}px)`,
          duration: 0.9,
          ease: "power3.inOut",
        },
        1,
      )
        .to(".hero__shade", { autoAlpha: 0, duration: 0.5 }, 1)
        .to(canWrap, { x: () => G.ex, duration: 1, ease: "power2.inOut" }, 1)
        .to(canWrap, { y: () => Math.min(G.cy, G.ey) - G.ph * 0.14, duration: 0.45, ease: "power2.out" }, 1)
        .to(canWrap, { y: () => G.ey, duration: 0.55, ease: "power2.inOut" }, 1.45)
        .to(canWrap, { rotation: 0, scale: 1, duration: 1, ease: "power2.inOut" }, 1)
        .to(proxy, { spin: reduce ? 0 : 720, duration: 1, ease: "power2.inOut" }, 1)
        .fromTo(pin, { "--bg": "#07050b", "--glow": "rgba(0, 0, 0, 0)" }, { "--bg": SAGA[0].bg, "--glow": SAGA[0].glow, duration: 0.8 }, 1.15)
        .fromTo(".saga__floor", { autoAlpha: 0, scaleX: 0.3 }, { autoAlpha: 1, scaleX: 1, duration: 0.5 }, 1.5)
        .fromTo(".saga__card", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }, 1.72)
        .fromTo(".saga__bubble", { autoAlpha: 0, x: -16 }, { autoAlpha: 1, x: 0, duration: 0.3 }, 1.75)
        .fromTo(quotes[0], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }, 1.8)
        .to(words[0].querySelectorAll(".saga__char"), { yPercent: 0, duration: 0.5, stagger: 0.02, ease: "power3.out" }, 1.4)
        .fromTo(".saga__info", { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: "power2.out" }, 1.55)
        .fromTo(items[0], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }, 1.6)
        .fromTo(items[0].querySelectorAll(".saga__bar i"), { scaleX: 0 }, { scaleX: 1, duration: 0.35, stagger: 0.04 }, 1.7)
        .fromTo(".saga__nav, .saga__count, .saga__drag", { autoAlpha: 0, x: 24 }, { autoAlpha: 1, x: 0, duration: 0.35 }, 1.6);

      /* ── fase 3: os sabores (meia-volta: o próximo aparece no verso) ── */
      for (let k = 0; k < N - 1; k++) {
        const at = 2.5 + k;
        const d = 0.5;
        const next = SAGA[k + 1];
        tl.to(proxy, { mix: k + 1, duration: d, ease: "power2.inOut" }, at)
          .to(canWrap, { y: () => G.ey - G.ph * 0.07, rotation: -4, duration: d / 2, ease: "power2.out" }, at)
          .to(canWrap, { y: () => G.ey, rotation: 0, duration: d / 2, ease: "power2.in" }, at + d / 2)
          .to(pin, { "--bg": next.bg, "--glow": next.glow, duration: d }, at)
          /* fromTo + immediateRender:false = estados determinísticos mesmo pulando vários sabores de uma vez */
          .fromTo(words[k].querySelectorAll(".saga__char"), { yPercent: 0, y: 0 }, { yPercent: -115, duration: 0.24, stagger: 0.012, ease: "power2.in", immediateRender: false }, at)
          .fromTo(
            words[k + 1].querySelectorAll(".saga__char"),
            { yPercent: 115, y: 0 },
            { yPercent: 0, duration: 0.3, stagger: 0.014, ease: "power3.out", immediateRender: false },
            at + 0.2,
          )
          .fromTo(items[k], { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -18, duration: 0.2, immediateRender: false }, at)
          .fromTo(items[k + 1], { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.24, immediateRender: false }, at + 0.1)
          .fromTo(items[k + 1].querySelectorAll(".saga__bar i"), { scaleX: 0 }, { scaleX: 1, duration: 0.26, stagger: 0.03, immediateRender: false }, at + 0.16)
          .fromTo(quotes[k], { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.16, immediateRender: false }, at)
          .fromTo(quotes[k + 1], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, immediateRender: false }, at + 0.12)
          .to(card, { scale: 1.08, duration: d / 2, ease: "power2.out" }, at)
          .to(card, { scale: 1, duration: d / 2, ease: "power2.in" }, at + d / 2);
      }
      tl.set({}, {}, TOTAL);

      /* ── pose da lata a cada quadro (com balanço leve no patamar) ── */
      let lastDissolve = -1;
      const tick = (time: number) => {
        if (!inView) return;
        const t = tl.time();
        const settle = clamp((t - 1.85) / 0.25, 0, 1);
        const sway = reduce ? 0 : Math.sin(time * 0.9) * 0.28 * settle;
        const k = Math.min(N - 1, Math.floor(proxy.mix + 1e-4));
        const f = proxy.mix - k;
        const moving = f > 1e-3 && k < N - 1;
        can.current?.set(k, moving ? k + 1 : k, (proxy.spin * Math.PI) / 180 + (moving ? f * Math.PI : 0) + sway);
        setActive(Math.round(proxy.mix));
        // sem laço de animação (movimento reduzido), redesenha só quando a lata se desfaz
        if (reduce && live && S && S.dissolve !== lastDissolve) {
          lastDissolve = S.dissolve;
          live.renderOnce();
        }
      };
      gsap.ticker.add(tick);
      tick(0);

      goTo.current = (k: number) => {
        const st = tl.scrollTrigger;
        if (!st) return;
        const y = st.start + (plateau(k) / TOTAL) * (st.end - st.start);
        const lenis = getLenis();
        if (lenis) lenis.scrollTo(y, { duration: 1.4 });
        else window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
      };

      /* ── fala (balão) ── */
      const sayText = bubble.querySelector("p")!;
      let sayTl: gsap.core.Timeline | null = null;
      let lastLine = -1;
      const say = (text: string, hold = 2.8) => {
        sayTl?.kill();
        sayText.textContent = text;
        sayTl = gsap
          .timeline()
          .fromTo(bubble, { autoAlpha: 0, scale: 0.6, y: 12 }, { autoAlpha: 1, scale: 1, y: 0, duration: reduce ? 0.01 : 0.55, ease: "back.out(2.2)" })
          .to(bubble, { autoAlpha: 0, y: -8, duration: 0.35, ease: "power2.in" }, `+=${hold}`);
      };
      poke.current = () => {
        live?.poke();
        let i = Math.floor(Math.random() * SAY.length);
        if (i === lastLine) i = (i + 1) % SAY.length;
        lastLine = i;
        say(SAY[i]);
      };

      /* ── entrada (depois do loader): a lua nasce, ela acende e abre os olhos ── */
      const intro = () => {
        if (reduce) return;
        const it = gsap.timeline();
        if (S) {
          it.fromTo(S, { reveal: 0 }, { reveal: 1, duration: 2.6, ease: "power2.inOut" }, 0)
            .fromTo(S, { zoom: 1.14 }, { zoom: 1, duration: 3.6, ease: "expo.out" }, 0)
            .fromTo(S, { rim: 0 }, { rim: 1, duration: 1.2, ease: "power2.out" }, 0.45)
            .fromTo(S, { light: 0 }, { light: 1, duration: 1.8, ease: "power2.inOut" }, 0.95)
            .fromTo(S, { focus: 0 }, { focus: 1, duration: 1.9, ease: "power3.inOut" }, 1.05)
            // acorda: entreabre, segura, abre de vez e pisca (fecha rápido, abre devagar)
            .to(S, { blink: 0.5, duration: 0.32, ease: "power2.out" }, 1.9)
            .to(S, { blink: 0, duration: 0.38, ease: "power2.inOut" }, 2.45)
            .to(S, { blink: 1, duration: 0.075, ease: "power2.in" }, 3.05)
            .to(S, { blink: 0, duration: 0.18, ease: "power3.out" }, 3.16);
        } else {
          it.fromTo(".hero__still", { scale: 1.12, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 2.2, ease: "expo.out" }, 0);
        }
        it.fromTo(".hero__ring", { autoAlpha: 0, rotate: -40 }, { autoAlpha: 1, rotate: 0, duration: 2.6, ease: "expo.out" }, 1.0)
          .fromTo(".hero__nch", { yPercent: 105 }, { yPercent: 0, duration: 1.3, stagger: 0.06, ease: "apple" }, 1.35)
          .fromTo(".hero__li", { yPercent: 110 }, { yPercent: 0, duration: 1.1, stagger: 0.1, ease: "apple" }, 1.9)
          .fromTo(".hero__fade", { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.08, ease: "apple" }, 2.1)
          .add(() => {
            if (window.scrollY > 40) return;
            live?.wink();
            say(SAY_FIRST, 4.2);
          }, 3.6);
      };
      if (!reduce) {
        gsap.set(".hero__nch", { yPercent: 105 });
        gsap.set(".hero__li", { yPercent: 110 });
        gsap.set(".hero__fade, .hero__ring", { autoAlpha: 0 });
      }
      if (document.documentElement.dataset.intro === "done") intro();
      else window.addEventListener("intro", intro, { once: true });

      /* ── ponteiro: ela acompanha com a cabeça; a cena tem paralaxe ── */
      let onMove: ((e: PointerEvent) => void) | null = null;
      if (live && isFinePointer() && !reduce) {
        onMove = (e: PointerEvent) => live.pointer((e.clientX / window.innerWidth - 0.5) * 2, (e.clientY / window.innerHeight - 0.5) * 2);
        el.addEventListener("pointermove", onMove);
      }

      return () => {
        gsap.ticker.remove(tick);
        ScrollTrigger.removeEventListener("refreshInit", measure);
        window.removeEventListener("intro", intro);
        if (onMove) el.removeEventListener("pointermove", onMove);
        sayTl?.kill();
        vis.kill();
        live?.destroy();
      };
    },
    { scope: root },
  );

  return (
    <section className="saga" id="inicio" ref={root} style={{ "--units": TOTAL } as CSSProperties} aria-label="Monster × Nazuna: os sabores">
      {/* âncora do menu "Sabores": cai no patamar do primeiro sabor */}
      <span id="sabores" className="saga__anchor" style={{ top: `calc(${plateau(0)} * var(--unit) + 80px)` }} />

      <div className="saga__pin grain">
        <div className="saga__bg" aria-hidden>
          <i className="saga__glow" />
          <i className="saga__grid" />
        </div>

        <div className="saga__words" aria-hidden>
          {SAGA.map((f) => (
            <div className="saga__word" key={f.id} style={{ "--len": f.name.length } as CSSProperties}>
              <Chars text={f.name.toUpperCase()} className="saga__char" />
            </div>
          ))}
        </div>

        {/* ── HERO: a ilustração viva. Ordem das camadas = profundidade:
               fundo → anel de texto → nome (atrás dela) → Nazuna → contorno do nome ── */}
        <div className="hero">
          <div className="hero__stage" role="img" aria-label="Nazuna Nanakusa sob a lua verde, segurando uma lata de Monster Energy Ultra e fazendo um V">
            <canvas className="hero__gl hero__gl--bg" aria-hidden />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="hero__still hero__still--bg" src="/images/hero/nazuna-bg.webp" alt="" aria-hidden draggable={false} loading="lazy" />
            <i className="hero__dim" aria-hidden />

            <div className="hero__ringwrap" aria-hidden>
              <svg className="hero__ring" viewBox="0 0 1000 1000">
                <defs>
                  <path id="moon-ring" d="M500,500 m-460,0 a460,460 0 1,1 920,0 a460,460 0 1,1 -920,0" />
                </defs>
                <text>
                  <textPath href="#moon-ring" textLength={2890} lengthAdjust="spacing">
                    {RING + RING}
                  </textPath>
                </text>
              </svg>
            </div>

            <p className="hero__name hero__name--back display" aria-hidden>
              <Chars text="NAZUNA" className="hero__nch" />
            </p>

            <canvas className="hero__gl hero__gl--fg" aria-hidden />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="hero__still hero__still--fg" src="/images/hero/nazuna-fg.webp" alt="" aria-hidden draggable={false} loading="lazy" />

            <p className="hero__name hero__name--front display" aria-hidden>
              <Chars text="NAZUNA" className="hero__nch" />
            </p>

            <button className="hero__poke" onClick={() => poke.current()} aria-label="Cutucar a Nazuna" data-cursor="Cutucar" />
            <div className="hero__saywrap">
              <div className="hero__say glass glass--strong" role="status" aria-live="polite">
                <span className="hero__say-who hud">Nazuna</span>
                <p />
              </div>
            </div>
            <i className="saga__burst" aria-hidden />
          </div>

          <i className="hero__shade" aria-hidden />

          <div className="hero__copy">
            <p className="hero__eyebrow hero__fade hud">Monster Energy × Nazuna Nanakusa</p>
            <h1 className="hero__title">
              <span className="sr-only">Monster Energy × Nazuna, Edição Nanakusa: Unleash the Night</span>
              <span className="hero__line display" aria-hidden>
                <span className="hero__li">Unleash</span>
              </span>
              <span className="hero__line hero__line--serif serif" aria-hidden>
                <span className="hero__li">the night</span>
              </span>
            </h1>
            <p className="hero__sub hero__fade">
              <span className="jp">夜ふかし</span> Os {N} sabores saem direto da mão dela.
            </p>
            <div className="hero__cta hero__fade">
              <button className="btn btn--green" onClick={() => goTo.current(0)} data-cursor="Rolar">
                Ver os sabores <ArrowDown width={18} height={18} />
              </button>
              <button className="btn btn--glass" onClick={() => scrollToTarget("#catalogo")}>
                Catálogo <ArrowRight width={18} height={18} />
              </button>
            </div>
          </div>

          <div className="hero__scroll">
            <button className="hero__fade hud" onClick={() => goTo.current(0)} aria-label="Rolar até os sabores">
              <i aria-hidden />
              <span>Role</span>
            </button>
          </div>
        </div>

        {/* ── CENA DOS SABORES ── */}
        <div className="saga__card" aria-hidden>
          <span className="saga__card-tag">P1</span>
          <span className="saga__card-hp">
            <i />
          </span>
        </div>

        <div className="saga__bubble glass" aria-live="polite">
          <span className="saga__bubble-who">Nazuna</span>
          <div className="saga__quotes">
            {SAGA.map((f) => (
              <p className="saga__quote" key={f.id}>
                “{f.quote}”
              </p>
            ))}
          </div>
        </div>

        <div className="saga__can" aria-hidden>
          <i className="saga__floor" />
          <div className="saga__float">
            <CanSpin flavors={SAGA} ref={can} />
          </div>
        </div>

        <div className="saga__info glass glass--strong">
          <div className="saga__segs" role="tablist" aria-label="Escolher sabor">
            {SAGA.map((f, i) => (
              <button key={f.id} className="saga__seg" role="tab" aria-label={f.name} onClick={() => goTo.current(i)}>
                <i />
              </button>
            ))}
          </div>
          <div className="saga__items">
            {SAGA.map((f, i) => (
              <article className="saga__item" key={f.id} aria-hidden={i !== 0} style={{ "--c": f.can.claw, "--c2": f.can.body } as CSSProperties}>
                <div className="saga__item-top">
                  <span className="pill" style={{ "--pc": f.glow } as CSSProperties}>
                    {lineLabel(f.line)}
                  </span>
                  <span className="saga__num hud">
                    {pad(i)}
                    <small>/{N}</small>
                  </span>
                </div>
                <h2 className="saga__name display">{f.name}</h2>
                <p className="saga__tag">{f.tagline}</p>
                <ul className="saga__notes">
                  {f.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
                <dl className="saga__stats hud">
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
                <ul className="saga__taste">
                  {TASTE.map(([key, label]) => (
                    <li key={key} className="saga__bar">
                      <span>{label}</span>
                      <b>
                        <i style={{ "--v": f.taste[key] / 100 } as CSSProperties} />
                      </b>
                    </li>
                  ))}
                </ul>
                <button className="saga__more" onClick={() => openFlavor({ id: f.id, list: SAGA_IDS })} tabIndex={i === 0 ? 0 : -1}>
                  Ver detalhes <ArrowRight width={16} height={16} />
                </button>
              </article>
            ))}
          </div>
        </div>

        <nav className="saga__nav" aria-label="Sabores">
          <ol>
            {SAGA.map((f, i) => (
              <li key={f.id}>
                <button className="saga__nav-item" onClick={() => goTo.current(i)} style={{ "--c": f.can.claw } as CSSProperties}>
                  <span className="hud">{pad(i)}</span>
                  <span>{f.name}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <p className="saga__count hud" aria-hidden>
          <b>01</b>
          <span>/{N}</span>
        </p>
        <p className="saga__drag hud" aria-hidden>
          ROLE PARA GIRAR
        </p>
      </div>
    </section>
  );
}
