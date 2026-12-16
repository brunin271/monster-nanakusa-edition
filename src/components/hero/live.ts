import { bindTex, fitCanvas, fullscreenProgram, getGL, imageTexture, loadImage, type Program } from "@/lib/gl";

/**
 * Nazuna "viva" — a ilustração montada como um rig 2D (à la Live2D) em WebGL:
 *
 *  fundo  (nazuna-bg.webp)    placa sem a personagem: foco/desfoque (rack focus),
 *                             paralaxe, lua pulsando e vaga-lumes.
 *  corpo  (nazuna-body.webp)  ela recortada SEM a mão do "V" (o que ficava atrás
 *                             da mão foi preenchido). Deformado por campos de
 *                             movimento: respiração, cabeça, tranças, braço da
 *                             lata, baba — e as PÁLPEBRAS.
 *  mão    (nazuna-hand.webp)  camada própria que gira presa no pulso (como um
 *                             "rotation deformer"), com mola: o "V" dá um
 *                             tranco e assenta com balanço.
 *
 * Piscada de verdade: a faixa dos cílios de cima desce acompanhando a curva da
 * pálpebra (medida na ilustração), cobre o branco e a íris e encosta na linha
 * de baixo; o espaço que ela deixa vira pele, e uma sombra acompanha a borda.
 * Nada de "achatar" o olho.
 *
 * Entre os dois canvases fica o título em HTML — por isso ele passa *atrás*
 * dela. Coordenadas em fração da imagem (0–1, y para baixo).
 */

/* ── medidas da ilustração (2560×1440) ─────────────────────────────────────
 * Olhos: A = canto interno, B = canto externo. No referencial do olho, u vai
 * de A (0) a B (1) e v desce perpendicular (ambos em comprimentos do olho).
 * top(u) = margem da pálpebra de cima, bot(u) = linha de baixo — polinômios
 * de grau 4 ajustados à abertura do olho segmentada (branco + íris).        */
const EYES = {
  L: {
    a: [0.4768, 0.1917],
    b: [0.5385, 0.212],
    top: [0.13285, -1.42484, 3.0956, -3.48985, 1.63017],
    bot: [-0.22026, 2.75475, -7.40661, 8.07352, -3.20696],
    rng: [0.115, 1.013],
  },
  R: {
    a: [0.5823, 0.2389],
    b: [0.6365, 0.2779],
    top: [-0.05965, -0.7761, 2.74286, -4.10665, 2.4184],
    bot: [0.00568, 0.7836, -2.59247, 4.87972, -3.15763],
    rng: [-0.013, 0.908],
  },
};
/** caixa da camada da mão na imagem e o pivô do pulso */
const HAND = { box: [0.569921875, 0.161111111, 0.20625, 0.24375], wrist: [0.752, 0.368] };

const f = (n: number) => n.toFixed(6);
const v2 = (a: number[]) => `vec2(${f(a[0])}, ${f(a[1])})`;
const eyeArgs = (e: (typeof EYES)["L"]) =>
  `P(${v2(e.a)}), P(${v2(e.b)}), vec4(${e.top.slice(0, 4).map(f).join(", ")}), ${f(e.top[4])}, vec4(${e.bot.slice(0, 4).map(f).join(", ")}), ${f(e.bot[4])}, ${v2(e.rng)}`;

const COMMON = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
const float ASP = 1.7777778;
const vec2 MOON = vec2(0.565, 0.375);
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
`;

const BG_FS = `${COMMON}
uniform sampler2D uBg;
uniform float uTime, uReveal, uFocus, uZoom, uDissolve;
uniform vec2 uPtr;

void main() {
  vec2 uv = (vUv - 0.5) / uZoom + 0.5 + uPtr * vec2(-0.010, -0.007);
  // desfoque de lente: mip + 4 amostras giradas
  float lod = mix(5.6, 3.1, uFocus);
  float r = exp2(lod) / 1600.0 * 0.9;
  float a = uTime * 0.05;
  vec2 d1 = vec2(cos(a), sin(a)) * r, d2 = vec2(-d1.y, d1.x);
  vec3 c = textureLod(uBg, uv, lod).rgb * 0.36
         + (textureLod(uBg, uv + d1, lod).rgb + textureLod(uBg, uv - d1, lod).rgb
          + textureLod(uBg, uv + d2, lod).rgb + textureLod(uBg, uv - d2, lod).rgb) * 0.16;

  vec2 q = vUv * vec2(ASP, 1.0);
  float dm = length(q - MOON * vec2(ASP, 1.0));

  // a placa de fundo guarda um "fantasma" claro da lata desenhada (resto do
  // recorte): ali o fundo vira só desfoque escuro, para quando ela se desfaz
  vec2 cq = q - vec2(0.2439 * ASP, 0.4529);
  float cs = sin(0.2688), cc = cos(0.2688);
  cq = vec2(cc * cq.x - cs * cq.y, cs * cq.x + cc * cq.y);
  float canBox = (1.0 - smoothstep(0.12, 0.2, abs(cq.x))) * (1.0 - smoothstep(0.28, 0.36, abs(cq.y)));
  c = mix(c, textureLod(uBg, uv + vec2(0.0, 0.05), 7.0).rgb * 0.55, canBox * smoothstep(0.0, 0.6, uDissolve));

  // lua respirando
  float pulse = 0.5 + 0.5 * sin(uTime * 0.7);
  c += vec3(0.30, 1.0, 0.72) * exp(-pow(dm / 0.62, 2.0)) * (0.05 + 0.05 * pulse);

  // vaga-lumes subindo
  vec3 glow = vec3(0.0);
  for (int i = 0; i < 22; i++) {
    float fi = float(i);
    float sp = 0.018 + 0.03 * hash(vec2(fi, 3.1));
    float x = hash(vec2(fi, 1.7)) * ASP + 0.03 * sin(uTime * (0.4 + hash(vec2(fi, 9.0))) + fi);
    float y = 1.08 - fract(hash(vec2(fi, 5.3)) + uTime * sp) * 1.25;
    float s = 0.0016 + 0.0034 * hash(vec2(fi, 7.7));
    float fl = 0.55 + 0.45 * sin(uTime * (2.0 + 3.0 * hash(vec2(fi, 2.2))) + fi * 4.0);
    float dd = length(q - vec2(x, y));
    glow += mix(vec3(0.55, 1.0, 0.35), vec3(0.45, 0.95, 1.0), hash(vec2(fi, 4.4))) * (s * s / (dd * dd + s * s * 0.6)) * fl * 0.55;
  }
  c += glow * smoothstep(0.0, 0.35, uReveal);

  // nascer da lua: a cena acende a partir dela
  float R = uReveal * 2.3;
  float lit = smoothstep(R, R - 0.45, dm);
  float ring = exp(-pow((dm - R) / 0.05, 2.0)) * (1.0 - uReveal) * 1.4;
  c = c * lit + vec3(0.45, 1.0, 0.75) * ring;

  // vinheta
  float v = length((vUv - vec2(0.5, 0.46)) * vec2(1.0, 1.25));
  c *= mix(1.0, 0.38, smoothstep(0.42, 0.95, v));
  o = vec4(c, 1.0);
}`;


const FG_FS = `${COMMON}
uniform sampler2D uFg, uHand;
uniform float uTime, uBlinkL, uBlinkR, uLight, uRim, uDissolve, uHandA, uKick, uDrip, uZoom;
uniform vec2 uPtr;

const vec4 HBOX = vec4(${HAND.box.map(f).join(", ")});
const vec3 SKIN = vec3(0.878, 0.765, 0.83);
const vec3 EYE_SHADOW = vec3(0.74, 0.74, 0.86);
const vec3 LASH = vec3(0.12, 0.11, 0.25);

float soft(vec2 q, vec2 c, vec2 r) { return 1.0 - smoothstep(0.42, 1.0, length((q - c) / r)); }
vec2 rotAbout(vec2 q, vec2 p, float a) {
  float s = sin(a), co = cos(a);
  vec2 d = q - p;
  return p + vec2(co * d.x - s * d.y, s * d.x + co * d.y);
}
float seg(vec2 q, vec2 a, vec2 b, float r, out float h) {
  vec2 pa = q - a, ba = b - a;
  h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return 1.0 - smoothstep(r * 0.35, r, length(pa - ba * h));
}
vec2 P(vec2 uv) { return uv * vec2(ASP, 1.0); }
float poly(vec4 c, float c4, float u) { return c.x + u * (c.y + u * (c.z + u * (c.w + u * c4))); }

/*
 * Pálpebra de cima. s = ponto de origem (espaço P). Devolve o novo ponto de
 * origem e acumula em fx: x = pele (espaço que a faixa dos cílios deixou),
 * y = sombra sobre o olho logo abaixo da borda, z = sombra na pele junto aos
 * cílios, w = tom de "fechado": > 0 a faixa clara de cima vira pele, < 0 os
 * claros da faixa dos cílios escurecem (vira uma linha só, como no anime).
 */
vec2 lid(vec2 s, vec2 A, vec2 B, vec4 tc, float t4, vec4 bc, float b4, vec2 rng, float bl, inout vec4 fx) {
  if (bl < 0.002) return s;
  vec2 ax = B - A;
  float len = length(ax);
  vec2 ux = ax / len, vx = vec2(-ux.y, ux.x);
  vec2 d = s - A;
  float u = dot(d, ux) / len, v = dot(d, vx) / len;
  // nas pontas a abertura medida já vai a ~0: a transição pode ser curta
  float w = smoothstep(rng.x - 0.05, rng.x + 0.03, u) * (1.0 - smoothstep(rng.y - 0.03, rng.y + 0.05, u));
  if (w <= 0.0) return s;
  float uc = clamp(u, rng.x, rng.y);
  float C = poly(tc, t4, uc) - 0.006;   // margem (base dos cílios)
  float Lo = poly(bc, b4, uc);          // linha de baixo
  const float BT = 0.10;                // espessura da faixa que desce
  float S0 = C - BT;
  if (v < S0 - 0.075 || v > Lo + 0.035) return s;
  float closed = smoothstep(0.45, 1.0, bl) * w;
  if (v < S0) {
    fx.w = closed;                      // dobra + faixa clara: somem na pele ao fechar
    return s;
  }
  // fechado, a margem passa um pouco da linha de baixo (cobre a íris inteira)
  float D = max(0.0, Lo + 0.018 - C) * bl * w;
  float bt2 = BT - 0.12 * D;            // a faixa afina um pouco ao fechar
  float Cd = C + D, Md = Cd - bt2;
  float vs = v;
  if (v < Md) {
    // pele da pálpebra esticada: nasce da faixa clara de cima e vira pele
    vs = S0 - 0.015;
    fx.x = max(fx.x, max(smoothstep(S0, S0 + 0.03, v), closed) * step(0.0005, D));
    fx.z = max(fx.z, smoothstep(Md - 0.06, Md, v) * smoothstep(0.0, 0.03, D));
  } else if (v < Cd) {
    vs = S0 + (v - Md) * BT / bt2;      // a faixa dos cílios, transladada
    fx.w = -closed;
  } else {
    fx.y = max(fx.y, (1.0 - smoothstep(Cd, Cd + 0.09, v)) * smoothstep(0.0, 0.04, D) * (1.0 - smoothstep(Lo - 0.015, Lo + 0.025, v)));
  }
  return A + (ux * u + vx * vs) * len;
}

vec4 handAt(vec2 p) {
  vec2 h = (p - HBOX.xy) / HBOX.zw;
  if (h.x < 0.0 || h.y < 0.0 || h.x > 1.0 || h.y > 1.0) return vec4(0.0);
  return texture(uHand, h);
}

void main() {
  float t = uTime;
  vec2 uv = (vUv - 0.5) / uZoom + 0.5 + uPtr * vec2(0.006, 0.004);
  vec2 q = P(uv);

  // corpo inteiro: balanço leve ancorado embaixo + respiração
  vec2 g = rotAbout(q, P(vec2(0.55, 1.15)), 0.004 * sin(t * 0.55));
  float br = sin(t * 1.45);
  g.y += (1.0 - uv.y) * 0.0042 * br;

  // cabeça (com franja e tranças) gira no pescoço
  float wH = soft(q, P(vec2(0.565, 0.2)), vec2(0.30, 0.27));
  float aH = 0.016 * sin(t * 0.9) + 0.007 * sin(t * 2.3 + 1.0) + uPtr.x * 0.022 + uKick * 0.035 * sin(t * 9.0);
  vec2 headD = rotAbout(q, P(vec2(0.545, 0.47)), -aH) - q;
  headD.y += 0.0028 * sin(t * 1.45 + 0.7) - uPtr.y * 0.004;
  vec2 s = g + headD * wH;

  // tranças: pêndulo, mais solto na ponta
  float h;
  float wL = seg(q, P(vec2(0.395, 0.17)), P(vec2(0.428, 0.4)), 0.055, h);
  s.x += wL * h * h * 0.012 * sin(t * 2.1 - 0.4 + uPtr.x);
  float wR = seg(q, P(vec2(0.633, 0.37)), P(vec2(0.683, 0.48)), 0.05, h);
  s.x += wR * h * h * 0.010 * sin(t * 2.3 + 1.3);
  s.y += wR * h * 0.004 * sin(t * 2.3 + 2.0);

  // braço da lata: flutua
  float wC = soft(q, P(vec2(0.245, 0.47)), vec2(0.27, 0.38));
  float aC = 0.012 * sin(t * 1.1 + 0.8) + uPtr.x * 0.012;
  s += (rotAbout(q, P(vec2(0.40, 0.56)), -aC) - q) * wC;
  s.y += wC * 0.004 * sin(t * 1.1 + 0.8);

  // pálpebras
  vec4 fx = vec4(0.0);
  s = lid(s, ${eyeArgs(EYES.L)}, uBlinkL, fx);
  s = lid(s, ${eyeArgs(EYES.R)}, uBlinkR, fx);

  // baba: estica e solta uma gota
  float wD = (1.0 - smoothstep(0.007, 0.016, abs(q.x - P(vec2(0.546, 0.0)).x))) * smoothstep(0.34, 0.4, uv.y) * (1.0 - smoothstep(0.55, 0.62, uv.y));
  s.y -= wD * 0.018 * uDrip * smoothstep(0.36, 0.57, uv.y);

  vec2 st = s / vec2(ASP, 1.0);
  vec4 cb = texture(uFg, st);
  // pele da pálpebra fechando + sombras
  vec3 skin = SKIN * (1.0 - 0.1 * fx.z);
  cb = vec4(mix(cb.rgb, skin, fx.x), mix(cb.a, 1.0, fx.x));
  cb.rgb *= mix(vec3(1.0), EYE_SHADOW, fx.y);
  if (fx.w != 0.0) {
    float lc = dot(cb.rgb / max(cb.a, 0.001), vec3(0.299, 0.587, 0.114));
    if (fx.w > 0.0) cb.rgb = mix(cb.rgb, SKIN * cb.a, fx.w * mix(0.72, 1.0, smoothstep(0.6, 0.85, lc)));
    else cb.rgb = mix(cb.rgb, LASH * cb.a, -fx.w * 0.95 * smoothstep(0.22, 0.6, lc));
  }

  // a lata desenhada se desfaz em energia quando a real sai da mão
  vec3 glowE = vec3(0.0);
  if (uDissolve > 0.0) {
    vec2 cq = rotAbout(q, P(vec2(0.2439, 0.4529)), radians(15.4)) - P(vec2(0.2439, 0.4529));
    float box = (1.0 - smoothstep(0.14, 0.175, abs(cq.x))) * (1.0 - smoothstep(0.33, 0.4, abs(cq.y)));
    float n = noise(q * 38.0) * 0.6 + noise(q * 90.0) * 0.4;
    float th = uDissolve * 1.15;
    float gone = smoothstep(th - 0.04, th, n) * box;
    float edge = (1.0 - smoothstep(0.0, 0.06, abs(n - th))) * box * step(0.001, uDissolve) * (1.0 - uDissolve);
    float keep = 1.0 - (1.0 - gone) * box;
    cb *= keep;
    glowE = vec3(0.6, 1.0, 0.3) * edge * 1.6 * cb.a;
  }

  // mão do "V": acompanha um pouco a cabeça nos dedos e gira presa no pulso
  vec2 W = P(${v2(HAND.wrist)});
  float wF = wH * 0.85 * smoothstep(0.03, 0.22, length(q - W));
  vec2 hp = rotAbout(g + headD * wF, W, -uHandA);
  vec2 hst = hp / vec2(ASP, 1.0);
  vec4 ch = handAt(hst);

  vec4 c = ch + cb * (1.0 - ch.a);

  // gota caindo
  float cyc = fract(t / 4.2);
  float fall = max(0.0, cyc - 0.55) / 0.45;
  vec2 dp = P(vec2(0.547, 0.565 + fall * fall * 0.42));
  float dd = length((q - dp) * vec2(1.0, 0.7));
  float drop = smoothstep(0.0075, 0.004, dd) * step(0.001, fall) * (1.0 - fall);
  vec3 dropC = vec3(0.6, 1.0, 0.25);

  // luz de contorno vinda da lua (silhueta de corpo + mão)
  vec2 toMoon = normalize(P(MOON) - q);
  vec2 off = toMoon * vec2(0.0045 / ASP, 0.0045);
  float ha = handAt(hst + off).a;
  float aOff = ha + texture(uFg, st + off).a * (1.0 - ha);
  float rim = clamp(c.a - aOff, 0.0, 1.0);
  vec3 rimC = vec3(0.55, 1.0, 0.78) * rim * (0.7 + 0.3 * sin(t * 0.7));

  vec3 col = c.rgb + glowE;
  col = mix(col * 0.045, col, uLight);
  col += rimC * mix(1.6, 0.55, uLight) * uRim;

  o = vec4(col, c.a) + vec4(dropC * drop, drop) * 0.9 * uLight;
}`;

export interface LiveState {
  /** 0 → 1: a cena acende a partir da lua */
  reveal: number;
  /** 0 → 1: personagem sai da silhueta */
  light: number;
  /** 0 → 1: foco do fundo (rack focus) */
  focus: number;
  /** intensidade da luz de contorno */
  rim: number;
  /** 0 aberto, 1 fechado: olhos fechados à mão (a entrada usa); as piscadas somam */
  blink: number;
  /** lata desenhada se desfazendo */
  dissolve: number;
  /** "susto" da cabeça */
  kick: number;
  /** aproximação leve da câmera (1 = enquadramento normal) */
  zoom: number;
}

/* ── curvas de tempo ──────────────────────────────────────────────────────
 * Piscada natural: fecha rápido acelerando (~75 ms), segura um instante e
 * abre mais devagar, desacelerando (~180 ms) — a abertura é sempre mais lenta. */
function blinkCurve(x: number) {
  if (x < 0) return 0;
  if (x < 0.075) return (x / 0.075) ** 2;
  if (x < 0.11) return 1;
  if (x < 0.29) return (1 - (x - 0.11) / 0.18) ** 3;
  return 0;
}
/** piscadela: fecha suave, segura, abre */
function winkCurve(x: number) {
  if (x < 0) return 0;
  if (x < 0.12) return 0.5 - 0.5 * Math.cos((Math.PI * x) / 0.12);
  if (x < 0.5) return 1;
  if (x < 0.76) return (1 - (x - 0.5) / 0.26) ** 2;
  return 0;
}
const BLINK_LEN = 0.29;
const WINK_LEN = 0.76;

export class NazunaLive {
  readonly state: LiveState = { reveal: 0, light: 0, focus: 0, rim: 0, blink: 1, dissolve: 0, kick: 0, zoom: 1 };
  private bg: WebGL2RenderingContext;
  private fg: WebGL2RenderingContext;
  private pb!: Program;
  private pf!: Program;
  private tb: WebGLTexture | null = null;
  private tf: WebGLTexture | null = null;
  private th: WebGLTexture | null = null;
  private raf = 0;
  private t0 = performance.now();
  private last = -1;
  private running = false;
  private ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  /** agenda: piscadas, piscadela (olho dentro do "V") e gestos de mão */
  private ev = { blinkAt: 3.2, blink0: -10, wink0: -10, gestureAt: 9, flickAt: -1, flickS: 0 };
  /** mola do pulso (ângulo em rad) */
  private hand = { a: 0, v: 0 };
  private ro: ResizeObserver;
  private dead = false;
  ready = false;

  static create(bgCanvas: HTMLCanvasElement, fgCanvas: HTMLCanvasElement) {
    const bg = getGL(bgCanvas, { alpha: false });
    const fg = getGL(fgCanvas);
    if (!bg || !fg) return null;
    try {
      return new NazunaLive(bgCanvas, fgCanvas, bg, fg);
    } catch (e) {
      console.warn("[nazuna] sem WebGL:", e);
      return null;
    }
  }

  private constructor(
    private bgCanvas: HTMLCanvasElement,
    private fgCanvas: HTMLCanvasElement,
    bg: WebGL2RenderingContext,
    fg: WebGL2RenderingContext,
  ) {
    this.bg = bg;
    this.fg = fg;
    this.pb = fullscreenProgram(bg, BG_FS, ["uBg", "uTime", "uReveal", "uFocus", "uZoom", "uDissolve", "uPtr"]);
    this.pf = fullscreenProgram(fg, FG_FS, ["uFg", "uHand", "uTime", "uBlinkL", "uBlinkR", "uLight", "uRim", "uDissolve", "uHandA", "uKick", "uDrip", "uZoom", "uPtr"]);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(fgCanvas);
  }

  async load(small: boolean) {
    const [b, f, h] = await Promise.all([
      loadImage("/images/hero/nazuna-bg.webp"),
      loadImage(small ? "/images/hero/nazuna-body-sm.webp" : "/images/hero/nazuna-body.webp"),
      loadImage("/images/hero/nazuna-hand.webp"),
    ]);
    if (this.dead) return;
    this.tb = imageTexture(this.bg, b);
    this.tf = imageTexture(this.fg, f);
    this.th = imageTexture(this.fg, h);
    this.ready = true;
    this.resize();
    this.frame(performance.now());
  }

  private resize() {
    // o fundo é desfocado: meia resolução basta
    fitCanvas(this.bgCanvas, 1, 1_200_000, 0.6);
    fitCanvas(this.fgCanvas, 2, 4_000_000);
    if (this.ready && !this.running) this.frame(performance.now());
  }

  pointer(x: number, y: number) {
    this.ptr.tx = x;
    this.ptr.ty = y;
  }

  /** o "V" dá um tranco (a mola faz o resto) */
  flick(strength = 1) {
    // ~2° de pico: o suficiente para ler o gesto sem descobrir o que fica atrás dos dedos
    // negativo = os dedos descem primeiro: o que se revela fica acima deles (franja/pele)
    this.hand.v -= 0.55 * strength;
  }

  /** piscadela com o olho emoldurado pelo "V" */
  wink() {
    const t = this.time();
    this.ev.wink0 = t;
    this.ev.blinkAt = Math.max(this.ev.blinkAt, t + WINK_LEN + 1.2);
    // o "V" acompanha a piscadela um instante depois
    this.ev.flickAt = t + 0.06;
    this.ev.flickS = 0.6;
  }

  /** clique/toque nela: piscadela, tranco no "V" e "susto" da cabeça */
  poke() {
    this.wink();
    this.flick(1);
    this.state.kick = 1;
  }

  private time() {
    return (performance.now() - this.t0) / 1000;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = -1;
    const loop = (now: number) => {
      if (!this.running) return;
      this.frame(now);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private frame(now: number) {
    if (!this.ready) return;
    const t = (now - this.t0) / 1000;
    const dt = this.last < 0 ? 1 / 60 : Math.min(1 / 30, Math.max(0, t - this.last));
    this.last = t;
    const s = this.state;
    const p = this.ptr;
    const k = 1 - Math.pow(0.94, dt * 60);
    p.x += (p.tx - p.x) * k;
    p.y += (p.ty - p.y) * k;
    s.kick *= Math.pow(0.95, dt * 60);

    // agenda: piscada a cada 2,5–6 s (às vezes dupla); de vez em quando um gesto
    const ev = this.ev;
    if (t > ev.blinkAt && t - ev.wink0 > WINK_LEN) {
      ev.blink0 = t;
      ev.blinkAt = t + 2.5 + Math.random() * 3.5;
      if (Math.random() < 0.22) ev.blinkAt = t + BLINK_LEN + 0.12;
    }
    if (s.light > 0.95 && t > ev.gestureAt) {
      ev.gestureAt = t + 8 + Math.random() * 6;
      if (Math.random() < 0.45) this.wink();
      else this.flick(0.7);
    }
    if (ev.flickAt > 0 && t >= ev.flickAt) {
      ev.flickAt = -1;
      this.flick(ev.flickS);
    }
    const bk = blinkCurve(t - ev.blink0);
    const wk = winkCurve(t - ev.wink0);
    // na piscadela o outro olho aperta um pouco (a bochecha sobe junto)
    const blinkL = Math.min(1, Math.max(s.blink, bk, wk * 0.22));
    const blinkR = Math.min(1, Math.max(s.blink, bk, wk));

    // pulso: mola amortecida em volta de um balanço lento + ponteiro
    const h = this.hand;
    const target = 0.009 * Math.sin(t * 1.45 + 1.2) + 0.004 * Math.sin(t * 0.63) + p.x * 0.016;
    const acc = -170 * (h.a - target) - 11 * h.v;
    h.v += acc * dt;
    h.a += h.v * dt;
    h.a = Math.max(-0.12, Math.min(0.12, h.a));

    const drip = Math.pow(Math.max(0, Math.sin(((t / 4.2) % 1) * Math.PI * 0.92)), 1.5);

    const b = this.bg;
    b.viewport(0, 0, this.bgCanvas.width, this.bgCanvas.height);
    this.pb.use();
    bindTex(b, 0, this.tb, this.pb.u.uBg);
    b.uniform1f(this.pb.u.uTime, t);
    b.uniform1f(this.pb.u.uReveal, s.reveal);
    b.uniform1f(this.pb.u.uFocus, s.focus);
    b.uniform1f(this.pb.u.uZoom, s.zoom);
    b.uniform1f(this.pb.u.uDissolve, s.dissolve);
    b.uniform2f(this.pb.u.uPtr, p.x, p.y);
    this.pb.draw();

    const f = this.fg;
    f.viewport(0, 0, this.fgCanvas.width, this.fgCanvas.height);
    f.clearColor(0, 0, 0, 0);
    f.clear(f.COLOR_BUFFER_BIT);
    this.pf.use();
    bindTex(f, 0, this.tf, this.pf.u.uFg);
    bindTex(f, 1, this.th, this.pf.u.uHand);
    f.uniform1f(this.pf.u.uTime, t);
    f.uniform1f(this.pf.u.uBlinkL, blinkL);
    f.uniform1f(this.pf.u.uBlinkR, blinkR);
    f.uniform1f(this.pf.u.uLight, s.light);
    f.uniform1f(this.pf.u.uRim, s.rim);
    f.uniform1f(this.pf.u.uDissolve, s.dissolve);
    f.uniform1f(this.pf.u.uHandA, h.a);
    f.uniform1f(this.pf.u.uKick, s.kick);
    f.uniform1f(this.pf.u.uDrip, drip);
    f.uniform1f(this.pf.u.uZoom, s.zoom);
    f.uniform2f(this.pf.u.uPtr, p.x, p.y);
    this.pf.draw();
  }

  /** desenha um quadro fora do laço (movimento reduzido) */
  renderOnce() {
    this.frame(performance.now());
  }

  /**
   * Libera texturas e programas, mas NÃO perde o contexto: no modo estrito do
   * React o efeito roda duas vezes e o mesmo canvas é reaproveitado — um
   * contexto perdido ali derrubaria a hero para as imagens estáticas.
   */
  destroy() {
    this.dead = true;
    this.ready = false;
    this.stop();
    this.ro.disconnect();
    this.bg.deleteTexture(this.tb);
    this.fg.deleteTexture(this.tf);
    this.fg.deleteTexture(this.th);
    this.bg.deleteProgram(this.pb.prog);
    this.fg.deleteProgram(this.pf.prog);
  }
}
