"use client";

import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from "react";

import { canSrc, type Flavor } from "@/data/flavors";
import { bindTex, dataTexture, fitCanvas, fullscreenProgram, getGL, imageTexture, loadImage, type Program } from "@/lib/gl";

/**
 * Lata real girando em 3D a partir de UMA foto de frente.
 *
 * Cada pixel da silhueta vira um ângulo no cilindro (asin da posição na
 * largura daquela linha); somando o giro `phi`, o rótulo "corre" em volta da
 * lata. A metade de trás mostra a foto `back` — na troca de sabor, o próximo
 * aparece no verso enquanto a lata gira. A luz da foto é retirada e reaplicada
 * pelo perfil de brilho medido em cada lata, então o reflexo fica parado na
 * tela enquanto o rótulo gira, como numa lata de verdade.
 */

const FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uImgF, uImgB, uDatF, uDatB;
uniform float uAspC, uAspF, uAspB, uPhi, uMix, uLodF, uLodB, uSpec;
const float PI = 3.14159265;

vec2 edges(sampler2D d, float v) { return texture(d, vec2(v, 0.25)).rg; }
float light(sampler2D d, float x) { return texture(d, vec2(x * 0.5 + 0.5, 0.75)).r; }

vec4 label(sampler2D img, sampler2D d, float lod, float v, float a, float dstL) {
  vec2 e = edges(d, v);
  float c = (e.x + e.y) * 0.5, hw = max((e.y - e.x) * 0.5, 1e-4);
  // um fio antes da borda: a orla da foto (anti-serrilhado) não entra no rótulo
  float xs = sin(a) * 0.965;
  vec4 col = textureLod(img, vec2(c + xs * hw, v), lod);
  if (col.a > 0.0) col.rgb /= col.a;
  col.rgb *= clamp(dstL / max(light(d, xs), 0.1), 0.4, 2.2);
  return col;
}

float sil(sampler2D img, float lod, float u, float v) {
  if (u < 0.0 || u > 1.0) return 0.0;
  return textureLod(img, vec2(u, v), lod).a;
}

void main() {
  float v = vUv.y;
  float uF = 0.5 + (vUv.x - 0.5) * uAspC / uAspF;
  float uB = 0.5 + (vUv.x - 0.5) * uAspC / uAspB;
  float a = mix(sil(uImgF, uLodF, uF, v), sil(uImgB, uLodB, uB, v), uMix);
  if (a < 0.002) { o = vec4(0.0); return; }

  vec2 eF = edges(uDatF, v), eB = edges(uDatB, v);
  float xF = (uF - (eF.x + eF.y) * 0.5) / max((eF.y - eF.x) * 0.5, 1e-4);
  float xB = (uB - (eB.x + eB.y) * 0.5) / max((eB.y - eB.x) * 0.5, 1e-4);
  float xn = clamp(mix(xF, xB, uMix), -1.0, 1.0);
  float th = asin(xn) + uPhi;
  th = mod(th + PI, 2.0 * PI) - PI;
  float dstL = mix(light(uDatF, xn), light(uDatB, xn), uMix);

  vec4 col = abs(th) <= PI * 0.5
    ? label(uImgF, uDatF, uLodF, v, th, dstL)
    : label(uImgB, uDatB, uLodB, v, th - sign(th) * PI, dstL);

  // brilho de estúdio que atravessa no giro
  float sp = exp(-pow((xn + 0.36) / 0.12, 2.0)) * uSpec;
  col.rgb += sp;
  o = vec4(col.rgb * a, a);
}`;

interface CanTex {
  img: WebGLTexture;
  dat: WebGLTexture;
  aspect: number;
  h: number;
}

/** mede a silhueta (bordas por linha) e o perfil de luz da foto */
function measure(img: HTMLImageElement) {
  const H = 256;
  const W = Math.max(64, Math.round((img.naturalWidth / img.naturalHeight) * H * 2.2));
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data;
  const L = new Float32Array(H).fill(-1);
  const R = new Float32Array(H).fill(-1);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (px[(y * W + x) * 4 + 3] > 127) {
        if (L[y] < 0) L[y] = x;
        R[y] = x + 1;
      }
    }
  }
  // linhas vazias herdam a vizinha válida
  let last = -1;
  for (let y = 0; y < H; y++) if (L[y] >= 0) last = y;
  for (let y = H - 1, nxt = -1; y >= 0; y--) {
    if (L[y] >= 0) nxt = y;
    else if (nxt >= 0) {
      L[y] = L[nxt];
      R[y] = R[nxt];
    }
  }
  for (let y = 0; y < H; y++)
    if (L[y] < 0 && last >= 0) {
      L[y] = L[last];
      R[y] = R[last];
    }

  // perfil de luz: luminância média por coluna normalizada (corpo da lata)
  const B = 256;
  const sum = new Float32Array(B);
  const cnt = new Float32Array(B);
  for (let y = Math.round(H * 0.16); y < H * 0.84; y++) {
    const cx = (L[y] + R[y]) / 2;
    const hw = (R[y] - L[y]) / 2;
    if (hw < 2) continue;
    for (let x = Math.ceil(L[y]); x < R[y]; x++) {
      const i = (y * W + x) * 4;
      if (px[i + 3] < 200) continue;
      const xn = (x + 0.5 - cx) / hw;
      const b = Math.min(B - 1, Math.max(0, Math.floor((xn * 0.5 + 0.5) * B)));
      sum[b] += (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
      cnt[b]++;
    }
  }
  let prof = Array.from(sum, (s, i) => (cnt[i] ? s / cnt[i] : NaN));
  for (let i = 0; i < B; i++) if (Number.isNaN(prof[i])) prof[i] = prof[i - 1] ?? 0.5;
  for (let pass = 0; pass < 3; pass++) {
    const r = 18;
    prof = prof.map((_, i) => {
      let s = 0;
      let n = 0;
      for (let k = -r; k <= r; k++) {
        const j = i + k;
        if (j >= 0 && j < B) {
          s += prof[j];
          n++;
        }
      }
      return s / n;
    });
  }
  const mx = Math.max(...prof) || 1;

  const data = new Float32Array(B * 2 * 4);
  for (let i = 0; i < B; i++) {
    const y = Math.min(H - 1, Math.floor((i / B) * H));
    data[i * 4] = L[y] / W;
    data[i * 4 + 1] = R[y] / W;
    data[i * 4 + 3] = 1;
    data[(B + i) * 4] = Math.max(0.1, prof[i] / mx);
    data[(B + i) * 4 + 3] = 1;
  }
  return { data, w: B, h: 2 };
}


export interface CanSpinHandle {
  /** `front`/`back` são índices em `flavors`; `phi` é o giro em radianos (0 = frente de `front`) */
  set(front: number, back: number, phi: number): void;
  readonly root: HTMLDivElement | null;
}

interface Props {
  flavors: Flavor[];
  ref?: Ref<CanSpinHandle>;
  className?: string;
  style?: CSSProperties;
  /** índice exibido antes do primeiro `set` */
  initial?: number;
  size?: "lg" | "sm";
}

const TAU = Math.PI * 2;
const wrap = (phi: number) => ((phi % TAU) + TAU) % TAU;
/** lado que está de frente para a câmera */
const facing = (front: number, back: number, phi: number) => {
  const p = wrap(phi);
  return p > Math.PI / 2 && p < (3 * Math.PI) / 2 ? back : front;
};

/**
 * `.canspin__poster` é a foto do lado visível: aparece quando não há WebGL e
 * é o que o clone leva quando a lata "voa" até o pack (um canvas clonado
 * sai em branco).
 */
export function CanSpin({ flavors, ref, className = "", style, initial = 0, size = "lg" }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const poster = useRef<HTMLImageElement>(null);
  const [fallback, setFallback] = useState(false);
  const api = useRef<{ set: CanSpinHandle["set"] } | null>(null);
  const key = flavors.map((f) => f.id).join("|");

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    // o efeito recomeça quando a lista muda (key), então a lista capturada vale
    const items = flavors;
    let shown = -1;
    const showPoster = (i: number) => {
      const f = items[Math.min(items.length - 1, Math.max(0, i))];
      if (i === shown || !f || !poster.current) return;
      shown = i;
      poster.current.src = canSrc(f.id, size);
    };

    const gl = getGL(cv);
    let prog: Program;
    try {
      if (!gl) throw new Error("sem webgl2");
      prog = fullscreenProgram(gl, FS, ["uImgF", "uImgB", "uDatF", "uDatB", "uAspC", "uAspF", "uAspB", "uPhi", "uMix", "uLodF", "uLodB", "uSpec"]);
    } catch {
      setFallback(true);
      api.current = { set: (front, back, phi) => showPoster(facing(front, back, phi)) };
      return;
    }
    const g = gl!;

    const cache = new Map<number, CanTex | "loading">();
    const want = { front: initial, back: initial, phi: 0 };
    let raf = 0;
    let alive = true;

    const ensure = (i: number) => {
      if (i < 0 || i >= items.length || cache.has(i)) return;
      cache.set(i, "loading");
      loadImage(canSrc(items[i].id, size))
        .then((img) => {
          if (!alive) return;
          const m = measure(img);
          cache.set(i, { img: imageTexture(g, img), dat: dataTexture(g, m.data, m.w, m.h), aspect: img.naturalWidth / img.naturalHeight, h: img.naturalHeight });
          schedule();
        })
        .catch(() => cache.delete(i));
    };

    const draw = () => {
      raf = 0;
      fitCanvas(cv, 2, 2_000_000);
      const n = items.length;
      const fi = Math.min(n - 1, Math.max(0, want.front));
      const bi = Math.min(n - 1, Math.max(0, want.back));
      ensure(fi);
      ensure(bi);
      ensure(fi + 1);
      ensure(fi - 1);
      const F = cache.get(fi);
      const Bk = cache.get(bi);
      const f = typeof F === "object" ? F : null;
      const b = typeof Bk === "object" ? Bk : f;
      g.viewport(0, 0, cv.width, cv.height);
      g.clearColor(0, 0, 0, 0);
      g.clear(g.COLOR_BUFFER_BIT);
      if (!f || !b) return;
      const phi = want.phi;
      // a silhueta acompanha o lado visível: sobe na ida (frente → verso) e
      // desce na volta, então um balanço "para trás" não troca a lata
      const pm = wrap(phi);
      const mix = fi === bi ? 0 : smooth(0.32 * Math.PI, 0.68 * Math.PI, pm) - smooth(1.32 * Math.PI, 1.68 * Math.PI, pm);
      prog.use();
      bindTex(g, 0, f.img, prog.u.uImgF);
      bindTex(g, 1, b.img, prog.u.uImgB);
      bindTex(g, 2, f.dat, prog.u.uDatF);
      bindTex(g, 3, b.dat, prog.u.uDatB);
      g.uniform1f(prog.u.uAspC, cv.width / cv.height);
      g.uniform1f(prog.u.uAspF, f.aspect);
      g.uniform1f(prog.u.uAspB, b.aspect);
      g.uniform1f(prog.u.uPhi, phi);
      g.uniform1f(prog.u.uMix, mix);
      g.uniform1f(prog.u.uLodF, Math.max(0, Math.log2(f.h / cv.height) - 0.25));
      g.uniform1f(prog.u.uLodB, Math.max(0, Math.log2(b.h / cv.height) - 0.25));
      g.uniform1f(prog.u.uSpec, 0.16 * Math.abs(Math.sin(phi)));
      prog.draw();
    };
    const schedule = () => {
      if (!raf && alive) raf = requestAnimationFrame(draw);
    };

    api.current = {
      set(front, back, phi) {
        showPoster(facing(front, back, phi));
        if (front === want.front && back === want.back && Math.abs(phi - want.phi) < 1e-4) return;
        want.front = front;
        want.back = back;
        want.phi = phi;
        schedule();
      },
    };
    showPoster(initial);
    const ro = new ResizeObserver(schedule);
    ro.observe(cv);
    schedule();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      // libera os recursos sem perder o contexto (o canvas pode ser reaproveitado)
      for (const t of cache.values()) {
        if (typeof t === "object") {
          g.deleteTexture(t.img);
          g.deleteTexture(t.dat);
        }
      }
      g.deleteProgram(prog.prog);
    };
    // recria só quando a lista de sabores muda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, size]);

  useImperativeHandle(
    ref,
    () => ({
      set(front, back, phi) {
        api.current?.set(front, back, phi);
      },
      get root() {
        return root.current;
      },
    }),
    [],
  );

  const first = flavors[Math.min(flavors.length - 1, Math.max(0, initial))];
  return (
    <div className={`canspin${fallback ? " is-static" : ""} ${className}`} ref={root} style={style}>
      <canvas ref={canvas} className="canspin__gl" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={poster} className="canspin__poster" src={first ? canSrc(first.id, size) : undefined} alt="" draggable={false} decoding="async" />
    </div>
  );
}

function smooth(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
