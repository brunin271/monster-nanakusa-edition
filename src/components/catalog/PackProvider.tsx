"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { flavorById } from "@/data/flavors";

const KEY = "nanakusa-pack-v1";
export const OPEN_FLAVOR = "flavor:open";
export const TOAST = "ui:toast";

export interface OpenFlavorDetail {
  id: string;
  /** elemento de onde a lata "sai" (Flip) */
  source?: HTMLElement | null;
  /** lista para navegar com ← → dentro do modal */
  list?: string[];
}

export function openFlavor(detail: OpenFlavorDetail) {
  window.dispatchEvent(new CustomEvent<OpenFlavorDetail>(OPEN_FLAVOR, { detail }));
}

export function toast(text: string) {
  window.dispatchEvent(new CustomEvent<string>(TOAST, { detail: text }));
}

interface PackCtx {
  items: Record<string, number>;
  count: number;
  add: (id: string, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  clear: () => void;
  open: boolean;
  setOpen: (v: boolean) => void;
  /** registra o botão do pack no header/dock (destino do "voo") */
  registerTarget: (el: HTMLElement | null) => void;
  getTarget: () => HTMLElement | null;
}

const Ctx = createContext<PackCtx | null>(null);

export function PackProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Record<string, number>>({});
  const [open, setOpen] = useState(false);
  const targets = useRef(new Set<HTMLElement>());
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, number>;
        const clean = Object.fromEntries(Object.entries(parsed).filter(([id, q]) => flavorById(id) && q > 0));
        // eslint-disable-next-line react-hooks/set-state-in-effect -- hidratar do localStorage só no cliente
        setItems(clean);
      }
    } catch {
      /* armazenamento indisponível */
    }
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      /* ignore */
    }
  }, [items]);

  const add = useCallback((id: string, qty = 1) => {
    setItems((s) => ({ ...s, [id]: Math.min(99, (s[id] ?? 0) + qty) }));
  }, []);

  const setQty = useCallback((id: string, qty: number) => {
    setItems((s) => {
      const next = { ...s };
      if (qty <= 0) delete next[id];
      else next[id] = Math.min(99, qty);
      return next;
    });
  }, []);

  const clear = useCallback(() => setItems({}), []);

  const registerTarget = useCallback((el: HTMLElement | null) => {
    if (el) targets.current.add(el);
  }, []);

  /* o destino visível (header no desktop, dock no celular) */
  const getTarget = useCallback(() => {
    for (const el of targets.current) {
      if (!el.isConnected) {
        targets.current.delete(el);
        continue;
      }
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight) return el;
    }
    return null;
  }, []);

  const count = useMemo(() => Object.values(items).reduce((a, b) => a + b, 0), [items]);

  const value = useMemo(
    () => ({ items, count, add, setQty, clear, open, setOpen, registerTarget, getTarget }),
    [items, count, add, setQty, clear, open, registerTarget, getTarget],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePack() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePack fora do PackProvider");
  return ctx;
}
