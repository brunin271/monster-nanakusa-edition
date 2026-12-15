/**
 * Sabores Monster Energy.
 *
 * Cada sabor tem a foto real da lata (public/images/cans/<id>.webp, recortada
 * de fotos de produto encontradas no Pinterest). As cores em `can` servem só
 * para a interface (brilho, barras, destaques). Valores nutricionais são de
 * referência aproximada: confira sempre o rótulo do produto.
 */

export type LineId = "classic" | "ultra" | "juice" | "rehab" | "java";

export type Pattern = "none" | "sheen" | "splash" | "bands" | "stripes" | "scales";

export interface CanSkin {
  /** cor da lata (topo → base) */
  body: string;
  body2: string;
  /** garra */
  claw: string;
  /** lettering MONSTER */
  word: string;
  /** ENERGY + detalhes */
  accent: string;
  /** textos pequenos */
  ink: string;
  pattern: Pattern;
  /** lata metalizada (brilho mais forte) */
  metal?: boolean;
}

export interface Flavor {
  id: string;
  name: string;
  line: LineId;
  /** texto pequeno da lata (ULTRA, JUICED, ZERO SUGAR…) */
  badge: string;
  tagline: string;
  notes: [string, string, string];
  /** comentário da Nazuna */
  quote: string;
  can: CanSkin;
  /** fundo da cena e brilho */
  bg: string;
  glow: string;
  kcal: number;
  sugar: number;
  caffeine: number;
  /** perfil de sabor 0–100 */
  taste: { doce: number; citrico: number; frutado: number; gelo: number };
  /** lançamento recente */
  drop?: string;
  limited?: boolean;
  /** foto real (chave em PHOTOS) */
  photo?: string;
}

export const LINES: { id: LineId; label: string; short: string }[] = [
  { id: "classic", label: "Monster Energy", short: "Energy" },
  { id: "ultra", label: "Monster Ultra", short: "Ultra" },
  { id: "juice", label: "Juice Monster", short: "Juice" },
  { id: "rehab", label: "Rehab", short: "Rehab" },
  { id: "java", label: "Java Monster", short: "Java" },
];

export const lineLabel = (id: LineId) => LINES.find((l) => l.id === id)?.label ?? id;

const ULTRA = { kcal: 10, sugar: 0, caffeine: 150 };
const CLASSIC = { kcal: 210, sugar: 54, caffeine: 160 };
const JUICE = { kcal: 190, sugar: 46, caffeine: 160 };

export const FLAVORS: Flavor[] = [
  /* ── a saga (rolagem a partir da mão da Nazuna) ───────────── */
  {
    id: "zero-ultra",
    name: "Zero Ultra",
    line: "ultra",
    badge: "ULTRA",
    tagline: "Zero açúcar. Toda a fera.",
    notes: ["Cítrico leve", "Final seco", "Zero açúcar"],
    quote: "O meu de sempre. Leve, gelado e zero açúcar — combina com a lua.",
    can: { body: "#f4f6f8", body2: "#cfd6de", claw: "#8a95a3", word: "#262b33", accent: "#3f9be0", ink: "#4a5563", pattern: "sheen", metal: true },
    bg: "#0b1220",
    glow: "rgba(150, 205, 255, 0.42)",
    ...ULTRA,
    taste: { doce: 35, citrico: 70, frutado: 30, gelo: 90 },
    photo: "can-ultra-white",
  },
  {
    id: "original",
    name: "Original",
    line: "classic",
    badge: "ENERGY",
    tagline: "A garra verde que começou tudo.",
    notes: ["Doce marcante", "Toque cítrico", "Muito gás"],
    quote: "O clássico. Pra quem acorda quando o sol vai dormir.",
    can: { body: "#141414", body2: "#050505", claw: "#6bd41a", word: "#e3e3e3", accent: "#6bd41a", ink: "#9a9a9a", pattern: "none" },
    bg: "#060b03",
    glow: "rgba(107, 212, 26, 0.5)",
    ...CLASSIC,
    taste: { doce: 85, citrico: 45, frutado: 35, gelo: 55 },
    photo: "can-original",
  },
  {
    id: "ultra-paradise",
    name: "Paradise",
    line: "ultra",
    badge: "ULTRA",
    tagline: "Kiwi, limão e pepino. Zero açúcar.",
    notes: ["Kiwi", "Limão", "Pepino"],
    quote: "Kiwi e limão às 3 da manhã? Isso sim é paraíso.",
    can: { body: "#ebf8dc", body2: "#a8e48a", claw: "#2f8f3a", word: "#1f331b", accent: "#2f8f3a", ink: "#3c5a35", pattern: "sheen", metal: true },
    bg: "#06140b",
    glow: "rgba(140, 235, 120, 0.42)",
    ...ULTRA,
    taste: { doce: 30, citrico: 80, frutado: 55, gelo: 95 },
  },
  {
    id: "ultra-violet",
    name: "Violet",
    line: "ultra",
    badge: "ULTRA",
    tagline: "Leve na boca, pesado na noite.",
    notes: ["Uva branca", "Cítricos", "Zero açúcar"],
    quote: "Roxo igual à noite. Não precisa dizer mais nada.",
    can: { body: "#8a5ae6", body2: "#4a1fa0", claw: "#f1e9ff", word: "#ffffff", accent: "#cdb8ff", ink: "#e5dbff", pattern: "sheen", metal: true },
    bg: "#110626",
    glow: "rgba(160, 110, 255, 0.55)",
    ...ULTRA,
    taste: { doce: 40, citrico: 60, frutado: 65, gelo: 80 },
  },
  {
    id: "ultra-rosa",
    name: "Rosá",
    line: "ultra",
    badge: "ULTRA",
    tagline: "Rosé sem álcool, com atitude.",
    notes: ["Frutas vermelhas", "Toque floral", "Borbulhante"],
    quote: "Rosado e borbulhante… quase tão doce quanto eu. Quase.",
    can: { body: "#ffd3e0", body2: "#f39ab8", claw: "#d93a69", word: "#4a1626", accent: "#d93a69", ink: "#7a3550", pattern: "sheen", metal: true },
    bg: "#1b0611",
    glow: "rgba(255, 130, 175, 0.46)",
    ...ULTRA,
    taste: { doce: 45, citrico: 40, frutado: 80, gelo: 75 },
  },
  {
    id: "ultra-watermelon",
    name: "Watermelon",
    line: "ultra",
    badge: "ULTRA",
    tagline: "Gelo, melancia e nada de açúcar.",
    notes: ["Melancia", "Refrescante", "Zero açúcar"],
    quote: "Melancia gelada no meio da madrugada. Pode me agradecer depois.",
    can: { body: "#ff6675", body2: "#d22a45", claw: "#8be39a", word: "#ffffff", accent: "#8be39a", ink: "#ffe1e5", pattern: "sheen", metal: true },
    bg: "#1c0508",
    glow: "rgba(255, 90, 110, 0.5)",
    ...ULTRA,
    taste: { doce: 45, citrico: 30, frutado: 90, gelo: 95 },
  },
  {
    id: "ultra-fiesta",
    name: "Fiesta Mango",
    line: "ultra",
    badge: "ULTRA",
    tagline: "A festa da manga, zero açúcar.",
    notes: ["Manga", "Tropical", "Zero açúcar"],
    quote: "Festa? A noite inteira é uma. Manga pra todo mundo.",
    can: { body: "#ffe680", body2: "#ffae45", claw: "#f0621f", word: "#3b1d05", accent: "#f0621f", ink: "#6b3a0e", pattern: "sheen", metal: true },
    bg: "#1d1203",
    glow: "rgba(255, 190, 70, 0.48)",
    ...ULTRA,
    taste: { doce: 50, citrico: 35, frutado: 90, gelo: 70 },
  },
  {
    id: "ultra-blue",
    name: "Blue",
    line: "ultra",
    badge: "ULTRA",
    tagline: "Leve como o azul das 5 da manhã.",
    notes: ["Cítrico", "Frutas silvestres", "Zero açúcar"],
    quote: "Azul igual ao céu antes do amanhecer — minha hora de ir dormir.",
    can: { body: "#46a8ff", body2: "#1a56cf", claw: "#ecf8ff", word: "#ffffff", accent: "#c3e7ff", ink: "#e3f3ff", pattern: "sheen", metal: true },
    bg: "#040f2a",
    glow: "rgba(60, 150, 255, 0.55)",
    ...ULTRA,
    taste: { doce: 35, citrico: 75, frutado: 55, gelo: 90 },
  },
  {
    id: "mango-loco",
    name: "Mango Loco",
    line: "juice",
    badge: "JUICED",
    tagline: "Juice tropical com alma de festa.",
    notes: ["Manga", "Goiaba", "Maracujá"],
    quote: "Loco é quem dorme cedo. Manga, goiaba e caos.",
    can: { body: "#39cfe3", body2: "#0f7d9e", claw: "#ffd23f", word: "#ffffff", accent: "#ff4f9a", ink: "#e9fbff", pattern: "splash" },
    bg: "#031820",
    glow: "rgba(47, 198, 220, 0.5)",
    ...JUICE,
    taste: { doce: 80, citrico: 35, frutado: 95, gelo: 50 },
    photo: "can-mango-loco",
  },
  {
    id: "pipeline-punch",
    name: "Pipeline Punch",
    line: "juice",
    badge: "JUICED",
    tagline: "Maracujá, laranja e goiaba. Direto do surfe.",
    notes: ["Maracujá", "Laranja", "Goiaba"],
    quote: "Maracujá, laranja e goiaba. Pega essa onda comigo.",
    can: { body: "#ff8fbb", body2: "#e0427d", claw: "#fff0f6", word: "#ffffff", accent: "#ffd23f", ink: "#fff0f6", pattern: "splash" },
    bg: "#1e0612",
    glow: "rgba(255, 110, 170, 0.5)",
    ...JUICE,
    taste: { doce: 80, citrico: 55, frutado: 95, gelo: 55 },
    photo: "can-pink",
  },
  {
    id: "pacific-punch",
    name: "Pacific Punch",
    line: "juice",
    badge: "JUICED",
    tagline: "Ponche intenso, sem freio.",
    notes: ["Ponche de frutas", "Cereja", "Cítricos"],
    quote: "Ponche de frutas pra quem não tem hora pra voltar.",
    can: { body: "#ff8030", body2: "#d92f1c", claw: "#ffe066", word: "#ffffff", accent: "#ffe066", ink: "#fff3d6", pattern: "splash" },
    bg: "#1f0904",
    glow: "rgba(255, 110, 50, 0.5)",
    ...JUICE,
    taste: { doce: 85, citrico: 50, frutado: 90, gelo: 45 },
    photo: "can-pacific-punch",
  },
  {
    id: "rehab-peach",
    name: "Peach Tea",
    line: "rehab",
    badge: "REHAB",
    tagline: "Chá preto + pêssego. Sem gás.",
    notes: ["Chá preto", "Pêssego", "Sem gás"],
    quote: "Chá com pêssego, sem gás. Até vampira precisa se hidratar.",
    can: { body: "#fbd29a", body2: "#f0994a", claw: "#1a1a1a", word: "#1a1a1a", accent: "#1a1a1a", ink: "#3a2410", pattern: "bands" },
    bg: "#1b1004",
    glow: "rgba(255, 170, 90, 0.46)",
    kcal: 30,
    sugar: 7,
    caffeine: 160,
    taste: { doce: 40, citrico: 30, frutado: 60, gelo: 85 },
  },

  /* ── demais sabores (catálogo) ───────────────────────────── */
  {
    id: "ultra-gold",
    name: "Gold",
    line: "ultra",
    badge: "ULTRA",
    tagline: "Abacaxi dourado, zero açúcar.",
    notes: ["Abacaxi", "Tropical", "Zero açúcar"],
    quote: "Dourado igual luz de poste às duas da manhã.",
    can: { body: "#f9d35c", body2: "#d49517", claw: "#fff7d9", word: "#3a2a05", accent: "#fff7d9", ink: "#4d3a0c", pattern: "sheen", metal: true },
    bg: "#1a1203",
    glow: "rgba(245, 197, 66, 0.48)",
    ...ULTRA,
    taste: { doce: 45, citrico: 55, frutado: 85, gelo: 75 },
  },
  {
    id: "ultra-strawberry-dreams",
    name: "Strawberry Dreams",
    line: "ultra",
    badge: "ULTRA",
    tagline: "Morango e sonho, zero açúcar.",
    notes: ["Morango", "Cremoso", "Zero açúcar"],
    quote: "Sonhar? Só acordada.",
    can: { body: "#efe2ff", body2: "#f5b3d4", claw: "#ff5c9a", word: "#3a1a45", accent: "#ff5c9a", ink: "#5a2c66", pattern: "sheen", metal: true },
    bg: "#160a1c",
    glow: "rgba(255, 150, 210, 0.46)",
    ...ULTRA,
    taste: { doce: 55, citrico: 25, frutado: 85, gelo: 70 },
    photo: "can-strawberry-dreams",
  },
  {
    id: "ultra-peachy-keen",
    name: "Peachy Keen",
    line: "ultra",
    badge: "ULTRA",
    tagline: "Pêssego suculento, zero açúcar.",
    notes: ["Pêssego", "Suave", "Zero açúcar"],
    quote: "Pêssego é a fruta mais noturna que existe. Confia.",
    can: { body: "#ffdcc2", body2: "#ff9e7a", claw: "#f0602f", word: "#4a1e0c", accent: "#f0602f", ink: "#6e3218", pattern: "sheen", metal: true },
    bg: "#1d0d06",
    glow: "rgba(255, 158, 122, 0.46)",
    ...ULTRA,
    taste: { doce: 50, citrico: 30, frutado: 85, gelo: 75 },
  },
  {
    id: "khaotic",
    name: "Khaos",
    line: "juice",
    badge: "JUICED",
    tagline: "Laranja tropical em modo caos.",
    notes: ["Laranja", "Tangerina", "Tropical"],
    quote: "Caos organizado. Tipo meu quarto.",
    can: { body: "#ffa53a", body2: "#f26b00", claw: "#1b1b1b", word: "#1b1b1b", accent: "#ffffff", ink: "#3a1800", pattern: "splash" },
    bg: "#1d0c02",
    glow: "rgba(255, 140, 30, 0.5)",
    ...JUICE,
    taste: { doce: 80, citrico: 80, frutado: 80, gelo: 45 },
  },
  {
    id: "java-mean-bean",
    name: "Mean Bean",
    line: "java",
    badge: "JAVA",
    tagline: "Café + creme + energia.",
    notes: ["Café", "Creme", "Baunilha"],
    quote: "Café às 4 da manhã é café da manhã, né?",
    can: { body: "#5a3a22", body2: "#2c1a0e", claw: "#e9d2b0", word: "#f5e6cc", accent: "#e9d2b0", ink: "#d9c2a0", pattern: "bands" },
    bg: "#140b05",
    glow: "rgba(210, 160, 110, 0.42)",
    kcal: 200,
    sugar: 32,
    caffeine: 188,
    taste: { doce: 70, citrico: 5, frutado: 10, gelo: 40 },
  },

  /* ── novidades ────────────────────────────────────────────── */
  {
    id: "orange-dreamsicle",
    name: "Orange Dreamsicle",
    line: "classic",
    badge: "ENERGY",
    tagline: "Picolé de laranja com baunilha.",
    notes: ["Laranja", "Baunilha", "Cremoso"],
    quote: "Gosto de picolé de infância… numa madrugada adulta.",
    can: { body: "#ffb15c", body2: "#ff7a1a", claw: "#fff6ea", word: "#5a2400", accent: "#fff6ea", ink: "#6b2b00", pattern: "sheen" },
    bg: "#1f0d03",
    glow: "rgba(255, 159, 67, 0.5)",
    ...CLASSIC,
    taste: { doce: 85, citrico: 60, frutado: 70, gelo: 55 },
    drop: "Out 2025",
  },
  {
    id: "bad-apple",
    name: "Bad Apple",
    line: "juice",
    badge: "JUICED",
    tagline: "Maçã vermelha, comportamento duvidoso.",
    notes: ["Maçã vermelha", "Suculento", "Juice"],
    quote: "Maçã envenenada? Eu prefiro com cafeína.",
    can: { body: "#e3283f", body2: "#8f0f22", claw: "#86e05f", word: "#ffffff", accent: "#86e05f", ink: "#ffe1e5", pattern: "splash" },
    bg: "#1d0407",
    glow: "rgba(230, 40, 63, 0.5)",
    ...JUICE,
    taste: { doce: 80, citrico: 45, frutado: 90, gelo: 50 },
    drop: "Out 2025",
  },
  {
    id: "ultra-wild-passion",
    name: "Wild Passion",
    line: "ultra",
    badge: "ULTRA",
    tagline: "Maracujá selvagem, zero açúcar.",
    notes: ["Maracujá", "Azedinho", "Zero açúcar"],
    quote: "Paixão selvagem é o meu estado natural.",
    can: { body: "#8a3ee0", body2: "#4c1593", claw: "#ffd60a", word: "#ffffff", accent: "#ffd60a", ink: "#f3e8ff", pattern: "sheen", metal: true },
    bg: "#14062a",
    glow: "rgba(255, 214, 10, 0.4)",
    ...ULTRA,
    taste: { doce: 40, citrico: 75, frutado: 90, gelo: 75 },
    drop: "Nov 2025",
  },
  {
    id: "rehab-strawberry-lemonade",
    name: "Strawberry Lemonade",
    line: "rehab",
    badge: "REHAB",
    tagline: "Limonada de morango com chá, sem gás.",
    notes: ["Morango", "Limonada", "Sem gás"],
    quote: "Limonada de morango sob a lua. Combinação perfeita.",
    can: { body: "#e3202c", body2: "#8f0d16", claw: "#ff3b47", word: "#ffffff", accent: "#ff3b47", ink: "#2a0406", pattern: "none" },
    bg: "#1c0405",
    glow: "rgba(255, 59, 71, 0.48)",
    kcal: 50,
    sugar: 12,
    caffeine: 160,
    taste: { doce: 80, citrico: 85, frutado: 85, gelo: 60 },
    drop: "Mai 2026",
    limited: true,
  },
];

/** os 12 da rolagem principal, na ordem em que saem da mão dela */
export const SAGA_IDS = [
  "zero-ultra",
  "original",
  "ultra-paradise",
  "ultra-violet",
  "ultra-rosa",
  "ultra-watermelon",
  "ultra-fiesta",
  "ultra-strawberry-dreams",
  "mango-loco",
  "pipeline-punch",
  "pacific-punch",
  "rehab-peach",
];

/** foto real da lata, recortada (fundo transparente) */
export const canSrc = (id: string, size: "lg" | "sm" = "lg") => (size === "sm" ? `/images/cans/sm/${id}.webp` : `/images/cans/${id}.webp`);

export const flavorById = (id: string) => FLAVORS.find((f) => f.id === id);
export const SAGA = SAGA_IDS.map((id) => flavorById(id)!);
export const DROPS = FLAVORS.filter((f) => f.drop);
