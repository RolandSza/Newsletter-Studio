// Darstellung: ganze Designs und einzelne Einstellungen (nur auf diesem Computer gespeichert)
export const KEY_DESIGN = "ep_design_v1";

export const DESIGNS = [
  { id: "graphit", name: "Graphit", text: "Dunkel, neutral, flach", hell: false, f: ["#161616", "#212121", "#e7e7e7", "#e5344d"] },
  { id: "dunkel", name: "Dunkel warm", text: "Dunkel mit warmem Grau", hell: false, f: ["#131417", "#1f2025", "#ecebe8", "#e5344d"] },
  { id: "schiefer", name: "Schiefer", text: "Dunkel, kühles Blaugrau", hell: false, f: ["#151a20", "#202731", "#e5ebf1", "#e5344d"] },
  { id: "hell", name: "Hell", text: "Klar und neutral wie ein Büroprogramm", hell: true, f: ["#f3f4f6", "#ffffff", "#1c1f23", "#cf0a2c"] },
  { id: "europack", name: "Europack", text: "Warmes Beige wie die Newsletter", hell: true, f: ["#f2eee8", "#ffffff", "#2b2b2b", "#cf0a2c"] },
  { id: "kontrast", name: "Hoher Kontrast", text: "Schwarz-weiß, maximal lesbar", hell: false, f: ["#000000", "#0f0f0f", "#ffffff", "#ff4d63"] },
];

export const OPTIONEN = [
  { key: "akzent", name: "Akzentfarbe", werte: [["rot", "Europack-Rot", "#e5344d"], ["blau", "Blau", "#3b7fd1"], ["gruen", "Grün", "#2e9a61"], ["grau", "Grau", "#7d838c"]] },
  { key: "knopf", name: "Knöpfe", werte: [["standard", "Standard"], ["flach", "Flach"], ["umrandet", "Umrandet"], ["eckig", "Eckig"], ["rund", "Rund"]] },
  { key: "ecken", name: "Ecken", werte: [["standard", "Leicht rund"], ["eckig", "Eckig"], ["rund", "Stark rund"], ["europack", "Europack-Stil (schräg)"]] },
  { key: "groesse", name: "Schriftgröße", werte: [["klein", "Klein"], ["normal", "Normal"], ["gross", "Groß"]] },
  { key: "dichte", name: "Abstände", werte: [["kompakt", "Kompakt"], ["normal", "Normal"], ["luftig", "Luftig"]] },
  { key: "titel", name: "Überschriften", werte: [["sans", "Schlicht"], ["serif", "Mit Serifen (wie im Newsletter)"]] },
  { key: "animation", name: "Animationen", werte: [["an", "An"], ["aus", "Aus"]] },
];

export const STANDARD = { theme: "graphit", akzent: "rot", knopf: "standard", ecken: "standard", groesse: "normal", dichte: "normal", titel: "sans", animation: "an" };

export function laden() {
  try {
    return { ...STANDARD, ...(JSON.parse(localStorage.getItem(KEY_DESIGN)) || {}) };
  } catch (e) {
    return { ...STANDARD };
  }
}
export function anwenden(d = laden()) {
  const h = document.documentElement;
  for (const [k, v] of Object.entries(d)) h.dataset[k] = v;
  h.dataset.hell = DESIGNS.find((x) => x.id === d.theme)?.hell ? "ja" : "nein";
}
export function speichern(d) {
  localStorage.setItem(KEY_DESIGN, JSON.stringify(d));
  anwenden(d);
}
