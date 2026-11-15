// Gestaltung, die Anja auf der Bearbeiten-Seite wählen kann (inhalt/texte.json → design).
// Nur abgestimmte Vorgaben statt freier Farben, damit Schrift auf jeder Fläche lesbar bleibt
// (weiße Schrift auf Akzent, dunkle und weiße Schrift auf der Hauptfarbe wie bei Taupe).
// Wird von build.mjs, der Bearbeiten-Seite (/bearbeiten/design.js) und der Speichern-Funktion benutzt.

export const AKZENTE = {
  altrosa: { name: "Altrosa", rosa: "#bd5084", tief: "#983c69", hauch: "#f8ebf1" },
  pflaume: { name: "Pflaume", rosa: "#8a2f5e", tief: "#6b1f47", hauch: "#f5e9ef" },
  salbei: { name: "Salbei", rosa: "#5f7d5e", tief: "#4a6349", hauch: "#edf2ec" },
  petrol: { name: "Petrol", rosa: "#2f6f73", tief: "#22575a", hauch: "#e7f1f1" },
  blau: { name: "Taubenblau", rosa: "#3f5f8a", tief: "#2f4a6e", hauch: "#eaeff6" },
};

export const HAUPTFARBEN = {
  taupe: { name: "Taupe", band: "#918880" },
  sand: { name: "Sand", band: "#a39582" },
  salbei: { name: "Salbei", band: "#8d9a87" },
  graublau: { name: "Graublau", band: "#8a96a0" },
  mauve: { name: "Mauve", band: "#9a8590" },
};

export const UEBERSCHRIFTEN = { gross: "GROSSBUCHSTABEN", normal: "Normal" };

// Farben für einzelne Texte (inhalt/texte.json → farben: { "pfad": "schluessel" }).
export const TEXTFARBEN = {
  akzent: { name: "Akzentfarbe", farbe: "var(--rosa)", vorschau: null },
  pflaume: { name: "Pflaume", farbe: "#6b1a42" },
  dunkel: { name: "Dunkel", farbe: "#2a2226" },
  grau: { name: "Grau", farbe: "#645b54" },
  gruen: { name: "Dunkelgrün", farbe: "#3f5a3e" },
  blau: { name: "Dunkelblau", farbe: "#2f4a6e" },
  weiss: { name: "Weiß", farbe: "#ffffff" },
};

export function textfarbenCss() {
  // In Knöpfen färbt die Wahl den ganzen Knopf (Hintergrund), die Schrift bleibt lesbar.
  return Object.entries(TEXTFARBEN)
    .map(([k, v]) => `.tf-${k}, .tf-${k} a { color: ${v.farbe}; }\n.knopf:has(> .tf-${k}) { background: ${v.farbe}; border-color: ${v.farbe}; color: ${k === "weiss" ? "#2a2226" : "#ffffff"}; }\n.knopf > .tf-${k} { color: inherit; }`)
    .join("\n") + "\n.knopf:has(> [class*=\"tf-\"]):hover { filter: brightness(0.92); }\n";
}

export const STANDARD = { akzent: "altrosa", hauptfarbe: "taupe", ueberschriften: "gross" };

export function gueltig(design) {
  return !!design && design.akzent in AKZENTE && design.hauptfarbe in HAUPTFARBEN && design.ueberschriften in UEBERSCHRIFTEN;
}

export function designCss(design = STANDARD) {
  const a = AKZENTE[design.akzent] ?? AKZENTE[STANDARD.akzent];
  const h = HAUPTFARBEN[design.hauptfarbe] ?? HAUPTFARBEN[STANDARD.hauptfarbe];
  let css = `/* Erzeugt aus inhalt/texte.json → design */\n:root { --rosa: ${a.rosa}; --rosa-tief: ${a.tief}; --rosa-hauch: ${a.hauch}; --band: ${h.band}; }\n`;
  css += textfarbenCss();
  if (design.ueberschriften === "normal") css += "h1, h2 { text-transform: none; letter-spacing: 0.005em; }\n";
  return css;
}
