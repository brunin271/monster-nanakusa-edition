"use client";

import { useRef, type CSSProperties } from "react";

import { Can2D } from "@/components/can/Can2D";
import { openFlavor, toast, usePack } from "@/components/catalog/PackProvider";
import { ArrowRight, PlusIcon } from "@/components/ui/Icons";
import { PHOTOS } from "@/data/credits";
import { DROPS, lineLabel } from "@/data/flavors";
import { flyToPack } from "@/lib/flyToPack";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/motion";

const DROP_IDS = DROPS.map((d) => d.id);

/** selo giratório "NOVO" */
function Stamp() {
  return (
    <svg className="nw__stamp" viewBox="0 0 100 100" aria-hidden>
      <defs>
        <path id="nw-circle" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
      </defs>
      <text>
        <textPath href="#nw-circle">NOVO • DROP 25/26 • NOVO • DROP 25/26 •</textPath>
      </text>
      <circle cx="50" cy="50" r="17" />
      <path d="M50 38 l3.5 8 8.5 .8 -6.5 5.6 2 8.4 -7.5-4.5 -7.5 4.5 2-8.4 -6.5-5.6 8.5-.8z" />
    </svg>
  );
}

/**
 * Novidades: trilho horizontal preso na tela. Cada lata "rola" a arte
 * conforme atravessa a tela, o nome gigante desliza no sentido oposto e o
 * fundo assume a cor do lançamento que está no centro.
 */
export function News() {
  const root = useRef<HTMLElement>(null);
  const { add, getTarget } = usePack();
  const bg = PHOTOS["long-exposure"];

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const track = el.querySelector<HTMLElement>(".nw__track")!;
      const slides = gsap.utils.toArray<HTMLElement>(".nw__slide", el);
      const counter = el.querySelector<HTMLElement>(".nw__count b")!;
      const bar = el.querySelector<HTMLElement>(".nw__bar i")!;

      const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
      const setHeight = () => {
        el.style.height = `${distance() + window.innerHeight}px`;
      };
      setHeight();

      if (prefersReducedMotion()) {
        el.classList.add("is-static");
        el.style.height = "";
        return;
      }

      const skewTo = gsap.quickTo(slides, "skewX", { duration: 0.6, ease: "power3.out" });
      const settle = gsap.delayedCall(0.14, () => skewTo(0)).pause();

      const scroller = gsap.to(track, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: el,
          start: "top top",
          end: () => `+=${distance()}`,
          scrub: 0.8,
          invalidateOnRefresh: true,
          onRefreshInit: setHeight,
          onUpdate: (self) => {
            skewTo(gsap.utils.clamp(-6, 6, self.getVelocity() / -360));
            settle.restart(true);
            bar.style.transform = `scaleX(${self.progress})`;
          },
        },
      });

      slides.forEach((s, i) => {
        const can = s.querySelector<HTMLElement>(".can2d");
        if (can) {
          gsap.fromTo(
            can,
            { rotation: 8 },
            {
              rotation: -8,
              ease: "none",
              scrollTrigger: { trigger: s, containerAnimation: scroller, start: "left right", end: "right left", scrub: true },
            },
          );
        }
        gsap.fromTo(
          s.querySelector(".nw__ghost"),
          { xPercent: 18 },
          {
            xPercent: -18,
            ease: "none",
            scrollTrigger: { trigger: s, containerAnimation: scroller, start: "left right", end: "right left", scrub: true },
          },
        );
        ScrollTrigger.create({
          trigger: s,
          containerAnimation: scroller,
          start: "left 60%",
          end: "right 60%",
          onToggle: (self) => {
            if (!self.isActive) return;
            counter.textContent = String(i + 1).padStart(2, "0");
            gsap.to(el, { "--nw-glow": s.dataset.glow, duration: 0.8, overwrite: "auto" });
            slides.forEach((o) => o.classList.toggle("is-on", o === s));
          },
        });
      });

      gsap.from(".nw__head > *", {
        y: 40,
        autoAlpha: 0,
        stagger: 0.08,
        duration: 1,
        ease: "apple",
        scrollTrigger: { trigger: el, start: "top 70%" },
      });
      gsap.from(slides, {
        y: 140,
        rotation: 5,
        autoAlpha: 0,
        stagger: 0.08,
        duration: 1.3,
        ease: "apple",
        scrollTrigger: { trigger: el, start: "top 55%" },
      });
    },
    { scope: root },
  );

  const addDrop = (id: string, name: string, btn: HTMLElement) => {
    const can = btn.closest(".nw__slide")?.querySelector<HTMLElement>(".can2d") ?? null;
    flyToPack(can, getTarget(), () => {
      add(id);
      toast(`${name} no seu pack`);
    });
  };

  return (
    <section className="nw" id="novidades" ref={root} aria-labelledby="nw-title" style={{ "--nw-glow": DROPS[0].glow } as CSSProperties}>
      <div className="nw__pin">
        <div className="nw__bg" aria-hidden>
          {bg && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={bg.src} alt="" width={bg.w} height={bg.h} loading="lazy" />
          )}
        </div>

        <header className="nw__head wrap">
          <div>
            <p className="eyebrow eyebrow--green">Drops 2025 → 2026</p>
            <h2 className="section-title" id="nw-title">
              Novidades <em>da madrugada</em>
            </h2>
          </div>
          <div className="nw__meta">
            <p>Os lançamentos mais recentes da Monster — do Orange Dreamsicle ao Strawberry Lemonade de edição limitada.</p>
            <div className="nw__progress hud">
              <span className="nw__count">
                <b>01</b>/{String(DROPS.length).padStart(2, "0")}
              </span>
              <span className="nw__bar">
                <i />
              </span>
            </div>
          </div>
        </header>

        <div className="nw__rail">
          <div className="nw__track">
            {DROPS.map((f, i) => (
              <article
                className={`nw__slide${i === 0 ? " is-on" : ""}`}
                key={f.id}
                data-glow={f.glow}
                style={{ "--c": f.can.claw, "--g": f.glow, "--b": f.can.body } as CSSProperties}
              >
                <span className="nw__ghost display" aria-hidden>
                  {f.name}
                </span>
                <span className="nw__index hud" aria-hidden>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <button className="nw__can" onClick={(e) => openFlavor({ id: f.id, source: e.currentTarget.querySelector<HTMLElement>(".can2d"), list: DROP_IDS })} aria-label={`Ver ${f.name}`} data-cursor="Ver">
                  <i className="nw__halo" aria-hidden />
                  <Can2D flavor={f} />
                </button>
                <div className="nw__info">
                  <div className="nw__tags">
                    <span className="badge-new">NOVO</span>
                    {f.limited && <span className="badge-new badge-new--limited">LIMITADA</span>}
                    <span className="nw__date hud">{f.drop}</span>
                  </div>
                  <h3 className="nw__name display">{f.name}</h3>
                  <p className="nw__line">{lineLabel(f.line)}</p>
                  <p className="nw__tag">{f.tagline}</p>
                  <ul className="nw__notes">
                    {f.notes.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                  <div className="nw__actions">
                    <button className="btn btn--glass btn--sm" onClick={(e) => openFlavor({ id: f.id, source: e.currentTarget.closest(".nw__slide")?.querySelector<HTMLElement>(".can2d"), list: DROP_IDS })}>
                      Detalhes <ArrowRight width={16} height={16} />
                    </button>
                    <button className="nw__add" onClick={(e) => addDrop(f.id, f.name, e.currentTarget)} aria-label={`Adicionar ${f.name} ao pack`}>
                      <PlusIcon />
                    </button>
                  </div>
                </div>
                <Stamp />
              </article>
            ))}
            <div className="nw__end" aria-hidden>
              <span className="display">
                Mais
                <br />
                vindo
                <br />
                <em>aí.</em>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
