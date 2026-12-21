// Startvorlagen und Standard-Bausteine

// gruppe: in welcher Rubrik der Baustein in der Auswahl erscheint
// symbol: kleines Zeichen in der Liste; was: Erklärung in einfacher Sprache
export const GRUPPEN = ["Bilder", "Text", "Verkaufen", "Abschluss"];
export const BAUSTEINE = {
  foto: { name: "Großes Foto", symbol: "▭", gruppe: "Bilder", hilfe: "Ein Bild über die ganze Breite", was: "Ein Stimmungs- oder Produktbild über die ganze Breite. Am besten ganz oben, als Blickfang." },
  fotos3: { name: "3 Produktfotos", symbol: "▯▯▯", gruppe: "Bilder", hilfe: "Drei Fotos nebeneinander", was: "Drei Produkte nebeneinander, jedes mit Beschriftung und Link in den Shop. Shop-Link einfügen genügt." },
  spalten3: { name: "3 Spalten", symbol: "", gruppe: "Bilder", hilfe: "Bild, kurzer Text und Link je Spalte", was: "Drei Themen nebeneinander, jedes mit Bild, fettem Titel, kurzem Text und Link – z. B. Themenwelten oder Kategorien. Am Handy untereinander." },
  produkt: { name: "Produkt mit Text", symbol: "▣≡", gruppe: "Verkaufen", hilfe: "Foto links, Text und Link rechts", was: "Ein Produkt genauer vorstellen: Foto links, Name, kurzer Text und Link rechts. Am Handy untereinander." },
  einleitung: { name: "Überschrift + Brief", symbol: "H", gruppe: "Text", hilfe: "Dachzeile, Überschrift, Anrede, Text", was: "Das Herzstück: kleine rote Dachzeile, große Überschrift, „Liebe Kundinnen und Kunden,“ und der Brieftext." },
  text: { name: "Textabsatz", symbol: "≡", gruppe: "Text", hilfe: "Weiterer Text, optional mit Zwischentitel", was: "Weiterer Text, zum Beispiel für ein zweites Thema. Optional mit fettem Zwischentitel." },
  vorteile: { name: "Vorteile-Liste", symbol: "✓", gruppe: "Verkaufen", hilfe: "2–4 Punkte mit rotem Häkchen", was: "Kurze Punkte mit rotem Häkchen, z. B. „Ab 50 Stück bedruckbar“. Gut lesbar beim Überfliegen." },
  termine: { name: "Termin-Tabelle", symbol: "▤", gruppe: "Text", hilfe: "Datum links, Beschreibung rechts", was: "Termine oder Mengen übersichtlich: links fett das Datum, rechts die Beschreibung. Erste Zeile auf Wunsch rot." },
  farbflaeche: { name: "Farbfläche", symbol: "", gruppe: "Verkaufen", hilfe: "Farbiger Kasten mit Überschrift und Button", was: "Ein farbiger Kasten (Beige oder Europack-Rot) mit großer Überschrift, Text und Button – für das eine Highlight des Newsletters. Sparsam einsetzen: höchstens einer pro Newsletter." },
  hinweis: { name: "Wichtiger Hinweis", symbol: "!", gruppe: "Verkaufen", hilfe: "Kasten mit rotem Rand – Frist, Aktion", was: "Ein Kasten mit rotem Rand für das Wichtigste: eine Frist, eine Aktion, ein Abverkauf." },
  button: { name: "Roter Button", symbol: "▬", gruppe: "Verkaufen", hilfe: "Optionaler Text + Button mit Link", was: "Der Knopf, auf den Kunden klicken sollen. Pro Newsletter am besten nur einer." },
  zitat: { name: "Kundenstimme", symbol: "❝", gruppe: "Text", hilfe: "Echte Bewertung mit Name", was: "Eine echte Kundenbewertung (z. B. von der Bewertungsseite im Shop). Nur echte Stimmen verwenden." },
  trenner: { name: "Trennlinie", symbol: "—", gruppe: "Text", hilfe: "Feine Linie zwischen zwei Themen", was: "Eine feine Linie, um zwei Themen voneinander zu trennen." },
  infobox: { name: "Infobox Kontakt", symbol: "☎", gruppe: "Abschluss", hilfe: "Beiger Kasten mit Telefon und E-Mail", was: "Beiger Kasten mit einer Frage und Telefon und E-Mail von Europack." },
  gruss: { name: "Gruß", symbol: "✎", gruppe: "Abschluss", hilfe: "„Herzliche Grüße aus Edt …“", was: "„Herzliche Grüße aus Edt bei Lambach – Ihr Europack-Team“. Optional mit Dankessatz davor." },
  ps: { name: "PS-Zeile", symbol: "PS", gruppe: "Abschluss", hilfe: "Kleiner Nachsatz mit Link", was: "Kleiner Nachsatz ganz unten, z. B. ein Hinweis auf die Kataloge oder Muster." },
};

export function neuerBaustein(typ) {
  const id = "b" + Math.random().toString(36).slice(2, 9);
  const base = { id, typ, aktiv: true };
  switch (typ) {
    case "fotos3":
      return { ...base, rahmen: false, items: [0, 1, 2].map(() => ({ url: "", alt: "", titel: "", link: "" })) };
    case "foto":
      return { ...base, url: "", alt: "", link: "", unterschrift: "" };
    case "spalten3":
      return { ...base, items: [0, 1, 2].map(() => ({ url: "", alt: "", titel: "", text: "", link: "", linktext: "Mehr erfahren" })) };
    case "farbflaeche":
      return { ...base, farbe: "beige", titel: "", text: "", buttonText: "Jetzt entdecken", link: "https://www.europack-world.com/" };
    case "einleitung":
      return { ...base, dachzeile: "", ueberschrift: "", emoji: "", anrede: true, text: "" };
    case "text":
      return { ...base, zwischentitel: "", text: "" };
    case "termine":
      return { ...base, ersteRot: true, zeilen: [{ datum: "", text: "" }, { datum: "", text: "" }] };
    case "button":
      return { ...base, hinweis: "", text: "Zum Onlineshop", link: "https://www.europack-world.com/" };
    case "infobox":
      return { ...base, titel: "Fragen?", text: "Wir beraten Sie gerne persönlich:", kontakt: true };
    case "gruss":
      return { ...base, dank: "" };
    case "produkt":
      return { ...base, url: "", alt: "", titel: "", text: "", link: "", linktext: "Zum Produkt", rahmen: true, seite: "links" };
    case "vorteile":
      return { ...base, titel: "", punkte: ["Ab 50 Stück mit Ihrem Logo bedruckbar", "Neutrale Ware ab Lager in 1–3 Werktagen", "Persönliche Beratung aus Oberösterreich"] };
    case "hinweis":
      return { ...base, titel: "", text: "" };
    case "zitat":
      return { ...base, text: "", name: "" };
    case "trenner":
      return { ...base };
    case "ps":
      return {
        ...base,
        text: "Sie planen schon weiter? In unseren Katalogen finden Sie unser gesamtes Sortiment zum Durchblättern.",
        linkwort: "Katalogen",
        link: "https://www.europack-world.com/Medien/Kataloge/",
      };
  }
  return base;
}

const mit = (typ, werte) => ({ ...neuerBaustein(typ), ...werte });

const BAECKEREI = "https://www.europack-world.com/Lebensmittelverpackungen/Baeckerei-Verpackungen/";
const DRUCK = "https://www.europack-world.com/Kleinmengendruck/";

export const VORLAGEN = [
  {
    id: "leer",
    name: "Standard (leer)",
    beschreibung: "Grundgerüst mit Überschrift, Text, Button und Gruß",
    erstelle: () => ({
      titel: "Neuer Newsletter",
      bausteine: [
        mit("einleitung", { dachzeile: "Dachzeile", ueberschrift: "Überschrift" }),
        mit("button", {}),
        mit("infobox", {}),
        mit("gruss", {}),
        mit("ps", {}),
      ],
    }),
  },
  {
    id: "termine",
    name: "Termine / Feiertage",
    beschreibung: "Wie der freigegebene Weihnachts-Newsletter",
    erstelle: () => ({
      titel: "Frohe Weihnachten",
      thema: "Betriebsurlaub",
      betreff: "Frohe Weihnachten & unsere Urlaubszeiten 🎄",
      preheader: "Was bis 22.12. bestellt wird, versenden wir noch heuer. Danach Betriebsurlaub bis 06.01.2027 – der Onlineshop bleibt geöffnet.",
      bausteine: [
        mit("foto", {
          url: "https://www.europack-world.com/media/b7/c4/12/1711015478/weihnachten_natur-gruen_950x660.jpg",
          alt: "Weihnachtsverpackungen von Europack",
          link: "https://www.europack-world.com/Themenwelten/Weihnachtsverpackungen/",
        }),
        mit("einleitung", {
          dachzeile: "Betriebsurlaub 2026/27",
          ueberschrift: "Frohe Weihnachten & erholsame Feiertage",
          emoji: "🎄",
          text: "das Jahr geht zu Ende, und auch bei uns wird es ruhiger. Damit Ihre Verpackungen noch rechtzeitig vor den Feiertagen bei Ihnen sind, hier unsere Termine auf einen Blick:",
        }),
        mit("termine", {
          zeilen: [
            { datum: "Di, 22.12.2026 bis 12 Uhr", text: "letzter Versandtag in diesem Jahr" },
            { datum: "23.12. bis 06.01.", text: "Betriebsurlaub" },
            { datum: "Do, 07.01.2027", text: "wir sind wieder für Sie da" },
          ],
        }),
        mit("button", {
          hinweis: "Unser Onlineshop ist auch über die Feiertage für Sie geöffnet. Bestellungen, die ab dem 23.12. eingehen, bearbeiten und versenden wir ab dem 07.01.2027.",
        }),
        mit("infobox", { titel: "Noch Fragen vor den Feiertagen?", text: "Bis zum 22.12. sind wir gerne persönlich für Sie da:" }),
        mit("gruss", {
          dank: "Vielen Dank für Ihr Vertrauen und die gute Zusammenarbeit in diesem Jahr. Wir wünschen Ihnen und Ihrem Team frohe Weihnachten, erholsame Feiertage und einen guten Start ins Jahr 2027.",
        }),
        mit("ps", { text: "Sie planen schon für das neue Jahr? In unseren Katalogen finden Sie unser gesamtes Sortiment zum Durchblättern." }),
      ],
    }),
  },
  {
    id: "produkte",
    name: "Produkte / Aktion",
    beschreibung: "3 Produktfotos, Text, Button – z. B. Jahresstart Druck",
    erstelle: () => ({
      titel: "Jahresstart 2027",
      thema: "Jahresstart_Druck",
      versand: "2027-01-13",
      betreff: "Jahresstart: Jetzt Ihre Druckprojekte planen",
      preheader: "Tragetaschen, Schachteln und Beutel mit Ihrem Logo – schon ab 50 Stück. Jetzt für Frühjahr und Ostern planen.",
      bausteine: [
        mit("fotos3", {
          items: [
            { url: "https://www.europack-world.com/thumbnail/28/ac/72/1712059502/img_papiertragetaschen_400x400.jpg?ts=1712059538", alt: "Bedruckte Papiertragetaschen", titel: "Tragetaschen", link: DRUCK },
            { url: "https://www.europack-world.com/thumbnail/84/e0/04/1715158054/img_schachteln_kleinmenge_1500x1500_400x400.jpg?ts=1715158091", alt: "Bedruckte Schachteln", titel: "Schachteln", link: DRUCK },
            { url: "https://www.europack-world.com/thumbnail/e0/0d/1d/1715157566/img_beutel_praegung_1500x1500_400x400.jpg?ts=1715157606", alt: "Beutel mit Prägung", titel: "Beutel mit Prägung", link: DRUCK },
          ],
        }),
        mit("einleitung", {
          dachzeile: "Jahresstart 2027",
          ueberschrift: "Ihr Logo auf Ihrer Verpackung",
          text: "wir sind zurück aus dem Betriebsurlaub und wünschen Ihnen ein gutes neues Jahr!\n\nDer Jänner ist ideal, um kurz durchs Lager zu gehen und Frühjahr und Ostern zu planen. Gerade bei bedruckten Verpackungen lohnt sich das: Wer jetzt bestellt, hat seine Ware rechtzeitig im Haus.",
        }),
        mit("termine", {
          ersteRot: false,
          zeilen: [
            { datum: "Ab 50 Stück", text: "Kleinmengendruck (Digital- oder Prägedruck), ca. 1–3 Wochen" },
            { datum: "Ab 500 Stück", text: "individuelle Produktion (Offsetdruck), ca. 3–6 Wochen" },
          ],
        }),
        mit("button", { text: "Druckprodukte ansehen", link: DRUCK }),
        mit("infobox", { titel: "Sie haben schon ein Projekt im Kopf?", text: "Wir beraten Sie gerne persönlich:" }),
        mit("gruss", {}),
        mit("ps", { text: "Sie möchten Material und Farbe zuerst in der Hand halten? Muster schicken wir Ihnen gerne zu.", linkwort: "Muster", link: "mailto:office@europack.at?subject=Musteranfrage" }),
      ],
    }),
  },
  {
    id: "branche",
    name: "Branche / Saison",
    beschreibung: "Für eine Zielgruppe mit Fristen – z. B. Ostern Bäckereien",
    erstelle: () => ({
      titel: "Ostern 2027",
      thema: "Ostern_Baecker",
      versand: "2027-01-20",
      zielgruppe: "Bäckereien & Konditoreien",
      betreff: "Ostern 2027: Verpackung für Ihr Ostergebäck",
      preheader: "Kuchenboxen, Tortenschachteln und Tragetaschen für Ostern. Mit Ihrem Logo bis 01.02. bzw. 22.02. anfragen.",
      bausteine: [
        mit("fotos3", {
          rahmen: true,
          items: [
            { url: "https://www.europack-world.com/media/d6/73/d4/1719325424/C-CB10-F.jpg?ts=1719325425", alt: "Kuchenbox mit Frontklappe", titel: "Kuchenboxen", link: BAECKEREI },
            { url: "https://www.europack-world.com/media/84/37/4c/1755764174/C-TOR18-CH.jpg?ts=1755764174", alt: "Ornament Tortenschachtel", titel: "Tortenschachteln", link: BAECKEREI },
            { url: "https://www.europack-world.com/media/16/92/97/1719322730/TO-TA-27-WE.jpg?ts=1719322730", alt: "Papiertragetasche Torino Take Away", titel: "Tragetaschen", link: BAECKEREI },
          ],
        }),
        mit("einleitung", {
          dachzeile: "Ostern 2027",
          ueberschrift: "Verpackung für Ihre Osterspezialitäten",
          text: "Ostern fällt heuer auf den 28. März. Damit Osterpinzen, Lämmchen und Torten schön verpackt über die Theke gehen, hier die wichtigsten Termine:",
        }),
        mit("termine", {
          zeilen: [
            { datum: "Mo, 01.02.2027", text: "letzter Anfragetermin für bedruckte Verpackung ab 500 Stück" },
            { datum: "Mo, 22.02.2027", text: "letzter Anfragetermin für Kleinmengendruck ab 50 Stück" },
            { datum: "So, 28.03.2027", text: "Ostersonntag" },
          ],
        }),
        mit("button", {
          hinweis: "Neutrale Ware ohne Druck liefern wir ab Lager, je nach Standort in 1–3 Werktagen. In unserem Sortiment finden Sie Konditortaschen, Tortenschachteln, Kuchenboxen und Tortenspitzen, auf Wunsch mit Ihrem Logo.",
          text: "Bäckerei-Sortiment ansehen",
          link: BAECKEREI,
        }),
        mit("infobox", { titel: "Fragen zu Mengen oder Druck?", text: "Wir beraten Sie gerne persönlich:" }),
        mit("gruss", {}),
        mit("ps", {}),
      ],
    }),
  },
];
