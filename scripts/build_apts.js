/* Builds one page per apartment, in every language, from the finished main pages:
     /sofia-164/  /sofia-264/  /el/sofia-164/  /el/sofia-264/  ... /it/sofia-264/
   Each page is about one apartment: its Airbnb name in the title, the phone number and the
   10% direct-booking price in the Google description, the apartment's photos and details,
   reviews, location, questions and the booking form with this apartment already chosen.
   Run after build_langs.js:  node scripts/build_langs.js && node scripts/build_apts.js
   (the "Build language pages" GitHub Action runs both on every change) */
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const SITE = "https://sofia-apartments-heraklion.gr/";
// Each language page keeps only its own text: the Greek page drops the hidden English copies (class="en"),
// the other languages drop the hidden Greek copies (class="el"). Otherwise search engines see the same text
// on every language page and treat them as duplicates.
function stripLang(h, cls) {
  const re = new RegExp(`<(span|div)\\b[^>]*\\bclass="${cls}"[^>]*>`, "g");
  let out = "", i = 0, m;
  while ((m = re.exec(h))) {
    const tag = m[1], start = m.index;
    let depth = 1, j = re.lastIndex;
    const tr = new RegExp(`<(/?)${tag}\\b[^>]*>`, "g"); tr.lastIndex = j;
    let t;
    while (depth && (t = tr.exec(h))) { depth += t[1] ? -1 : 1; j = tr.lastIndex; }
    out += h.slice(i, start); i = j; re.lastIndex = j;
  }
  return out + h.slice(i);
}

const LANGS = ["en", "el", "de", "fr", "it", "es"];
const PHONE = "+30 697 277 7487";
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/* what changes from page to page */
const APT = {
  164: {
    other: 264, img: "images/sofia-164/living_kitchen", rating: "4.98",
    airbnb: "https://airbnb.gr/h/sofia164",
    name: {   // the listing's name as it is on Airbnb in each language
      en: "Lux & Cozy City Apt by Old Town", el: "Άνετο & κομψό, κοντά στο κέντρο",
      de: "Gemütliche Stadtwohnung am Georgiadis-Park", fr: "Appartement cosy près du parc Georgiadis", it: "Accogliente appartamento vicino al parco Georgiadis", es: "Apartamento acogedor junto al parque Georgiadis" },
    facts: {
      en: "45 m², 1 bedroom, up to 4 guests, next to Georgiadis Park",
      el: "45 τ.μ., 1 υπνοδωμάτιο, έως 4 άτομα, δίπλα στο Πάρκο Γεωργιάδη",
      de: "45 m², 1 Schlafzimmer, bis zu 4 Gäste, am Georgiadis-Park",
      fr: "45 m², 1 chambre, jusqu’à 4 personnes, à côté du parc Georgiadis",
      it: "45 m², 1 camera, fino a 4 ospiti, accanto al parco Georgiadis", es: "45 m², 1 dormitorio, hasta 4 huéspedes, junto al parque Georgiadis" },
    alt: { en: "Living room and kitchen at Sofia 164", el: "Σαλόνι και κουζίνα στο Sofia 164", de: "Wohnzimmer und Küche im Sofia 164", fr: "Séjour et cuisine du Sofia 164", it: "Soggiorno e cucina del Sofia 164", es: "Salón y cocina de Sofia 164" }
  },
  264: {
    other: 164, img: "images/sofia-264/open_plan", rating: "4.95",
    airbnb: "https://airbnb.gr/h/sofia264",
    name: {
      en: "Modern 2BR Park View Apt by Old Town", el: "2άρι με θέα πάρκο, κοντά στο κέντρο",
      de: "Moderne 2-Zimmer-Wohnung mit Parkblick nahe der Altstadt", fr: "Appartement moderne 2 chambres vue parc près de la vieille ville", it: "Moderno bilocale con vista parco vicino al centro storico", es: "Moderno 2 dormitorios con vista al parque cerca del casco antiguo" },
    facts: {
      en: "65 m², 2 bedrooms, up to 6 guests, balcony with a park view",
      el: "65 τ.μ., 2 υπνοδωμάτια, έως 6 άτομα, μπαλκόνι με θέα στο πάρκο",
      de: "65 m², 2 Schlafzimmer, bis zu 6 Gäste, Balkon mit Parkblick",
      fr: "65 m², 2 chambres, jusqu’à 6 personnes, balcon avec vue sur le parc",
      it: "65 m², 2 camere, fino a 6 ospiti, balcone con vista sul parco", es: "65 m², 2 dormitorios, hasta 6 huéspedes, balcón con vista al parque" },
    alt: { en: "Bright open-plan living room at Sofia 264", el: "Φωτεινό ενιαίο σαλόνι στο Sofia 264", de: "Helles offenes Wohnzimmer im Sofia 264", fr: "Séjour lumineux et ouvert du Sofia 264", it: "Luminoso open space del Sofia 264", es: "Salón abierto y luminoso de Sofia 264" }
  }
};
const T = {   // short texts, per language
  city:    { en: "Heraklion", el: "Ηράκλειο", de: "Heraklion", fr: "Héraklion", it: "Heraklion", es: "Heraklion" },
  direct:  { en: "Book direct −10%", el: "Απευθείας −10%", de: "Direkt −10 %", fr: "En direct −10 %", it: "Diretto −10%", es: "Directo −10%" },
  desc: {   // {n} apartment, {f} facts, {p} phone
    en: "Book {n} directly with the hosts and pay 10% less than on Airbnb: call, Viber or SMS {p}. {f}, 10 min walk from the old town of Heraklion.",
    el: "Κλείστε το {n} απευθείας με εμάς και πληρώστε 10% λιγότερο από το Airbnb: τηλέφωνο, Viber ή SMS {p}. {f}, 10 λεπτά με τα πόδια από το κέντρο του Ηρακλείου.",
    de: "Buchen Sie {n} direkt bei den Gastgebern, 10 % günstiger als bei Airbnb: Anruf, Viber oder SMS {p}. {f}, 10 Gehminuten von der Altstadt Heraklions.",
    fr: "Réservez {n} directement auprès des hôtes, 10 % moins cher que sur Airbnb : appel, Viber ou SMS {p}. {f}, à 10 min à pied de la vieille ville d’Héraklion.",
    it: "Prenota {n} direttamente con gli host e paghi il 10% in meno che su Airbnb: chiamata, Viber o SMS {p}. {f}, a 10 minuti a piedi dal centro storico di Heraklion.",
    es: "Reserva {n} directamente con los anfitriones y paga un 10% menos que en Airbnb: llamada, Viber o SMS {p}. {f}, a 10 min a pie del casco antiguo de Heraklion." },
  lead: {   // the phone number is written out so Google can show it under the page title
    en: "{f}. Book directly with us and pay 10% less than on Airbnb: call or Viber +30 697 277 7487, or ask for your dates below.",
    el: "{f}. Κλείστε απευθείας μαζί μας και πληρώστε 10% λιγότερο από το Airbnb: τηλέφωνο ή Viber 697 277 7487, ή ζητήστε τις ημερομηνίες σας παρακάτω.",
    de: "{f}. Buchen Sie direkt bei uns und zahlen Sie 10 % weniger als bei Airbnb: Anruf oder Viber +30 697 277 7487, oder fragen Sie unten nach Ihren Daten.",
    fr: "{f}. Réservez directement chez nous et payez 10 % de moins que sur Airbnb : appel ou Viber au +30 697 277 7487, ou demandez vos dates ci-dessous.",
    it: "{f}. Prenota direttamente con noi e paghi il 10% in meno che su Airbnb: chiamata o Viber al +30 697 277 7487, oppure chiedi le tue date qui sotto.",
    es: "{f}. Reserva directamente con nosotros y paga un 10% menos que en Airbnb: llamada o Viber al +30 697 277 7487, o pide tus fechas aquí abajo." },
  see:    { en: "Photos & details", el: "Φωτογραφίες & λεπτομέρειες", de: "Fotos & Details", fr: "Photos et détails", it: "Foto e dettagli", es: "Fotos y detalles" },
  next:   { en: "Next door, in the same building", el: "Στην ίδια πολυκατοικία", de: "Im selben Haus", fr: "Dans le même immeuble", it: "Nello stesso edificio", es: "En el mismo edificio" },
  home:   { en: "Both apartments", el: "Και τα δύο διαμερίσματα", de: "Beide Wohnungen", fr: "Les deux appartements", it: "Entrambi gli appartamenti", es: "Los dos apartamentos" }
};
/* the page shows English or Greek with CSS; German, French and Italian pages put their text in the "en" place */
const amp = (s) => s.replace(/&(?!amp;)/g, "&amp;");
const bi = (l, o) => `<span class="en">${amp(l === "el" ? o.en : o[l])}</span><span class="el">${amp(o.el)}</span>`;
const fill = (s, v) => s.replace(/\{(\w)\}/g, (m, k) => v[k]);

/* remove every <section> whose opening tag matches `re` (sections on these pages are not nested) */
const cut = (h, re) => h.replace(new RegExp(`<section\\b[^>]*${re}[^>]*>[\\s\\S]*?<\\/section>\\s*`, "g"), "");
const getSec = (h, id) => (h.match(new RegExp(`<section\\b[^>]*id="${id}"[^>]*>[\\s\\S]*?<\\/section>`)) || [""])[0];

for (const l of LANGS) {
  const srcFile = l === "en" ? "index.html" : `${l}/index.html`;
  const src0 = fs.readFileSync(path.join(ROOT, srcFile), "utf8");
  const ld0 = JSON.parse(src0.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const home = SITE + (l === "en" ? "" : l + "/");
  for (const a of [164, 264]) {
    const A = APT[a], b = A.other, B = APT[b];
    const pageUrl = `${home}sofia-${a}/`, otherRel = `../sofia-${b}/`;
    const nameL = A.name[l], factsL = A.facts[l];
    const title = `Sofia ${a} | ${nameL} · ${T.city[l]} · ${T.direct[l]}`;
    const desc = fill(T.desc[l], { n: `Sofia ${a}`, f: factsL, p: PHONE });
    let h = src0;

    /* 1. every file address moves one folder down */
    h = h.replace(/\b(src|href|poster|data-full)="(?![a-z][a-z0-9+.-]*:|#|\/)([^"]+)"/gi, '$1="../$2"')
         .replace(/\b(image)?srcset="([^"]+)"/gi, (m, pre, v) => (pre || "") + 'srcset="' + v.split(",").map((part) => { const p = part.trim(); return /^([a-z][a-z0-9+.-]*:|\/)/i.test(p) ? p : "../" + p; }).join(", ") + '"');
    const up = l === "en" ? "../" : "../../";
    h = h.replace(/<html lang="([a-z]+)"[^>]*>/, `<html lang="$1" data-page-lang="${l}" data-root="${up}" data-sub="sofia-${a}/">`);

    /* 2. head: title, description, social cards, canonical, language versions, structured data */
    const img = SITE + A.img + ".webp";
    h = h.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
      .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`)
      .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`)
      .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`)
      .replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(title)}">`)
      .replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(desc)}">`)
      .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${pageUrl}">`)
      .replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${img}">`)
      .replace(/<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${img}">`)
      .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${pageUrl}">`)
      .replace(/<link rel="alternate" hreflang="([a-z-]+)" href="([^"]*)">/g, (m, hl, u) => `<link rel="alternate" hreflang="${hl}" href="${u}sofia-${a}/">`)
      .replace(/<link rel="preload" as="image"[^>]*>/, `<link rel="preload" as="image" href="${up}${A.img}.webp" imagesrcset="${up}${A.img}-800.webp 800w, ${up}${A.img}-1200.webp 1200w, ${up}${A.img}.webp 2000w" imagesizes="100vw" fetchpriority="high">`)
      .replace(/<script type="application\/ld\+json" id="ld-faq">[\s\S]*?<\/script>\s*/, "");
    const biz = ld0["@graph"].find((n) => n["@type"] === "LodgingBusiness");
    const apt = JSON.parse(JSON.stringify(biz.containsPlace.find((p) => p.name === `Sofia ${a}`)));
    apt.url = pageUrl; apt.name = `Sofia ${a} | ${nameL}`; apt.alternateName = [`Sofia ${a}`, `Sofia ${a} ${T.city[l]}`, ...new Set(Object.values(A.name).map((n) => `Sofia ${a} | ${n}`))];
    apt.image = img; apt.telephone = PHONE; apt.address = biz.address; apt.geo = biz.geo;
    apt.containedInPlace = { "@id": biz["@id"] }; apt.inLanguage = l === "en" ? "en" : l;
    const ld = { "@context": "https://schema.org", "@graph": [
      apt,
      { "@type": "LodgingBusiness", "@id": biz["@id"], name: biz.name, url: SITE, telephone: biz.telephone, email: biz.email, address: biz.address, geo: biz.geo, hasMap: biz.hasMap, priceRange: biz.priceRange },
      { "@type": "WebPage", "@id": pageUrl + "#page", url: pageUrl, name: title, description: desc, inLanguage: l, about: { "@id": apt["@id"] }, isPartOf: { "@id": SITE + "#website" },
        breadcrumb: { "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: "Sofia Apartments", item: home },
          { "@type": "ListItem", position: 2, name: `Sofia ${a}`, item: pageUrl } ] } }
    ] };
    h = h.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`);

    /* 3. keep only what is about this apartment */
    h = cut(h, 'class="wrap why"');
    h = cut(h, 'class="wrap group');
    h = cut(h, `id="sofia-${b}"`);
    h = cut(h, 'id="guests"');
    h = cut(h, 'id="favourites"');

    /* 4. top of the page: this apartment's photo, name, the direct price and the phone */
    const hero = h.match(/<section class="hero">[\s\S]*?<\/section>/)[0];
    const pre = up;
    let nh = hero
      .replace(/<img [^>]*class="hero-img"[^>]*>/, `<img width="2000" height="1500" class="hero-img" src="${pre}${A.img}.webp" srcset="${pre}${A.img}-800.webp 800w, ${pre}${A.img}-1200.webp 1200w, ${pre}${A.img}.webp 2000w" sizes="100vw" fetchpriority="high" alt="${esc(A.alt[l])}">`)
      .replace(/<h1>[\s\S]*?<\/h1>/, `<h1>Sofia ${a} | ${bi(l, A.name)}</h1>`)
      .replace(/<p class="lead">[\s\S]*?<\/p>/, `<p class="lead">${bi(l, { en: fill(T.lead.en, { f: A.facts.en }), el: fill(T.lead.el, { f: A.facts.el }), de: fill(T.lead.de, { f: A.facts.de }), fr: fill(T.lead.fr, { f: A.facts.fr }), it: fill(T.lead.it, { f: A.facts.it }), es: fill(T.lead.es, { f: A.facts.es }) })}</p>`)
      .replace(new RegExp(`\\s*<span class="badge">(?:(?!<\\/span>)[\\s\\S])*?Sofia ${b}<\\/span>`), "")
      .replace(/<div class="hero-ctas">[\s\S]*?<div class="freewk" id="freeWk" hidden><\/div>\s*<\/div>/, `<div class="hero-ctas">
      <a class="btn light ghost" href="#sofia-${a}">${bi(l, T.see)}</a>
      <a class="btn light ghost" href="${otherRel}">Sofia ${b} <svg class="ic" aria-hidden="true"><use href="#i-arrow"/></svg></a>
      <div class="freewk" id="freeWk" hidden></div>
    </div>`);
    h = h.replace(hero, nh);

    /* 5. the other apartment: one card that opens its own page, right after this apartment */
    const choose = h.match(/<section class="wrap choose">[\s\S]*?<\/section>/)[0];
    const card = choose.match(new RegExp(`<a class="card reveal" href="#sofia-${b}">[\\s\\S]*?<\\/a>`))[0].replace(`href="#sofia-${b}"`, `href="${otherRel}"`);
    h = h.replace(choose, "");
    h = h.replace(getSec(h, `sofia-${a}`), (s) => `${s}\n\n<section class="wrap choose one">\n  <p class="eyebrow dark">${bi(l, T.next)}</p>\n  ${card}\n</section>`);

    /* 6. links: the other apartment opens its page, anything no longer on this page opens the main page */
    h = h.replace(new RegExp(`href="#sofia-${b}"`, "g"), `href="${otherRel}"`);
    const ids = new Set([...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    h = h.replace(/href="#([A-Za-z][\w-]*)"/g, (m, id) => ids.has(id) ? m : `href="../#${id}"`);

    /* 7. the booking form starts with this apartment chosen */
    h = h.replace(/(<input type="radio" name="apt" value="Sofia \d+(?: \+ Sofia \d+)?")( checked)?>/g, (m, tag, chk, off, str) => tag + (tag.endsWith(`value="Sofia ${a}"`) ? " checked" : "") + ">");

    /* 8. a link back to both apartments in the footer */
    h = h.replace(/<p class="foot-links">/, `<p class="foot-links"><a href="../">${bi(l, T.home)}</a> · `);

    h = h.replace(/<!-- Built automatically[^>]*-->\n?/, "").replace("<!doctype html>", `<!doctype html>\n<!-- Built automatically by scripts/build_apts.js from ${srcFile}. Do not edit this file. -->`);
    const dir = path.join(ROOT, l === "en" ? "" : l, `sofia-${a}`);
    fs.mkdirSync(dir, { recursive: true });
    if (l !== "en") h = stripLang(h, l === "el" ? "en" : "el");
    fs.writeFileSync(path.join(dir, "index.html"), h);
    console.log(`${path.relative(ROOT, dir)}/index.html written`);
  }
}
