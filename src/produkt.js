// Produkte per Shop-Link übernehmen und Bildbibliothek

const holen = (url, opt) => (window.__TAURI__?.http?.fetch ? window.__TAURI__.http.fetch(url, opt) : fetch(url, opt));
export const inApp = () => !!window.__TAURI__?.http?.fetch;

function absolut(u, basis) {
  try {
    return new URL(u, basis).href;
  } catch (e) {
    return "";
  }
}

// Liest eine Shopware-Seite (Produkt oder Kategorie) und liefert Name, Bild und Link.
export async function vonShopLink(link, gross = false) {
  link = String(link || "").trim();
  if (!/^https:\/\/(www\.)?europack-world\.com\//i.test(link)) throw new Error("Bitte einen Link von europack-world.com einfügen.");
  let r;
  try {
    r = await holen(link, { headers: { Accept: "text/html" } });
  } catch (e) {
    throw new Error(inApp() ? "Die Seite konnte nicht geladen werden. Besteht eine Internetverbindung?" : "Im Browser-Vorschau-Modus nicht möglich – bitte in der App verwenden.");
  }
  if (!r.ok) throw new Error(`Die Seite gibt es nicht (Fehler ${r.status}).`);
  const html = await r.text();
  const doc = new DOMParser().parseFromString(html, "text/html");
  const meta = (p) => doc.querySelector(`meta[property="${p}"], meta[name="${p}"]`)?.getAttribute("content") || "";

  let titel = doc.querySelector("h1.product-detail-name, .product-detail-name, h1")?.textContent?.trim() || meta("og:title");
  titel = titel.replace(/\s*[|–-]\s*Europack.*$/i, "").replace(/\s+/g, " ").trim();
  const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute("href") || link;

  // Bild: zuerst Produktgalerie (mit passender Größe aus srcset), sonst og:image
  let bild = "";
  let groesse = 0;
  const galerie = doc.querySelector(".gallery-slider-image, .product-detail-media img, .cms-image-container img");
  const kandidaten = [];
  if (galerie) {
    const srcset = galerie.getAttribute("srcset") || galerie.getAttribute("data-srcset") || "";
    srcset.split(",").forEach((s) => {
      const [u, w] = s.trim().split(/\s+/);
      if (u) kandidaten.push({ u: absolut(u, link), w: parseInt(w) || 0 });
    });
    const src = galerie.getAttribute("src") || galerie.getAttribute("data-src");
    if (src) kandidaten.push({ u: absolut(src, link), w: 0 });
  }
  // 400–800 px sind ideal für die Fotoreihe (176 px angezeigt), große Bilder sind unnötig schwer
  const passend = kandidaten.filter((k) => k.w >= (gross ? 1100 : 400)).sort((a, b) => a.w - b.w)[0];
  if (passend) {
    bild = passend.u;
    groesse = passend.w;
  } else if (kandidaten[0]) bild = kandidaten[0].u;
  if (!bild && !/logo/i.test(meta("og:image"))) bild = absolut(meta("og:image"), link);
  if (!bild) throw new Error("Auf dieser Seite wurde kein Bild gefunden.");
  if (/\.svg(\?|$)/i.test(bild)) throw new Error("Das Bild ist ein SVG – in E-Mails geht nur PNG oder JPG.");
  return { titel, bild, link: canonical, groesse };
}

// ---------- Bildbibliothek ----------
const KEY = "ep_bilder_v1";
const DRUCK = "https://www.europack-world.com/Kleinmengendruck/";
const BAECKEREI = "https://www.europack-world.com/Lebensmittelverpackungen/Baeckerei-Verpackungen/";

export const STANDARD_BILDER = [
  { url: "https://www.europack-world.com/thumbnail/28/ac/72/1712059502/img_papiertragetaschen_400x400.jpg?ts=1712059538", titel: "Bedruckte Papiertragetaschen", link: DRUCK, gruppe: "Druck" },
  { url: "https://www.europack-world.com/thumbnail/84/e0/04/1715158054/img_schachteln_kleinmenge_1500x1500_400x400.jpg?ts=1715158091", titel: "Bedruckte Schachteln", link: DRUCK, gruppe: "Druck" },
  { url: "https://www.europack-world.com/thumbnail/e0/0d/1d/1715157566/img_beutel_praegung_1500x1500_400x400.jpg?ts=1715157606", titel: "Beutel mit Prägung", link: DRUCK, gruppe: "Druck" },
  { url: "https://www.europack-world.com/media/d6/73/d4/1719325424/C-CB10-F.jpg?ts=1719325425", titel: "Kuchenbox mit Frontklappe", link: BAECKEREI, gruppe: "Bäckerei", rahmen: true },
  { url: "https://www.europack-world.com/media/84/37/4c/1755764174/C-TOR18-CH.jpg?ts=1755764174", titel: "Ornament Tortenschachtel", link: BAECKEREI, gruppe: "Bäckerei", rahmen: true },
  { url: "https://www.europack-world.com/media/16/92/97/1719322730/TO-TA-27-WE.jpg?ts=1719322730", titel: "Tragetasche Torino Take Away", link: BAECKEREI, gruppe: "Bäckerei", rahmen: true },
  { url: "https://www.europack-world.com/media/b7/c4/12/1711015478/weihnachten_natur-gruen_950x660.jpg", titel: "Weihnachtsverpackungen", link: "https://www.europack-world.com/Themenwelten/Weihnachtsverpackungen/", gruppe: "Großes Foto", gross: true },
  { url: "https://www.europack-world.com/media/fc/6f/f7/1712047079/tragetaschen_druck_2000x510.jpg", titel: "Banner bedruckte Tragetaschen", link: DRUCK, gruppe: "Großes Foto", gross: true },
];

export function eigeneBilder() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch (e) {
    return [];
  }
}
export function bildMerken(b) {
  const liste = eigeneBilder().filter((x) => x.url !== b.url);
  liste.unshift({ url: b.url, titel: b.titel || "", link: b.link || "", gruppe: "Eigene", rahmen: !!b.rahmen });
  localStorage.setItem(KEY, JSON.stringify(liste.slice(0, 200)));
}
export function bildVergessen(url) {
  localStorage.setItem(KEY, JSON.stringify(eigeneBilder().filter((x) => x.url !== url)));
}
export const alleBilder = () => [...eigeneBilder(), ...STANDARD_BILDER];
