"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { Can2D } from "@/components/can/Can2D";
import { openFlavor, toast, usePack } from "@/components/catalog/PackProvider";
import { CloseIcon, PlusIcon, SearchIcon } from "@/components/ui/Icons";
import { PHOTOS } from "@/data/credits";
import { FLAVORS, LINES, lineLabel, type LineId } from "@/data/flavors";
import { flyToPack } from "@/lib/flyToPack";
import { Flip, gsap, ScrollTrigger, SplitText, useGSAP } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/motion";

type Filter = LineId | "todos" | "novos" | "zero";
type Sort = "destaque" | "cafeina" | "leve" | "az";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "todos", label: "Todos" },
  ...LINES.map((l) => ({ id: l.id as Filter, label: l.short })),
  { id: "zero", label: "Zero açúcar" },
  { id: "novos", label: "Novidades" },
];

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

export function Catalog() {
  const root = useRef<HTMLElement>(null);
  const flipState = useRef<Flip.FlipState | null>(null);
  const gridH = useRef(0);
  const [filter, setFilter] = useState<Filter>("todos");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("destaque");
  const { add, getTarget } = usePack();
  const shelf = PHOTOS["fridge"];

  /** captura as posições ANTES do React mexer no layout */
  const change = useCallback((fn: () => void) => {
    const cards = root.current?.querySelectorAll(".ct__item");
    if (cards?.length && !prefersReducedMotion()) {
      flipState.current = Flip.getState(cards);
      gridH.current = root.current?.querySelector<HTMLElement>(".ct__grid")?.offsetHeight ?? 0;
    }
    fn();
  }, []);

  const order = useMemo(() => {
    const list = FLAVORS.map((f, i) => ({ f, i }));
    if (sort === "cafeina") list.sort((a, b) => b.f.caffeine - a.f.caffeine || a.i - b.i);
    else if (sort === "leve") list.sort((a, b) => a.f.kcal - b.f.kcal || a.i - b.i);
    else if (sort === "az") list.sort((a, b) => a.f.name.localeCompare(b.f.name, "pt-BR"));
    return new Map(list.map((x, i) => [x.f.id, i]));
  }, [sort]);

  const visible = useMemo(() => {
    const q = norm(query.trim());
    return new Set(
      FLAVORS.filter((f) => {
        if (filter === "novos" && !f.drop) return false;
        if (filter === "zero" && f.sugar !== 0) return false;
        if (filter !== "todos" && filter !== "novos" && filter !== "zero" && f.line !== filter) return false;
        if (!q) return true;
        return norm(`${f.name} ${lineLabel(f.line)} ${f.badge} ${f.notes.join(" ")} ${f.tagline}`).includes(q);
      }).map((f) => f.id),
    );
  }, [filter, query]);

  const visibleIds = useMemo(
    () => FLAVORS.filter((f) => visible.has(f.id)).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)).map((f) => f.id),
    [visible, order],
  );

  /* Flip: cada lata vai da posição antiga para a nova; as que chegam sobem da prateleira */
  useLayoutEffect(() => {
    const state = flipState.current;
    flipState.current = null;
    if (!state) return;
    // a prateleira muda de altura junto (sem colapsar no meio da animação)
    const grid = root.current?.querySelector<HTMLElement>(".ct__grid");
    if (grid && gridH.current) {
      gsap.fromTo(grid, { height: gridH.current }, { height: grid.offsetHeight, duration: 0.8, ease: "apple", clearProps: "height" });
    }
    Flip.from(state, {
      duration: 0.8,
      ease: "apple",
      stagger: 0.015,
      scale: false,
      simple: true,
      onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, y: 60, scale: 0.85 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.8, ease: "apple", stagger: 0.03 }),
      onComplete: () => ScrollTrigger.refresh(),
    });
  }, [visible, order]);

  useGSAP(
    () => {
      const el = root.current;
      if (!el || prefersReducedMotion()) return;
      const split = SplitText.create(".ct__title", { type: "words,chars", charsClass: "ct__char" });
      gsap.from(split.chars, {
        yPercent: 100,
        rotateX: -80,
        autoAlpha: 0,
        stagger: 0.03,
        duration: 1.1,
        ease: "apple",
        transformOrigin: "50% 100%",
        scrollTrigger: { trigger: ".ct__head", start: "top 80%" },
      });
      gsap.from(".ct__tools > *, .ct__lead", {
        y: 30,
        autoAlpha: 0,
        stagger: 0.05,
        duration: 0.9,
        ease: "apple",
        scrollTrigger: { trigger: ".ct__head", start: "top 70%" },
      });
      ScrollTrigger.batch(".ct__item", {
        start: "top 92%",
        once: true,
        onEnter: (batch) =>
          gsap.fromTo(batch, { y: 80, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: 0.06, duration: 1, ease: "apple", overwrite: true }),
      });
      gsap.fromTo(
        ".ct__door",
        { "--door": 0 },
        { "--door": 1, ease: "none", scrollTrigger: { trigger: ".ct__fridge", start: "top 85%", end: "top 30%", scrub: 0.6 } },
      );
    },
    { scope: root },
  );

  const addOne = (id: string, name: string, btn: HTMLElement) => {
    const can = btn.closest(".ct__item")?.querySelector<HTMLElement>(".can2d") ?? null;
    flyToPack(can, getTarget(), () => {
      add(id);
      toast(`${name} no seu pack`);
    });
  };

  const count = visible.size;

  return (
    <section className="ct" id="catalogo" ref={root} aria-labelledby="ct-title">
      <div className="wrap">
        <header className="ct__head">
          <p className="eyebrow">Catálogo · 棚</p>
          <h2 className="ct__title section-title" id="ct-title">
            A geladeira da Nazuna
          </h2>
          <p className="ct__lead">
            {FLAVORS.length} sabores, uma garra. Filtre, gire a lata e monte seu pack para a madrugada.
          </p>

          <div className="ct__tools">
            <div className="ct__filters" role="tablist" aria-label="Filtrar por linha">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  role="tab"
                  aria-selected={filter === f.id}
                  className={`ct__chip${filter === f.id ? " is-on" : ""}`}
                  onClick={() => change(() => setFilter(f.id))}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="ct__row">
              <label className="ct__search glass">
                <SearchIcon />
                <span className="sr-only">Buscar sabor</span>
                <input
                  type="search"
                  placeholder="Buscar: manga, zero, uva…"
                  value={query}
                  onChange={(e) => {
                    const v = e.target.value;
                    change(() => setQuery(v));
                  }}
                />
                {query && (
                  <button type="button" onClick={() => change(() => setQuery(""))} aria-label="Limpar busca">
                    <CloseIcon width={16} height={16} />
                  </button>
                )}
              </label>
              <label className="ct__sort glass">
                <span className="sr-only">Ordenar</span>
                <select value={sort} onChange={(e) => change(() => setSort(e.target.value as Sort))}>
                  <option value="destaque">Destaques</option>
                  <option value="cafeina">Mais cafeína</option>
                  <option value="leve">Menos calorias</option>
                  <option value="az">A → Z</option>
                </select>
              </label>
              <span className="ct__count hud" aria-live="polite">
                {String(count).padStart(2, "0")} latas
              </span>
            </div>
          </div>
        </header>

        <div className="ct__fridge">
          <div className="ct__door" aria-hidden>
            {shelf && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shelf.src} alt="" width={shelf.w} height={shelf.h} loading="lazy" />
            )}
          </div>
          <ul className="ct__grid">
            {FLAVORS.map((f) => {
              const on = visible.has(f.id);
              return (
                <li
                  key={f.id}
                  className="ct__item"
                  data-flip-id={f.id}
                  hidden={!on}
                  style={{ order: order.get(f.id), "--c": f.can.claw, "--g": f.glow } as CSSProperties}
                >
                  <button
                    className="ct__open"
                    onClick={(e) => openFlavor({ id: f.id, source: e.currentTarget.querySelector<HTMLElement>(".can2d"), list: visibleIds })}
                    data-cursor="Girar"
                    aria-label={`Ver ${f.name}, ${lineLabel(f.line)}`}
                  >
                    <i className="ct__glow" aria-hidden />
                    <Can2D flavor={f} />
                  </button>
                  <div className="ct__meta">
                    <span className="ct__line hud">{lineLabel(f.line)}</span>
                    <h3 className="ct__name">{f.name}</h3>
                    <p className="ct__spec">
                      {f.caffeine} mg · {f.kcal} kcal{f.sugar === 0 ? " · zero" : ""}
                    </p>
                  </div>
                  {f.drop && <span className={`badge-new ct__new${f.limited ? " badge-new--limited" : ""}`}>{f.limited ? "LIMITADA" : "NOVO"}</span>}
                  <button className="ct__add" onClick={(e) => addOne(f.id, f.name, e.currentTarget)} aria-label={`Adicionar ${f.name} ao pack`}>
                    <PlusIcon width={18} height={18} />
                  </button>
                </li>
              );
            })}
          </ul>
          {count === 0 && (
            <p className="ct__empty">
              Nenhuma lata com esse nome na geladeira. <button onClick={() => change(() => { setQuery(""); setFilter("todos"); })}>Ver todas</button>
            </p>
          )}
        </div>
        <p className="ct__note">
          Latas ilustradas com o logo oficial; cores interpretadas da arte original. Valores aproximados por lata de 473 ml — confira sempre o rótulo.
        </p>
      </div>
    </section>
  );
}
