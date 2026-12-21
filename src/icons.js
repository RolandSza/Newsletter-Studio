// Schlichte Linien-Symbole (eigene SVGs, Farbe kommt aus dem Text)
const svg = (inner, gross = 16) =>
  `<svg class="ic" width="${gross}" height="${gross}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

export const ICON = {
  pfeil: svg('<path d="M9 6l6 6-6 6"/>', 14),
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>', 14),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>'),
  redo: svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>'),
  uhr: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  kopie: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>'),
  muell: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3"/>'),
  vorlage: svg('<path d="M6 4h12v17l-6-4-6 4z"/>'),
  ki: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  griff: svg('<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>', 14),
  hoch: svg('<path d="M12 19V5M6 11l6-6 6 6"/>', 14),
  runter: svg('<path d="M12 5v14M6 13l6 6 6-6"/>', 14),
  haken: svg('<path d="M5 12l5 5L20 7"/>', 14),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', 14),
  person: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>', 14),
  server: svg('<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>', 14),
  // Bausteine
  b_foto: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>'),
  b_fotos3: svg('<rect x="2" y="7" width="6" height="10" rx="1"/><rect x="9" y="7" width="6" height="10" rx="1"/><rect x="16" y="7" width="6" height="10" rx="1"/>'),
  b_produkt: svg('<rect x="3" y="5" width="8" height="14" rx="1.5"/><path d="M14 8h7M14 12h7M14 16h4"/>'),
  b_einleitung: svg('<path d="M5 5h14M12 5v14M8 19h8"/>'),
  b_text: svg('<path d="M4 6h16M4 10h16M4 14h16M4 18h10"/>'),
  b_vorteile: svg('<path d="M4 7l2 2 3-3M4 15l2 2 3-3M12 8h8M12 16h8"/>'),
  b_termine: svg('<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 14h.01M13 14h.01M17 14h.01"/>'),
  b_hinweis: svg('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>'),
  b_button: svg('<rect x="3" y="8" width="18" height="8" rx="2"/><path d="M8 12h8"/>'),
  b_zitat: svg('<path d="M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6"/>'),
  b_spalten3: svg('<rect x="2" y="5" width="6" height="6" rx="1"/><rect x="9" y="5" width="6" height="6" rx="1"/><rect x="16" y="5" width="6" height="6" rx="1"/><path d="M2 15h6M9 15h6M16 15h6M2 18h4M9 18h4M16 18h4"/>'),
  b_farbflaeche: svg('<rect x="3" y="4" width="18" height="16" rx="2" fill="currentColor" fill-opacity=".18"/><path d="M7 9h10M8 13h8"/><rect x="9" y="15.5" width="6" height="2" rx="1"/>'),
  b_trenner: svg('<path d="M3 12h18"/>'),
  b_infobox: svg('<path d="M5 4h4l2 5-3 2a11 11 0 005 5l2-3 5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2"/>'),
  b_gruss: svg('<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>'),
  b_ps: svg('<path d="M4 20V5h5a4 4 0 010 8H4M20 7a3 3 0 00-3-2c-2 0-3 1-3 2.5S15 10 17 10.5s3 1 3 2.5-1 2.5-3 2.5a3 3 0 01-3-2"/>'),
};
export const bausteinIcon = (typ) => ICON["b_" + typ] || ICON.b_text;
