
// ---- shared server signal/gibberish gate + raw-key humanizer ----
// Mirrors the frontend gate so a direct API call gets the same answer:
// keyboard mash, lorem filler and word-loops are gibberish; real
// English/Hindi/Hinglish (incl. Devanagari) and short legit messages
// ("add blog", "logo bada karo", "same rakho") pass.
const _KNOWN_WORDS = new Set(("the and for with need want website site page pages menu shop cafe gym " +
  "jaldi chahiye hai hain aur please make add also change remove instead update replace payment blog booking order delivery price colour color design logo photo photos video image images section sections feature features home contact about gallery form login signup cart checkout " +
  "bhai sir dikhao dikhana lekin nahi nahin bas rakho naam banani baad batata students liye special sabse main attach raha wahi badi honi pehle dikhe saath bilkul jagah heavy bhi dark overall aaye kal tak budget rupees lakh thousand purpose homepage title deadline launch audience customers visitors content reference inspiration animation layout exactly exact confirm approved approval question questions answer answers wedding birthday school college hospital clinic salon bakery jewellery jewelry furniture travel hotel tickets courses coaching tuition repair plumbing electrician interior architect lawyer doctor dental pharmacy grocery kirana boutique tailoring printing packaging logistics transport rental property realestate " +
  "restaurant food coffee tea kitchen table tables reservation reservations enquiry inquiry whatsapp call phone email address location map hours timings open opening services service products product catalogue catalog prices pricing offers offer discount team portfolio projects project resume testimonials reviews faq newsletter search filters membership plans plan packages package trial dashboard charts alerts roadmap progress showreel classes class schedule timetable trainers trainer chef staff instructors instructor yoga fitness workout workouts strength rhythm sync myth hymn try gyms " +
  "business name type goal primary action actions button buttons cta hero header footer nav navigation language hindi english version loyalty rewards reward points program programme gateway online offline store stores selling sell buy buying customers customer client clients user users visitor people family memories memory photoshoot photographer designer developer freelancer artist agency marketing branding studio platform saas admin panel analytics data report reports chart metric metrics " +
  "red blue green yellow orange pink purple violet magenta cyan teal black white grey gray brown gold silver maroon navy beige cream terracotta mustard sage olive rust sand charcoal ivory coral peach lavender plum burgundy emerald mint khaki bronze copper aqua turquoise indigo rose lime sky light dark modern premium bold simple clean elegant luxury professional good great nice best fast soon urgent asap quality " +
  "same unchanged keep retain waisa waise purana wala walaa kuch change nahi mat karo karna karke mein me se ko ka ki ke liye hoga hogi chahiye chaiye chahta chahti bana banao banana banwana lagao lagana dedo dena batao batana accha acha achha bahut bohot thoda zyada kam abhi aaj phir sirf jaise aisa kaun kahan kab kyun kitna kitne kitni rupay rupaye hazaar hazar crore dukaan bhaiya didi madam ji wali wale bina andar bahar upar neeche samne peeche look looks " +
  "ui ux cv ai ok js ts db os pc tv qr id ad ads seo otp emi gst pan kyc api url www app web vlog reel reels youtube paytm phonepe gpay neft imps cod mrp gstin january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec monday tuesday wednesday thursday friday saturday sunday").split(" "));
const _STOP_WORDS = new Set("the a an and or but for with without of to in on at by from is are was were be been it its this that these those i we you he she they my our your me us him her them please also just really very so as if then than too can could should would will shall do does did done have has had having make made get got want wants need needs chahiye hai hain aur bhi kar karo karna karke mein me se ko ka ki ke liye wala wali hoga hogi".split(" "));
const _JUNK_WORDS = new Set("asdf qwer zxcv hjkl qwerty asdfgh zxcvbn blah test testing dummy placeholder foo bar xyz abc abcd pqr xxx yyy zzz hello hi hey thanks thank random gibberish something anything whatever stuff".split(" "));
const _LOREM_WORDS = new Set("lorem ipsum dolor amet consectetur adipiscing elit eiusmod tempor incididunt labore dolore magna aliqua enim minim veniam quis nostrud ullamco laboris aliquip commodo consequat duis aute irure reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat proident culpa officia deserunt mollit anim laborum".split(" "));
const _KEYBOARD_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "poiuytrewq", "lkjhgfdsa", "mnbvcxz"];
function _hasKeyboardWalk(w) {
  if (w.length < 4) return false;
  for (let i = 0; i + 4 <= w.length; i++) {
    const gram = w.slice(i, i + 4);
    if (_KEYBOARD_ROWS.some((r) => r.includes(gram))) return true;
  }
  return false;
}
function _plausibleWord(w) {
  if (_LOREM_WORDS.has(w) || _JUNK_WORDS.has(w)) return false;
  if (_KNOWN_WORDS.has(w) || _STOP_WORDS.has(w)) return true;
  const letters = w.replace(/['-]/g, "");
  if (letters.length < 3) return false;
  if (/(.)\1\1/.test(letters)) return false;
  if (_hasKeyboardWalk(letters)) return false;
  const vowels = (letters.match(/[aeiou]/g) || []).length;
  if (!vowels) return letters.length <= 5 && /^[^aeiouy]+y[^aeiouy]{0,2}$/.test(letters);
  const ratio = vowels / letters.length;
  if (ratio < 0.18 || ratio > 0.82) return false;
  let maxRun = 0;
  letters.split(/[aeiou]+/).forEach((run) => { if (run.length > maxRun) maxRun = run.length; });
  if (maxRun >= 5 || (maxRun === 4 && letters.length < 7)) return false;
  if (letters.length >= 6) {
    let loop = true;
    for (let i = 2; i < letters.length; i++)
      if (letters[i] !== letters[i % 2]) { loop = false; break; }
    if (loop) return false;
  }
  return true;
}
function isGibberish(t) {
  const trimmed = String(t || "").trim();
  if (!trimmed) return true;
  const indic = (trimmed.match(/[\u0900-\u097F\u0980-\u09FF\u0A00-\u0A7F\u0B80-\u0BFF\u0C00-\u0C7F\u0D00-\u0D7F]/g) || []).length;
  if (indic >= 8) return /^(.)\1+$/.test(trimmed.replace(/\s/g, ""));
  const words = trimmed.toLowerCase().match(/[a-z][a-z'-]*/g) || [];
  if (words.length < 2) return true;
  const junk = words.filter((w) => _JUNK_WORDS.has(w) || _LOREM_WORDS.has(w)).length;
  if (junk >= Math.ceil(words.length / 2)) return true;
  const plausible = words.filter(_plausibleWord).length;
  if (plausible / words.length < 0.5) return true;
  const meaningful = words.filter((w) => w.length >= 3 && !_STOP_WORDS.has(w));
  const uniqueMeaningful = new Set(meaningful.filter(_plausibleWord));
  if (meaningful.length >= 4 && uniqueMeaningful.size < 3) return true;
  if (meaningful.length >= 8 && uniqueMeaningful.size / meaningful.length < 0.34) return true;
  return false;
}
// A brief needs some buildable signal (business / purpose / page /
// feature / colour / budget / deadline / audience...), not just
// plausible filler like "make something nice please jaldi".
const _SIGNAL_RE = /\b(website|site|webpage|page|pages|homepage|landing|portfolio|shop|store|cafe|restaurant|bakery|gym|salon|clinic|hospital|school|college|hotel|agency|studio|business|brand|company|menu|gallery|booking|reservation|order|ordering|delivery|payment|checkout|cart|blog|contact|about|services|products|catalogue|catalog|pricing|prices|form|enquiry|inquiry|whatsapp|call|phone|email|address|location|map|logo|photo|photos|image|images|video|design|layout|colours?|colors?|red|blue|green|yellow|orange|pink|purple|cyan|teal|black|white|terracotta|mustard|sage|budget|rupees|deadline|launch|audience|customers?|clients?|students?|visitors?|purpose|goal|button|cta|hero|header|footer|nav|section|sections|feature|features|dashboard|login|signup|membership|loyalty|newsletter|testimonials?|reviews?|faq|hindi|language|wedding|birthday|family|memories|photographer|designer|developer|freelancer|artist|coach|coaching|tuition|courses?|classes|schedule|team|projects?|resume|offers?|discount|dukaan|banani|banana|banwana|website chahiye|chahiye)\b|₹|\brs\.?\s*\d|\d\s*(k|lakh|hazaar|hazar)\b/i;
function hasBriefSignal(t) {
  const trimmed = String(t || "").trim();
  if (!trimmed) return false;
  const indic = (trimmed.match(/[\u0900-\u097F]/g) || []).length;
  if (indic >= 8) return true;
  if (_SIGNAL_RE.test(trimmed)) return true;
  const words = trimmed.toLowerCase().match(/[a-z][a-z'-]*/g) || [];
  const unique = new Set(words.filter((w) => w.length >= 3 && !_STOP_WORDS.has(w) && _plausibleWord(w)));
  return unique.size >= 12;
}
// Raw internal keys must never reach a human: primaryGoal ->
// "purpose / main action", site-type -> "site type", hero-centre ->
// "hero centre". Evidence quotes are NOT passed through this.
const _RAW_KEY_LABELS = {
  primarygoal: "purpose / main action", primary_goal: "purpose / main action",
  "primary-goal": "purpose / main action", mainaction: "main action",
  sitetype: "site type", "site-type": "site type", businessname: "business name",
  businesstype: "business type", exacttitle: "exact title",
  exacttitleprovided: "exact title provided", logoprovided: "logo provided",
  photosprovided: "photos provided", textprovided: "text provided",
  namedcolours: "named colours", namedcolors: "named colours",
  namedcolournames: "named colours", clientanswers: "client answers",
  clientname: "client name", originalbrief: "original brief",
  rejectedfeatures: "rejected features", focuspoints: "focus points",
  validpromptcriteria: "prompt checks", suggestedlayout: "suggested layout",
  sectionorder: "section order", styledirection: "style direction",
  clarityimpact: "clarity impact", newrequest: "new request",
  newmessage: "new message", "hero-centre": "hero centre",
  "hero-center": "hero centre", "hero-background": "hero background",
  "first-section": "first section", "prominent-cta": "prominent call to action",
  "must-ask": "must ask", "to-be-confirmed": "to be confirmed",
};
function humanizeKeyText(s) {
  let out = String(s == null ? "" : s);
  for (const [raw, label] of Object.entries(_RAW_KEY_LABELS)) {
    const esc = raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp("\\b" + esc + "\\b", "gi"), label);
  }
  // Remaining lowerCamelCase / snake_case keys (brands like WhatsApp /
  // BriefReady start uppercase and are left alone).
  out = out.replace(/\b[a-z]+(?:[A-Z][a-z]+)+\b/g, (m) =>
    m.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase());
  out = out.replace(/\b[a-z]+(?:_[a-z]+)+\b/g, (m) => m.replace(/_/g, " "));
  return out;
}

// ---- named colours: every colour the client named, incl. the ones
// the frontend palette missed (terracotta, sage, rust, sand...).
const COLOUR_DEFS = {
  "sky blue": "#38bdf8", "light blue": "#4fc9ff", "dark blue": "#1d4ed8",
  "navy blue": "#1e3a8a", "forest green": "#14532d", "olive green": "#5b7c1e",
  "mint green": "#25e6a3", "rose gold": "#e0a387", "off white": "#faf7f0",
  "off-white": "#faf7f0", "hot pink": "#ec4899", "baby pink": "#f9a8d4",
  terracotta: "#c65d3b", cyan: "#06b6d4", aqua: "#22d3ee",
  turquoise: "#14b8a6", teal: "#0d9488", navy: "#1e3a8a", blue: "#2563eb",
  indigo: "#4f46e5", violet: "#7c3aed", purple: "#9333ea",
  lavender: "#a78bfa", plum: "#86198f", magenta: "#d946ef", pink: "#ec4899",
  rose: "#f43f5e", coral: "#ff7f50", peach: "#ff9e5e", red: "#dc2626",
  maroon: "#7f1d1d", burgundy: "#881337", orange: "#ea580c",
  rust: "#b7410e", amber: "#d97706", yellow: "#eab308", mustard: "#e3a008",
  gold: "#f2b705", lime: "#84cc16", green: "#16a34a", emerald: "#059669",
  mint: "#25e6a3", sage: "#87a878", olive: "#7d9b00", brown: "#a34d12",
  bronze: "#c47b3a", copper: "#b87333", khaki: "#b3ac4e", sand: "#d6c29a",
  beige: "#e6cb96", cream: "#fff8e7", ivory: "#fffff0", white: "#ffffff",
  silver: "#c0c0c0", grey: "#6b7280", gray: "#6b7280", charcoal: "#374151",
  black: "#111111",
};
const AMBIGUOUS_COLOURS = new Set(["olive","rose","coral","peach","mint",
  "cream","gold","silver","sand","sage","rust","amber","ivory","beige",
  "bronze","copper","khaki","plum","lavender","burgundy","maroon","lime",
  "charcoal"]);
function colourContextOk(src, idx, name) {
  const win = src.slice(Math.max(0, idx - 52), idx + name.length + 52).toLowerCase();
  if (/colou?rs?|theme|palette|shade|tone|\blook\b|background|\bbg\b|button|header|footer|design|style|paint|vibe|aesthetic|walls?|mein|\bme\b/.test(win))
    return true;
  const plain = Object.keys(COLOUR_DEFS).filter((n) =>
    !AMBIGUOUS_COLOURS.has(n) && !n.includes(" ") && n !== name);
  if (plain.some((n) => new RegExp("\\b" + n + "\\b").test(win)) &&
      /\b(and|aur)\b|&|,/.test(win)) return true;
  const after = src.slice(idx + name.length, idx + name.length + 24).toLowerCase();
  if (/^\s+(oil|cake|jewellery|jewelry|flowers?|leaves|chutney|fruit|wood|coins?|metal|table)\b/.test(after))
    return false;
  const raw = src.slice(idx, idx + name.length);
  const before = src.slice(Math.max(0, idx - 2), idx);
  if (/^[A-Z]/.test(raw) && idx > 0 && !/(^|[.!?]\s)$/.test(before)) return false;
  return true;
}
function coloursNamedIn(text, excludeSpan) {
  // -> [{name, hex, evidence}] in order of first mention. A colour
  // that only appears inside the business name ("Blue Door Cafe")
  // is a name, not a colour choice — excludeSpan covers that span.
  const src = String(text || "");
  const low = src.toLowerCase();
  const names = Object.keys(COLOUR_DEFS).sort((a, b) => b.length - a.length);
  const found = [], seen = new Set(), claimed = [];
  for (const name of names) {
    let from = 0;
    while (true) {
      const idx = low.indexOf(name, from);
      if (idx === -1) break;
      from = idx + name.length;
      const before = low[idx - 1] || " ", after = low[idx + name.length] || " ";
      if (/[a-z]/.test(before) || /[a-z]/.test(after)) continue;
      if (claimed.some(([s, e]) => idx < e && idx + name.length > s)) break;
      if (excludeSpan && idx >= excludeSpan[0] && idx < excludeSpan[1]) continue;
      if (AMBIGUOUS_COLOURS.has(name) && !colourContextOk(src, idx, name)) continue;
      claimed.push([idx, idx + name.length]);
      const canon = name === "grey" ? "gray" : name.replace("-", " ");
      if (!seen.has(canon)) {
        seen.add(canon);
        found.push({ name: canon, hex: COLOUR_DEFS[name],
          evidence: src.slice(idx, idx + name.length), at: idx });
      }
      break;
    }
  }
  const hexRe = /#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi;
  let m;
  while ((m = hexRe.exec(src)) !== null) {
    let hx = m[0].toLowerCase();
    if (hx.length === 4) hx = "#" + hx[1] + hx[1] + hx[2] + hx[2] + hx[3] + hx[3];
    if (seen.has(hx)) continue;
    seen.add(hx);
    found.push({ name: hx, hex: hx, evidence: m[0], at: m.index });
  }
  return found.sort((a, b) => a.at - b.at)
    .map(({ name, hex, evidence }) => ({ name, hex, evidence }));
}

// ---- preview completeness: checklist, validator, repair ----
// A preview is complete only when the nav carries every page/
// section label, every confirmed section/page is present, the
// primary CTA and any confirmed form exist, every named colour is
// actually used, and the document is not truncated. The race holds
// incomplete candidates for a better model (best-available, like
// weak SVG art); the winner is then repaired deterministically for
// anything still missing — repair adds only the missing pieces to
// the AI's fresh design, it is not a template.
function _escHtml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function _visibleText(html) {
  return String(html || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}
function _sigWords(label) {
  return [...new Set(String(label || "").toLowerCase()
    .match(/[a-z][a-z'-]*/g)?.filter((w) =>
      w.length >= 4 && !_STOP_WORDS.has(w) &&
      !/^(include|section|page|mentioned|confirmed|details|website|site)$/.test(w)) || [])]
    .slice(0, 6);
}
function _labelPresent(visibleLower, label) {
  const clean = String(label || "").toLowerCase().replace(/\s+/g, " ").trim();
  if (!clean) return true;
  if (visibleLower.includes(clean)) return true;
  const words = _sigWords(clean);
  if (!words.length) return visibleLower.includes(clean);
  const hit = words.filter((w) => visibleLower.includes(w)).length;
  return hit >= Math.ceil(words.length * 0.6);
}
function _cleanConfirmed(item) {
  return humanizeKeyText(String(typeof item === "string" ? item : item?.text || "")
    .replace(/^Include:\s*/i, "").trim());
}
function previewChecklist(brief) {
  const original = String(brief?.originalBrief || brief?.originalText || "");
  const answersText = brief?.clientAnswers && typeof brief.clientAnswers === "object"
    ? Object.values(brief.clientAnswers).join(" ") : "";
  const confirmed = (Array.isArray(brief?.confirmed) ? brief.confirmed : [])
    .map(_cleanConfirmed)
    .filter((t) => t && !/^rejected/i.test(t) &&
      !/^colours? mentioned:/i.test(t) && !/^style mentioned:/i.test(t) &&
      !/^audience:/i.test(t) &&
      /* v80: deadline/budget are project-management facts, never
         client-facing preview content (judge: footer leaked
         "DEADLINE: 20 JANUARY 2027 / BUDGET: ₹25,000"). */
      !/\b(deadline|budget|launch date|delivery date)\b/i.test(t));
  const sectionOrder = (Array.isArray(brief?.sectionOrder) ? brief.sectionOrder : [])
    .map((s) => humanizeKeyText(String(s)))
    .filter((s) => s && !/^(header|hero|footer)/i.test(s));
  const pageNames = [];
  const addPage = (n) => {
    const name = humanizeKeyText(String(n || "").trim())
      .replace(/\s+/g, " ");
    /* A page name is short; a sentence / unknown marker is not a
       confirmed page and must never become a nav link. */
    if (!name || name.length > 32 || name.split(" ").length > 4) return;
    if (/^(none|not stated|unknown|to be confirmed|tbc|n\/a)$/i.test(name)) return;
    if (!pageNames.some((p) => p.toLowerCase() === name.toLowerCase()))
      pageNames.push(name);
  };
  (Array.isArray(brief?.pages) ? brief.pages : []).forEach((p) =>
    addPage(typeof p === "string" ? p : p?.name));
  String(brief?.known?.pages || "").split(/[,·|]/).forEach(addPage);
  /* v79: nav labels are the CONFIRMED PAGES only. Section names
     (e.g. a "Booking / enquiry" section derived from an enquiry
     mention) are page sections, NOT nav items — live v78 turned
     that section into a "Booking" nav link the client never
     confirmed as a page. No confirmed pages = brand + CTA only. */
  const navLabels = [...new Set(pageNames)].slice(0, 10);
  const sections = [...new Set([...sectionOrder, ...pageNames]
    .filter((s) => !/^(home|homepage)$/i.test(s)))].slice(0, 12);
  /* CTA/form derive from confirmed facts + answers + purpose only,
     never raw brief words that may be unclear/rejected ("booking
     chahiye ya nahi, pata nahi" must not invent Book Now). */
  const probe = (confirmed.join(" ") + " " + answersText + " " +
    String(brief?.purpose?.primaryGoal || "") + " " +
    (brief?.purpose?.actions || []).join(" ")).toLowerCase();
  let cta = (brief?.purpose?.actions || [])
    .map((a) => humanizeKeyText(String(a))).find(Boolean) || null;
  if (!cta) {
    cta = /book a table|table booking|reserve/.test(probe) ? "Book a Table"
      : /\bbooking\b|book now|appointment/.test(probe) ? "Book Now"
      : /order online|order now|online ordering/.test(probe) ? "Order Now"
      : /whatsapp/.test(probe) ? "Chat on WhatsApp"
      : /\bcall\b|phone/.test(probe) ? "Call Now"
      : /enquiry|inquiry|get a quote/.test(probe) ? "Send Enquiry"
      : /shop now|buy online|add to cart/.test(probe) ? "Shop Now"
      : /contact/.test(probe) ? "Contact Us" : null;
  }
  const formRequired = /\b(contact form|enquiry form|inquiry form|booking form|lead form|form)\b/.test(probe) ||
    Boolean(cta && /book|enquiry/.test(cta.toLowerCase()) &&
      /\b(form|booking|enquiry|appointment|reservation)\b/.test(probe));
  const formKind = /book|reservation|appointment/.test(probe) ? "booking" : "contact";
  const title = String(brief?.known?.title || brief?.business?.name ||
    brief?.clientName || "").trim() || null;
  const allowedText = [original, confirmed.join(" "), answersText,
    JSON.stringify(brief?.known || {}), title || "", navLabels.join(" "),
    cta || "", sectionOrder.join(" "),
    String(brief?.purpose?.primaryGoal || "")].join(" ");
  return { confirmed, confirmedPages: pageNames, navLabels, sections,
    cta, formRequired, formKind, title, allowedText };
}
function previewCompleteness(html, checklist, named) {
  const visible = _visibleText(html);
  const lower = visible.toLowerCase();
  const missing = [];
  let total = 0, present = 0;
  const check = (ok, kind, label) => {
    total++; if (ok) present++; else missing.push({ kind, label });
  };
  const navRegion = (String(html).match(/<(?:nav|header|aside)[\s\S]*?<\/(?:nav|header|aside)>/gi) || [])
    .join(" ");
  const navLower = _visibleText(navRegion).toLowerCase();
  check(Boolean(navRegion) || checklist.navLabels.length === 0, "nav", "Navigation");
  for (const label of checklist.navLabels)
    check(_labelPresent(navLower || lower, label), "nav-label", label);
  check(/<h1[\s>]/i.test(html), "hero", "Hero heading");
  if (checklist.title) check(lower.includes(checklist.title.toLowerCase()), "title", checklist.title);
  for (const label of checklist.sections)
    check(_labelPresent(lower, label), "section", label);
  for (const item of checklist.confirmed.slice(0, 14))
    check(_labelPresent(lower, item), "confirmed", item.slice(0, 90));
  if (checklist.cta) {
    const ctaWords = _sigWords(checklist.cta);
    const hasButton = /<(?:button|a)[\s>][\s\S]*?<\/(?:button|a)>/i.test(html);
    check(hasButton && (lower.includes(checklist.cta.toLowerCase()) ||
      ctaWords.some((w) => lower.includes(w))), "cta", checklist.cta);
  }
  if (checklist.formRequired) {
    const inputs = (String(html).match(/<(?:input|textarea|select)\b/gi) || []).length;
    check(/(?:<form[\s>]|role\s*=\s*["']form["'])/i.test(html) && inputs >= 2, "form",
      checklist.formKind === "booking" ? "Booking form" : "Contact / enquiry form");
  }
  for (const c of missingColours(html, named))
    check(false, "colour", c.name);
  total += named.length - missing.filter((m) => m.kind === "colour").length;
  present += named.length - missing.filter((m) => m.kind === "colour").length;
  check(/<footer[\s>]/i.test(html), "footer", "Footer");
  const trimmed = String(html).trim();
  const truncated = !/<\/html>\s*$/i.test(trimmed) || !/<\/body>/i.test(trimmed) ||
    /<[^>]*$/.test(trimmed);
  check(!truncated, "truncation", "Complete document (not cut off)");
  return { score: total ? present / total : 1, present, total,
    missing, truncated, complete: missing.length === 0 };
}
function _repairPreview(html, checklist, named, report) {
  // Add ONLY what is missing, styled with the named colours, before
  // the footer (or at the end of body). Returns {html, repaired}.
  let out = String(html || "");
  const repaired = [];
  const missing = report?.missing || [];
  const has = (kind) => missing.some((m) => m.kind === kind);
  const primary = named[0]?.hex || "#374151";
  const accent = named[1]?.hex || named[0]?.hex || "#6b7280";
  const insertBeforeFooter = (block) => {
    if (/<footer[\s>]/i.test(out)) out = out.replace(/(<footer[^>]*>)/i, block + "$1");
    else if (/<\/body>/i.test(out)) out = out.replace(/<\/body>/i, block + "</body>");
    else out += block;
  };
  // Strip a partial trailing tag from a truncated stream first.
  if (/<[^>]*$/.test(out.trim())) out = out.replace(/<[^>]*$/, "");
  const navMissing = missing.filter((m) => m.kind === "nav-label").map((m) => m.label);
  if (has("nav") || navMissing.length) {
    const labels = [...new Set([...(has("nav") ? checklist.navLabels : []),
      ...navMissing])];
    if (labels.length) {
      const nav = `<nav aria-label="Site" style="display:flex;flex-wrap:wrap;gap:16px;align-items:center;padding:14px 22px;background:${primary};color:#fff">` +
        (checklist.title ? `<strong style="margin-right:auto">${_escHtml(checklist.title)}</strong>` : "") +
        labels.map((l) =>
          `<a href="#${_escHtml(l.toLowerCase().replace(/[^a-z0-9]+/g, "-"))}" style="color:#fff;text-decoration:none;font-weight:600">${_escHtml(l)}</a>`).join("") +
        (checklist.cta ? `<a href="#contact" style="background:${accent};color:#fff;padding:8px 16px;border-radius:999px;text-decoration:none;font-weight:700">${_escHtml(checklist.cta)}</a>` : "") +
        `</nav>`;
      out = /<body[^>]*>/i.test(out)
        ? out.replace(/(<body[^>]*>)/i, "$1" + nav) : nav + out;
      repaired.push("nav: " + labels.join(", "));
    }
  }
  const sectionMissing = missing.filter((m) =>
    m.kind === "section" || m.kind === "confirmed");
  const seenHeadings = new Set();
  for (const m of sectionMissing) {
    const heading = m.kind === "section" ? m.label
      : m.label.replace(/\s+—.*$/, "").slice(0, 60);
    const key = heading.toLowerCase();
    if (seenHeadings.has(key)) continue;
    seenHeadings.add(key);
    const id = heading.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    insertBeforeFooter(
      `<section id="${_escHtml(id)}" style="padding:36px 22px;border-top:4px solid ${accent}">` +
      `<h2 style="margin:0 0 10px">${_escHtml(heading)}</h2>` +
      `<p style="border:2px dashed ${accent};border-radius:12px;padding:16px">` +
      `${_escHtml(m.label)} — details to be confirmed from the approved brief.</p></section>`);
    repaired.push("section: " + heading);
  }
  if (has("cta") && checklist.cta && !navMissing.length && !has("nav")) {
    insertBeforeFooter(
      `<section style="padding:28px 22px;text-align:center">` +
      `<a href="#contact" style="display:inline-block;background:${primary};color:#fff;` +
      `padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:700">` +
      `${_escHtml(checklist.cta)}</a></section>`);
    repaired.push("cta: " + checklist.cta);
  }
  if (has("form")) {
    const booking = checklist.formKind === "booking";
    insertBeforeFooter(
      `<section id="contact" style="padding:36px 22px;border-top:4px solid ${primary}">` +
      `<h2 style="margin:0 0 14px">${booking ? "Booking form" : "Contact form"}</h2>` +
      `<div role="form" aria-label="${booking ? "Booking form" : "Contact form"}" style="display:grid;gap:12px;max-width:520px">` +
      `<label>Name <input name="name" type="text" style="display:block;width:100%;padding:10px;border:1px solid ${accent};border-radius:8px"></label>` +
      `<label>Phone <input name="phone" type="tel" style="display:block;width:100%;padding:10px;border:1px solid ${accent};border-radius:8px"></label>` +
      (booking
        ? `<label>Date <input name="date" type="date" style="display:block;width:100%;padding:10px;border:1px solid ${accent};border-radius:8px"></label>` +
          `<label>Guests / people <input name="guests" type="number" min="1" style="display:block;width:100%;padding:10px;border:1px solid ${accent};border-radius:8px"></label>`
        : `<label>Message <textarea name="message" rows="4" style="display:block;width:100%;padding:10px;border:1px solid ${accent};border-radius:8px"></textarea></label>`) +
      `<button type="button" style="background:${primary};color:#fff;border:0;padding:13px 22px;border-radius:999px;font-weight:700;cursor:pointer">${_escHtml(checklist.cta || "Send")}</button>` +
      `</div></section>`);
    repaired.push("form");
  }
  if (has("footer")) {
    insertBeforeFooter(
      `<footer style="padding:24px 22px;background:${primary};color:#fff">` +
      `${_escHtml(checklist.title || "Preview")} — details to be confirmed.</footer>`);
    repaired.push("footer");
  }
  if (!/<\/body>/i.test(out)) { out += "</body>"; repaired.push("closing body"); }
  if (!/<\/html>\s*$/i.test(out.trim())) { out += "</html>"; repaired.push("closing html"); }
  return { html: out, repaired };
}

// ---- v75 invented-content validator + repair ----
// Live v74 preview invented "Fine Dining", named dishes, "Madhya
// Pradesh" (brief said only Jabalpur), an extra BOOKING nav item and
// a ©2027 footer for the Olive Table sample. Deterministic check of
// visible text against brief/confirmed/answers: category upgrades,
// dishes/products, geo expansions, prices, offers, claims, hours,
// phone/email, copyright year, and nav items beyond confirmed pages.
// Repair strips/replaces with honest placeholders; the race prefers
// a clean model (invented candidates are held best-available, never
// instant winners) but invention alone never fails the preview.
const _DISHES = ["butter chicken","paneer tikka","paneer butter masala",
  "dal makhani","biryani","masala dosa","idli sambar","vada pav","pav bhaji",
  "chole bhature","rajma chawal","aloo paratha","chicken tikka","tandoori chicken",
  "palak paneer","shahi paneer","kadai paneer","malai kofta","dum aloo",
  "hakka noodles","manchurian","spring rolls","momos","samosa","kachori",
  "jalebi","gulab jamun","rasmalai","kulfi","falooda","lassi","cold coffee",
  "cappuccino","espresso","latte","mocha","pizza","burger","pasta","sushi",
  "ramen","tacos","burrito","sandwich","salad bowl","grilled sandwich",
  "white sauce pasta","red sauce pasta","garlic bread","french fries",
  "brownie","cheesecake","tiramisu","pancakes","waffles","omelette"];
const _GEO_EXPANSIONS = ["madhya pradesh","uttar pradesh","maharashtra",
  "rajasthan","gujarat","karnataka","tamil nadu","kerala","west bengal",
  "punjab","haryana","bihar","odisha","assam","telangana","andhra pradesh",
  "chhattisgarh","jharkhand","uttarakhand","himachal pradesh","goa","delhi ncr",
  "india"];
const _CATEGORY_UPGRADES = ["fine dining","fine-dining","gourmet","upscale",
  "five-star","5-star","five star","world-class","world class","award-winning",
  "award winning","luxury","premium","authentic","traditional","best in town",
  "no. 1","number one","#1"];
function _allowedHas(allowedLower, phrase) {
  return allowedLower.includes(String(phrase).toLowerCase());
}
/* v79 invented taglines: live v78 hero copy invented a slogan
   ("Serving quality...") the client never said. Marketing-claim
   phrases/words in hero/tagline/paragraph copy that are not in
   the brief/confirmed/answers are flagged and repaired to a
   grounded line (confirmed sections) or an honest placeholder. */
const _TAGLINE_PATTERNS = [
  /\bserving quality\b[^.!?|]{0,80}[.!?]?/i,
  /\bquality you can (?:taste|trust|feel|see)\b[^.!?|]{0,60}[.!?]?/i,
  /\btaste the difference\b[^.!?|]{0,60}[.!?]?/i,
  /\bwhere quality meets\b[^.!?|]{0,60}[.!?]?/i,
  /\bmade with love\b[^.!?|]{0,50}[.!?]?/i,
  /\bcrafted with (?:love|care|passion)\b[^.!?|]{0,50}[.!?]?/i,
  /\byour trusted\b[^.!?|]{0,60}[.!?]?/i,
  /\bexperience the (?:best|finest|ultimate|unforgettable|difference)\b[^.!?|]{0,60}[.!?]?/i,
  /\bfresh(?:ly)? (?:made|baked|prepared)\b[^.!?|]{0,60}[.!?]?/i,
  /\bfresh\s*(?:&|and)\s*(?:delicious|tasty|healthy)\b[^.!?|]{0,60}[.!?]?/i,
  /\bdelicious\b[^.!?|]{0,60}[.!?]?/i,
  /\bmouth[- ]?watering\b[^.!?|]{0,60}[.!?]?/i,
];
const _CLAIM_WORDS = ["quality","delicious","tasty","mouth-watering",
  "mouthwatering","finest","best","premium","luxury","gourmet",
  "authentic","trusted","unforgettable","exceptional","outstanding",
  "perfect","amazing","handcrafted","crafted","serving","taste",
  "flavour","flavours","flavor","flavors","fresh","healthy",
  "hygienic","affordable"];
function _claimWordsIn(text, allowedLower) {
  const low = String(text || "").toLowerCase();
  return _CLAIM_WORDS.filter((w) => {
    const re = new RegExp("\\b" + w.replace(/-/g, "[- ]") + "\\b");
    return re.test(low) && !re.test(allowedLower);
  });
}
function _taglineFallback(checklist) {
  /* Grounded line only — and never reintroduce a booking/enquiry
     section name into the hero where it reads like a nav promise. */
  const sections = (checklist?.sections || [])
    .filter((x) => !/booking|enquiry|inquiry/i.test(x)).slice(0, 3);
  if (sections.length) return sections.join(" \u00b7 ");
  const pages = (checklist?.confirmedPages || []).slice(0, 3);
  if (pages.length) return pages.join(" \u00b7 ");
  return checklist?.title || "Details to be confirmed";
}
function inventedContent(html, checklist) {
  const allowed = String(checklist?.allowedText || "").toLowerCase();
  const visible = _visibleText(html);
  const lower = visible.toLowerCase();
  const found = [];
  const note = (kind, text) => {
    const t = String(text).toLowerCase();
    if (found.some((f) => f.kind === kind &&
        (f.text.toLowerCase() === t ||
         /* Overlapping tagline patterns: keep the longest line. */
         (kind === "tagline" &&
          (f.text.toLowerCase().includes(t) ||
           t.includes(f.text.toLowerCase()))))))
      return;
    found.push({ kind, text: String(text) });
  };
  for (const d of _DISHES)
    if (lower.includes(d) && !_allowedHas(allowed, d)) note("dish", d);
  for (const g of _GEO_EXPANSIONS)
    if (new RegExp("\\b" + g.replace(/ /g, "\\s+") + "\\b").test(lower) &&
        !new RegExp("\\b" + g.replace(/ /g, "\\s+") + "\\b").test(allowed))
      note("geo", g);
  for (const c of _CATEGORY_UPGRADES)
    if (lower.includes(c) && !_allowedHas(allowed, c)) note("category", c);
  for (const re of _TAGLINE_PATTERNS) {
    for (const m of visible.matchAll(new RegExp(re.source, "gi"))) {
      const phrase = m[0].trim();
      /* Allowed only if the client actually said the claim words. */
      if (_claimWordsIn(phrase, allowed).length) note("tagline", phrase);
    }
  }
  /* Hero/tagline/paragraph elements carrying unconfirmed claims:
     flag the whole line so repair replaces it, not one word. */
  const claimEls = String(html).matchAll(
    /<(h1|h2|p|span)\b[^>]*(?:class|id)\s*=\s*"[^"]*(?:tagline|slogan|subtitle|standfirst|hero-sub|subhead)[^"]*"[^>]*>([\s\S]*?)<\/\1>|<(h1|h2|p)\b[^>]*>([\s\S]*?)<\/\3>/gi);
  for (const m of claimEls) {
    const text = _visibleText(m[2] || m[4] || "").trim();
    if (text.length < 3 || text.length > 160) continue;
    if (allowed.includes(text.toLowerCase())) continue;
    if (_claimWordsIn(text, allowed).length) note("tagline", text);
  }
  for (const m of visible.matchAll(/(?:©|copyright|\(c\))\s*((?:19|20)\d{2})/gi)) {
    const yr = m[1];
    if (!new RegExp("(?:©|copyright|since|est\\.?|established)[^.]{0,24}" + yr, "i").test(allowed))
      note("copyright-year", m[0]);
  }
  const allowedNumbers = new Set((allowed.match(/[\d,]+/g) || [])
    .map((n) => n.replace(/,/g, "")));
  for (const m of visible.matchAll(/(?:₹|rs\.?|inr|\$)\s*([\d,]+(?:\.\d+)?)/gi))
    if (!allowedNumbers.has(m[1].replace(/,/g, ""))) note("price", m[0]);
  for (const m of visible.matchAll(/\b\d+\s*%\s*off\b|buy one get one|\bbogo\b|free delivery|free shipping/gi))
    if (!_allowedHas(allowed, m[0])) note("offer", m[0]);
  for (const m of visible.matchAll(/\bsince\s+(?:19|20)\d{2}\b|\b\d+\+?\s*years?\s+(?:of\s+)?experience\b|\b\d(?:\.\d)?\s*(?:★|stars?\b)|\b\d[\d,]*\+?\s+(?:happy\s+)?(?:customers|clients|guests|orders|reviews)\b/gi))
    if (!_allowedHas(allowed, m[0])) note("claim", m[0]);
  if (!/\d{1,2}(?::\d{2})?\s*(?:am|pm)/i.test(allowed))
    for (const m of visible.matchAll(/\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/gi))
      note("hours", m[0]);
  for (const m of visible.matchAll(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g))
    if (!allowed.replace(/\D/g, "").includes(m[0].replace(/\D/g, "").slice(-10)))
      note("phone", m[0]);
  for (const m of visible.matchAll(/[\w.+-]+@[\w-]+\.[\w.]+/g))
    if (!_allowedHas(allowed, m[0])) note("email", m[0]);
  for (const m of visible.matchAll(/\b(?:chef|owner|founder|mr\.?|mrs\.?|dr\.?)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/g))
    if (!_allowedHas(allowed, m[1])) note("person", m[0]);
  // Nav items beyond CONFIRMED PAGES (+ Home / exact CTA / title).
  // v79: checked even when no pages are confirmed (then any page
  // link is invented), and across nav/header/aside/footer with
  // link, button and plain list-item labels — a "Booking" item
  // cannot hide as a <button> or bare <li> any more.
  const navLabels = (checklist?.navLabels || [])
    .map((x) => x.toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim());
  const navHtml = (String(html).match(
    /<(?:nav|header|aside|footer)[\s\S]*?<\/(?:nav|header|aside|footer)>/gi) || []).join(" ");
  for (const m of navHtml.matchAll(/<(a|button|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const text = _visibleText(m[2]).trim();
    const t = text.toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();
    if (!t || t.length < 2 || t.split(" ").length > 4) continue;
    const ok = navLabels.includes(t) || t === "home" || t === "homepage" ||
      (checklist.cta && t === checklist.cta.toLowerCase()) ||
      (checklist.title && t === checklist.title.toLowerCase());
    if (!ok) note("nav", text);
  }
  return found;
}
function repairInvented(html, checklist, found) {
  if (!found.length) return { html, repaired: [] };
  const allowed = String(checklist?.allowedText || "").toLowerCase();
  const repaired = [];
  let out = String(html);
  // 1) Extra nav items removed whole (nav/header/aside/footer;
  // link, button or plain list item — li first so no empty shell).
  const normNav = (x) => String(x || "").toLowerCase()
    .replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();
  const navBad = found.filter((f) => f.kind === "nav").map((f) => normNav(f.text));
  if (navBad.length) {
    out = out.replace(/<(nav|header|aside|footer)\b[\s\S]*?<\/\1>/gi, (block) => {
      let b = block;
      for (const tag of ["li", "a", "button"]) {
        b = b.replace(new RegExp("<" + tag + "\\b[^>]*>[\\s\\S]*?<\\/" + tag + ">", "gi"),
          (el) => {
            const text = normNav(_visibleText(el));
            if (navBad.includes(text)) {
              if (!repaired.includes("nav removed: " + text))
                repaired.push("nav removed: " + text);
              return "";
            }
            return el;
          });
      }
      return b;
    });
  }
  // 1b) Invented tagline lines replaced whole with a grounded line
  // (confirmed sections) — h1 falls back to the confirmed title.
  const taglineBad = found.filter((f) => f.kind === "tagline")
    .map((f) => f.text.toLowerCase().replace(/\s+/g, " ").trim());
  if (taglineBad.length) {
    const fallback = _taglineFallback(checklist);
    out = out.replace(/<(h1|h2|p|span)\b([^>]*)>([\s\S]*?)<\/\1>/gi,
      (block, tag, attrs, inner) => {
        const text = _visibleText(inner).trim()
          .toLowerCase().replace(/\s+/g, " ");
        if (!taglineBad.includes(text)) return block;
        const replacement = tag.toLowerCase() === "h1" && checklist?.title
          ? checklist.title : fallback;
        if (!repaired.includes("tagline: " + text))
          repaired.push("tagline: " + text);
        return "<" + tag + attrs + ">" + _escHtml(replacement) + "</" + tag + ">";
      });
  }
  // 2) Visible-text replacements (style/tag interiors untouched).
  const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  out = out.split(/(<style[\s\S]*?<\/style>|<[^>]+>)/gi).map((part) => {
    if (part.startsWith("<")) return part;
    let t = part;
    for (const f of found) {
      if (f.kind === "nav") continue;
      const re = new RegExp(escRe(f.text), "gi");
      if (!re.test(t)) continue;
      let replacement = "";
      if (f.kind === "dish") replacement = "Menu item to be confirmed";
      else if (f.kind === "geo")
        replacement = t.trim().toLowerCase() === f.text.toLowerCase()
          ? "Location to be confirmed" : "";
      else if (f.kind === "category")
        replacement = /fine dining|gourmet|upscale/.test(f.text) &&
          allowed.includes("restaurant") ? "Restaurant" : "";
      else if (f.kind === "copyright-year")
        replacement = f.text.replace(/\s*(?:19|20)\d{2}\s*/, " ");
      else if (f.kind === "price") replacement = "₹ ?";
      else if (f.kind === "offer") replacement = "Offer to be confirmed";
      else if (f.kind === "hours") replacement = "time to be confirmed";
      else if (f.kind === "phone") replacement = "Phone to be confirmed";
      else if (f.kind === "person") replacement = "Name to be confirmed";
      else if (f.kind === "tagline") replacement = _taglineFallback(checklist);
      t = t.replace(new RegExp(escRe(f.text), "gi"), replacement);
      if (!repaired.includes(f.kind + ": " + f.text))
        repaired.push(f.kind + ": " + f.text);
    }
    return t.replace(/\s+,/g, ",").replace(/,\s*,/g, ",")
      .replace(/\s{2,}/g, " ").replace(/,\s*([.!?])/g, "$1");
  }).join("");
  return { html: out, repaired };
}

/* v80 deterministic preview hygiene, applied to every candidate:
   (1) strip deadline/budget lines wherever the model put them
   (footer especially); (2) cream named => cream hero ground. */
function stripInternalFacts(html, checklist) {
  let out = String(html || "");
  const internal = /\b(deadline|budget|launch date|delivery date|project cost)\b/i;
  // Whole small elements carrying an internal label go entirely.
  out = out.replace(/<(p|li|span|div|small|td)\b[^>]*>([\s\S]*?)<\/\1>/gi,
    (block, tag, inner) => {
      const text = _visibleText(inner).trim();
      if (text.length <= 120 && internal.test(text) &&
          /[:₹]|\d/.test(text)) return "";
      return block;
    });
  // Any remaining visible "DEADLINE: ... / BUDGET: ..." text run.
  out = out.split(/(<style[\s\S]*?<\/style>|<[^>]+>)/gi).map((part) => {
    if (part.startsWith("<")) return part;
    return part
      .replace(/\b(deadline|budget|launch date|delivery date)\s*[:\-–]\s*[^|·<]{0,60}/gi, "")
      .replace(/\s*[|·]\s*(?=[|·]|$)/g, " ")
      .replace(/\s{2,}/g, " ");
  }).join("");
  return out;
}
function ensureCreamHero(html, named) {
  const cream = (named || []).find((c) => c.name === "cream");
  if (!cream) return html;
  const css = `<style data-briefready-cream-hero>body{background:${cream.hex}}` +
    `[class*="hero" i],[id*="hero" i],main>section:first-of-type,` +
    `body>section:first-of-type{background-color:${cream.hex}!important}` +
    `[class*="hero" i] :not(a):not(button),[id*="hero" i] :not(a):not(button)` +
    `{color:#243126}</style>`;
  if (String(html).includes("data-briefready-cream-hero")) return html;
  return /<\/head>/i.test(html)
    ? String(html).replace(/<\/head>/i, css + "</head>")
    : css + html;
}

/* v81 preview hygiene: duplicate sections removed (keep first),
   saturated yellow never stands in for cream, footer uses the
   named palette (never plain black when colours were named). */
function dedupeSections(html) {
  const seen = new Set();
  return String(html || "").replace(
    /<section\b[^>]*>([\s\S]*?)<\/section>/gi, (block, inner) => {
      if (/<section\b/i.test(inner)) return block; // nested: leave
      const head = (inner.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i) || [])[1];
      const key = _visibleText(head || "").toLowerCase()
        .replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
      if (!key || key.length < 3) return block;
      if (seen.has(key)) return "";
      seen.add(key);
      return block;
    });
}
function fixPaletteDrift(html, named) {
  let out = String(html || "");
  const names = (named || []).map((c) => c.name);
  const cream = (named || []).find((c) => c.name === "cream");
  if (cream && !names.includes("yellow") && !names.includes("gold") &&
      !names.includes("mustard")) {
    // v82: ANY saturated yellow (hex or rgb) -> exact cream tint
    // #fff8e7. Cream is a pale tint, never mustard/yellow.
    out = out.replace(/#([0-9a-f]{6})\b/gi, (m, hex) => {
      const r = parseInt(hex.slice(0,2),16), g = parseInt(hex.slice(2,4),16),
            b = parseInt(hex.slice(4,6),16);
      return (r > 200 && g > 150 && b < 170 && r - b > 70 && g - b > 40)
        ? cream.hex : m;
    });
    out = out.replace(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/gi,
      (m, r, g, b) => (+r > 200 && +g > 150 && +b < 170 && r - b > 70)
        ? cream.hex : m);
    out = out.replace(/\bbackground(?:-color)?\s*:\s*yellow\b/gi,
      "background:" + cream.hex);
  }
  const primary = (named || []).find((c) => c.name !== "cream" &&
    c.name !== "white" && c.hex);
  if (cream) {
    // v82: footer ground returns to CREAM (blueprint), dark text —
    // never green/black/yellow. Inline + stylesheet rules forced.
    const ink = primary ? primary.hex : "#243126";
    out = out.replace(/<footer\b([^>]*)>/i, (m, attrs) => {
      const clean = String(attrs).replace(/\sstyle="[^"]*"/i, "");
      return `<footer${clean} style="background:${cream.hex};color:${ink};padding:28px 22px">`;
    });
    out = out.replace(/(footer[^{]*\{[^}]*?)background(?:-color)?\s*:\s*[^;}]+/gi,
      "$1background:" + cream.hex);
    if (!out.includes("data-briefready-cream-footer"))
      out = out.replace(/<\/head>/i,
        `<style data-briefready-cream-footer>footer{background:${cream.hex}!important;color:${ink}!important}footer *{color:${ink}!important}</style></head>`);
  } else if (primary) {
    out = out.replace(/<footer\b([^>]*)>/i, (m, attrs) => {
      const clean = String(attrs).replace(/\sstyle="[^"]*"/i, "");
      return `<footer${clean} style="background:${primary.hex};color:#fff;padding:28px 22px">`;
    });
    out = out.replace(/(footer[^{]*\{[^}]*?)background(?:-color)?\s*:\s*(?:#000(?:000)?|black|#111(?:111)?|#1a1a1a)\b/gi,
      "$1background:" + primary.hex);
  }
  return out;
}

function _humanizeVisible(html) {
  return String(html || "").split(/(<style[\s\S]*?<\/style>|<[^>]+>)/gi)
    .map((part) => part.startsWith("<") ? part : humanizeKeyText(part)).join("");
}

// BriefReady — AI-generated preview endpoint.
// The model designs a fresh preview page every run from the debriefed brief.
// Returns standalone HTML (no scripts); the frontend opens it in a new
// tab via a Blob URL after stripping scripts/handlers + injecting CSP.
//
// ALL attachments are used together as a labelled `images` array
// (up to 3 logo/product + 4 reference screenshots; legacy `logo`/
// `image` still accepted): the FIRST logo is embedded as the actual
// logo in the header, product images replace hero/gallery placeholders
// (PRODUCTn_DATA_URL), and reference screenshots have their section/
// block structure recreated with blank image boxes. Every
// colour named in the brief (brief.namedColours) must visibly appear —
// checked server-side, with a colour bar injected if the model dropped
// one (e.g. yellow). No invented offers, ever.
export const config = { maxDuration: 60 };

const ENDPOINT = "https://api.prod.adaptionlabs.ai/api/v1/responses";
const MODEL = process.env.ADAPTION_MODEL || "glm-5.3-flash";

// Preview architectures (v55): previews kept repeating the same rolling
// strap + plain white nav bar + uniform product-box grid. The frontend
// rotates an architecture id every debrief/redesign (seed hash picks one
// when none is sent); each direction fixes nav style, hero and product
// presentation together. A marquee/strap and a product grid are allowed
// ONLY when the brief or a reference actually asks for them.
const ARCHITECTURES = {
  "editorial": {
    name: "Editorial masthead + list rows",
    direction: "Newspaper/magazine masthead: brand centred in a serif face between thin rules, nav as a single centred row of small caps links under the masthead (no white bar box). Hero = large serif headline + standfirst + one wide image/placeholder band. Products/items = numbered editorial list rows (01, 02, 03…) with hairline dividers, name left, detail/price right — NOT boxes.",
  },
  "dark-immersive": {
    name: "Dark full-bleed + bands",
    direction: "Dark design: transparent nav overlaid on a full-bleed dark hero (brand + links in light text, no white bar). Hero fills the viewport width with oversized type. Products/items = alternating full-width bands (image side swaps each row), each band a different tint — NOT a card grid.",
  },
  "side-rail": {
    name: "Side-rail nav + stacked sections",
    direction: "Fixed left sidebar rail (brand at top, nav links stacked vertically, contact/CTA at the bottom of the rail); main content column offset to the right of the rail. Hero = compact intro block, not full-screen. Products/items = stacked wide rows inside the content column with thumbnail left, text right.",
  },
  "poster": {
    name: "Poster type + index list",
    direction: "Brutalist poster: slim accent-coloured top strip with brand left and one CTA right (not a white nav), then a huge multi-line headline filling the width, thick borders and hard shadows. Products/items = index/table list with bold row numbers, uppercase names and ruled lines — NOT rounded boxes.",
  },
  "boutique": {
    name: "Floating pill nav + alternating rows",
    direction: "Floating pill nav: a centred rounded-full bar with soft shadow floating over an airy centred hero (brand inside the pill). Generous whitespace, refined serif/sans pairing. Products/items = large alternating editorial rows (image left/text right, then swapped), one per row — NOT a grid.",
  },
  "catalogue": {
    name: "Coloured header + dense list",
    direction: "Catalogue: solid brand-colour header band (brand + search/CTA inside the band, category links in a second darker strip under it — no white nav). Compact hero strip, then dense product list rows: small square thumbnail, name + one-line detail, price/action at the right edge, tight dividers.",
  },
  "split": {
    name: "Split hero + zigzag",
    direction: "Split-screen hero: left half solid colour with headline + CTA, right half image/placeholder; minimal nav links overlaid top-right only (no full nav bar). Products/items = zigzag sections alternating colour panels and image panels down the page.",
  },
  "bottom-nav": {
    name: "Bottom nav + horizontal rail",
    direction: "App-like: slim top brand row (brand left, one action right), sticky bottom navigation bar with 4-5 labelled items. Hero = bold headline block with a large rounded image card. Products/items = horizontal scroll-snap rail of tall cards (overflow-x:auto) — a rail, not a wrapped grid.",
  },
};
const ARCHITECTURE_IDS = Object.keys(ARCHITECTURES);

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function pickArchitecture(brief, runSeed) {
  const wanted = String(brief?.architecture?.id || brief?.architectureId || "");
  const id = ARCHITECTURES[wanted]
    ? wanted
    : ARCHITECTURE_IDS[hashSeed(String(runSeed)) % ARCHITECTURE_IDS.length];
  return { id, ...ARCHITECTURES[id] };
}

function outputTextOf(data) {
  if (data?.output_text) return data.output_text;
  const parts = [];
  for (const item of data?.output || [])
    for (const c of item?.content || [])
      if (c?.type === "output_text" && c.text) parts.push(c.text);
  return parts.join("");
}

// Some models return entity-encoded markup (&lt;div&gt; instead of
// <div>) — that was the blank-preview bug. Decode before anything else,
// but only when encoded tags are present, so a normal document whose
// copy legitimately contains &amp; / &quot; is never mangled. Repeat
// for double-encoded (&amp;lt;) output; numeric entities included.
function decodeEntities(s) {
  if (!/&(?:amp;)*lt;|&(?:amp;)*#0*60;|&(?:amp;)*#x0*3c;/i.test(s)) return s;
  let out = s;
  for (let i = 0; i < 3; i++) {
    const next = out
      .replace(/&lt;|&#0*60;|&#x0*3c;/gi, "<")
      .replace(/&gt;|&#0*62;|&#x0*3e;/gi, ">")
      .replace(/&quot;|&#0*34;|&#x0*22;/gi, '"')
      .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
      .replace(/&amp;/gi, "&");
    if (next === out) break;
    out = next;
  }
  return out;
}

function sanitise(html) {
  let s = decodeEntities(String(html || ""))
    .replace(/^```(?:html)?\s*/i, "").replace(/\s*```$/, "").trim();
  const start = s.search(/<!doctype html|<html[\s>]/i);
  if (start > 0) s = s.slice(start);
  // No scripts, no event handlers, no external resources, no forms/iframes.
  // Forms are kept (a confirmed booking/contact form must exist in
  // the preview) but neutralised: no action/method, no handlers, no
  // javascript: URLs, no scripts/iframes/external resources.
  s = s.replace(/<script[\s\S]*?<\/script>/gi, "")
       .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
       .replace(/<form\b[^>]*>/gi, "<form>")
       .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
       .replace(/\s(?:href|src|action)\s*=\s*(["'])\s*javascript:[^"']*\1/gi, "")
       .replace(/<link[^>]*>/gi, "")
       .replace(/<img[^>]*src\s*=\s*["']https?:[^"']*["'][^>]*>/gi, "")
       .replace(/url\(\s*['"]?https?:[^)]*\)/gi, "none")
       .replace(/@import[^;]+;/gi, "");
  return s.slice(0, 90000);
}

const DATA_URL_RE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/;
function validDataUrl(v, maxLen) {
  const s = String(v || "");
  return DATA_URL_RE.test(s) && s.length <= maxLen ? s : null;
}

// Named colours from the frontend payload: [{name, hex}] — sanitised.
function namedColoursOf(brief) {
  // Payload colours PLUS every colour named in the brief text /
  // answers / design list — the frontend palette missed terracotta
  // (and sage/rust/sand...), so those silently vanished. Server
  // lexicon is the authority; payload hex wins when valid.
  const out = [];
  const push = (name, hex) => {
    const canon = String(name || "").toLowerCase().replace(/grey/, "gray").trim();
    if (canon && /^#[0-9a-f]{6}$/.test(hex) &&
        !out.some((o) => o.name === canon) && out.length < 12)
      out.push({ name: canon, hex });
  };
  const answersText = brief?.clientAnswers && typeof brief.clientAnswers === "object"
    ? Object.values(brief.clientAnswers).join(" ") : "";
  const designText = (brief?.design?.colours || [])
    .map((c) => typeof c === "string" ? c : c?.name || "").join(" ");
  const title = String(brief?.known?.title || brief?.business?.name || "");
  const briefText = String(brief?.originalBrief || brief?.originalText || "");
  const titleAt = title ? briefText.indexOf(title) : -1;
  const det = coloursNamedIn(briefText + " " + answersText + " " + designText,
      titleAt === -1 ? null : [titleAt, titleAt + title.length]);
  const detNames = new Set(det.map((c) => c.name));
  const list = Array.isArray(brief?.namedColours) ? brief.namedColours : [];
  for (const c of list.slice(0, 12)) {
    const name = String(c?.name || "").toLowerCase().replace(/[^a-z #]/g, "").trim();
    let hex = String(c?.hex || "").toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(hex)) hex = "#" + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
    // v75: payload colours are not trusted blindly — "olive" sent
    // because the business is Olive Table must not become a palette
    // colour. Keep a payload colour only if the guarded scan of the
    // brief/answers finds it, or it is a bare hex the client gave.
    if (!detNames.has(name) && !name.startsWith("#")) continue;
    push(name, /^#[0-9a-f]{6}$/.test(hex) ? hex : COLOUR_DEFS[name]);
  }
  for (const c of det) push(c.name, c.hex);
  return out;
}

function hexToHsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return { h, s, l };
}

const NEUTRAL = new Set(["white", "black", "gray", "grey", "silver", "charcoal",
  "cream", "ivory", "beige"]);

// Which named colours are truly absent from the design? Loose check:
// exact hex, CSS colour word, or any hex in the same hue family
// (a model's #ffeb00 counts as yellow; a blue-pink gradient does not).
function missingColours(html, named) {
  if (!named.length) return [];
  const clean = html.replace(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/g, " ");
  const lower = clean.toLowerCase();
  const hexes = [...lower.matchAll(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/g)].map((m) => {
    let hx = m[0];
    if (hx.length === 4) hx = "#" + hx[1] + hx[1] + hx[2] + hx[2] + hx[3] + hx[3];
    return hx;
  });
  const hsls = hexes.map(hexToHsl);
  for (const m of lower.matchAll(/rgba?\(\s*(\d{1,3})[,\s]+(\d{1,3})[,\s]+(\d{1,3})/g)) {
    const hx = "#" + [m[1], m[2], m[3]]
      .map((n) => Math.min(255, +n).toString(16).padStart(2, "0")).join("");
    hexes.push(hx); hsls.push(hexToHsl(hx));
  }
  return named.filter((c) => {
    if (lower.includes(c.hex)) return false;
    // Naming the colour in copy ("terracotta vibes") is NOT using it:
    // only an actual hex/rgb in the same hue family counts.
    const target = hexToHsl(c.hex);
    const present = hsls.some((x) => {
      if (NEUTRAL.has(c.name))
        return x.s <= 0.45 && Math.abs(x.l - target.l) <= 0.28;
      if (x.s < 0.22 || x.l < 0.12 || x.l > 0.93) return false;
      const dh = Math.min(Math.abs(x.h - target.h), 360 - Math.abs(x.h - target.h));
      return dh <= 28;
    });
    return !present;
  });
}

// Guarantee the actual images are in the design: swap the
// LOGO_DATA_URL / LOGOn_DATA_URL / PRODUCTn_DATA_URL placeholders;
// if the model forgot the first logo, inject it at the top of the
// header/nav/body; if it forgot product images, inject a gallery
// strip of them before the footer. A dashed [logo:?] box never
// survives when a real logo was attached, and attached products
// never stay blank placeholders.
function embedImages(html, logos, products) {
  let out = html;
  logos.forEach((logo, idx) => {
    out = out.replaceAll(idx === 0 ? "LOGO_DATA_URL" : `LOGO${idx + 1}_DATA_URL`, logo);
    if (idx === 0) out = out.replaceAll("LOGO1_DATA_URL", logo);
  });
  products.forEach((prod, idx) => {
    out = out.replaceAll(`PRODUCT${idx + 1}_DATA_URL`, prod);
  });
  out = out.replace(/\[logo:\?\]/gi, logos.length ? "" : "[logo:?]");
  // Any placeholder the model invented beyond the attached count goes.
  out = out.replace(/(?:LOGO|PRODUCT)\d*_DATA_URL/g, "");
  if (logos.length && !out.includes(logos[0])) {
    const img = `<div style="padding:14px 20px 4px"><img src="${logos[0]}" alt="logo" style="height:46px;width:auto;max-width:180px;object-fit:contain;display:block"></div>`;
    if (/<header[\s>]/i.test(out)) out = out.replace(/(<header[^>]*>)/i, `$1${img}`);
    else if (/<nav[\s>]/i.test(out)) out = out.replace(/(<nav[^>]*>)/i, `$1${img}`);
    else out = out.replace(/(<body[^>]*>)/i, `$1${img}`);
  }
  const missingProducts = products.filter((prod) => !out.includes(prod));
  if (missingProducts.length) {
    const strip = `<section style="padding:28px 20px"><div style="display:flex;flex-wrap:wrap;gap:14px">` +
      missingProducts.map((prod, idx) =>
        `<img src="${prod}" alt="product image ${idx + 1}" style="flex:1 1 180px;max-width:320px;height:220px;object-fit:cover;border-radius:14px;display:block">`
      ).join("") + `</div></section>`;
    if (/<footer[\s>]/i.test(out)) out = out.replace(/(<footer[^>]*>)/i, `${strip}$1`);
    else out = out.replace(/(<\/body>)/i, `${strip}$1`);
  }
  return out;
}

// Guarantee every named colour visibly appears: if the model dropped
// one (the missing-yellow bug), a slim colour bar in the dropped
// colours goes across the very top of the page.
function ensureColours(html, named) {
  const missing = missingColours(html, named);
  if (!missing.length) return { html, injected: [] };
  const bar = `<div aria-hidden="true" style="display:flex;height:10px">` +
    missing.map((c) => `<span style="flex:1;background:${c.hex}"></span>`).join("") +
    `</div>`;
  const out = /<body[\s>]/i.test(html)
    ? html.replace(/(<body[^>]*>)/i, `$1${bar}`) : bar + html;
  return { html: out, injected: missing.map((c) => c.name) };
}


// v57 abuse guard: per-IP rate limit + daily cap + origin check (in-memory,
// resets on cold start — enough to stop scripted credit drain on a demo link).
const _hits=new Map(); let _day="",_dayCount=0;
function guard(req,res,limit=20,daily=5000){
  const origin=String(req.headers.origin||req.headers.referer||"");
  const host=String(req.headers.host||"");
  if(origin && host && !origin.includes(host) && !/localhost|127\.0\.0\.1/.test(origin))
    {res.status(403).json({error:"Cross-origin calls not allowed"});return false;}
  const ip=String(req.headers["x-forwarded-for"]||req.socket?.remoteAddress||"unknown").split(",")[0].trim();
  const now=Date.now(), today=new Date().toISOString().slice(0,10);
  if(today!==_day){_day=today;_dayCount=0;}
  const arr=(_hits.get(ip)||[]).filter(t=>now-t<60000); arr.push(now); _hits.set(ip,arr);
  if(arr.length>limit){res.status(429).json({error:"Too many requests — wait a minute"});return false;}
  if(++_dayCount>daily){res.status(429).json({error:"Daily demo limit reached — try tomorrow"});return false;}
  return true;
}



// v70/v71 SVG quality score: live v69 previews had faint outline-only
// SVGs; v70 hard-rejected weak art and live v70 then failed preview
// entirely when every model was weak. v71: bold art (>=2 SVGs, >=8
// shapes, solid fills, full-bleed bg) wins immediately; weak art is
// held as best-available fallback during a short grace window for a
// bolder model, then returned — weak art NEVER fails the preview.
function svgQuality(html){
  const svgs=[...String(html).matchAll(/<svg[\s\S]*?<\/svg>/gi)].map(m=>m[0]);
  const report=svgs.map(svg=>{
    const shapes=(svg.match(/<(path|rect|circle|ellipse|polygon|polyline|line)\b/gi)||[]).length;
    const fills=[...svg.matchAll(/fill\s*=\s*"([^"]+)"/gi)].map(m=>m[1].toLowerCase());
    const solid=fills.filter(f=>f!=="none"&&!/transparent/.test(f)).length;
    const opacities=[...svg.matchAll(/(?:fill-)?opacity\s*=\s*"([0-9.]+)"/gi)].map(m=>parseFloat(m[1]));
    const faint=opacities.filter(o=>o<0.5).length;
    const hasBg=/<rect[^>]*width\s*=\s*"(?:100%|800|1000)"/i.test(svg)||/<rect[^>]*x\s*=\s*"0"[^>]*y\s*=\s*"0"/i.test(svg);
    return {shapes,solid,faint,hasBg,ok:shapes>=8&&solid>=5&&faint<=Math.max(2,shapes/4)&&hasBg};
  });
  return {count:svgs.length, good:report.filter(r=>r.ok).length, report};
}
// v70 deterministic all-instances text edit: "change ADD TO CART to
// ORDER NOW" must change EVERY matching button, not just the first
// (live v69 changed 1 of 2). Parse A->B rename instructions and apply
// replaceAll on visible text after the model edit, unless the user
// scoped it to one instance (first/only/hero/top...).
function parseRename(instruction){
  const t=String(instruction||"").trim();
  if(/\b(first|only|second|third|last|hero|top|main|single|one)\b/i.test(t)
     && !/\ball\b/i.test(t)) return null;
  let m=t.match(/["“'](.+?)["”']\s*(?:->|→|to)\s*["“'](.+?)["”']/)
      || t.match(/(?:change|replace|rename)\s+(?:the\s+)?(.+)\s+(?:button|label)\s+(?:text\s+)?(?:to|into|as)\s+(.+?)\.?$/i)
      || t.match(/(?:change|replace|rename|make)\s+(?:the\s+)?["“']?(.+?)["”']?\s+(?:text\s+)?(?:to|into|as)\s+["“']?(.+?)["”']?\.?$/i);
  if(!m) return null;
  let from=m[1].trim().replace(/\s+(button|text|label)$/i,"").trim();
  let to=m[2].trim().replace(/\s+(button|text|label)$/i,"").trim();
  if(from.length<2||to.length<1||from.length>60||to.length>60) return null;
  if(/^(the|a|an|it|this|that)$/i.test(from)) return null;
  return {from,to};
}
function applyRenameAll(html, rename){
  if(!rename) return {html, replaced:0};
  const esc=rename.from.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const re=new RegExp(esc,"gi");
  let replaced=0;
  // Visible text only: skip <style> blocks and tag interiors.
  const out=String(html).split(/(<style[\s\S]*?<\/style>|<[^>]+>)/gi).map(part=>{
    if(part.startsWith("<")) return part;
    return part.replace(re,()=>{replaced++;return rename.to;});
  }).join("");
  return {html:out, replaced};
}

// ---- v69 single-element edit mode -------------------------------------
// Same preview, ONE element changed. Embedded data: images are swapped
// for tokens before the model sees the document (they would blow the
// context) and restored after; a result that drops a token, loses the
// body, or diffs too far from the original (a redesign in disguise)
// is rejected so another model in the race can win — or the edit
// fails honestly and the user's preview stays untouched.
function extractDataImages(html){
  const images=[];
  const out=String(html).replace(/data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g,(m)=>{
    const token=`__BRIEFREADY_IMG_${images.length}__`;
    images.push(m); return token;
  });
  return {html:out, images};
}
function restoreDataImages(html, images){
  let out=String(html);
  images.forEach((img,i)=>{ out=out.split(`__BRIEFREADY_IMG_${i}__`).join(img); });
  return out;
}
function diffTokens(html){
  return String(html).toLowerCase()
    .replace(/__briefready_img_\d+__/g," img ")
    .match(/<[^>]+>|[a-z0-9₹%]+/g) || [];
}
function multisetDice(a,b){
  if(!a.length && !b.length) return 1;
  const counts=new Map();
  a.forEach(t=>counts.set(t,(counts.get(t)||0)+1));
  let common=0;
  b.forEach(t=>{ const c=counts.get(t)||0; if(c>0){common++; counts.set(t,c-1);} });
  return (2*common)/(a.length+b.length);
}
function editDiffStats(before, after){
  const sim=multisetDice(diffTokens(before), diffTokens(after));
  const tagsBefore=String(before).toLowerCase().match(/<\/?[a-z][a-z0-9-]*/g)||[];
  const tagsAfter=String(after).toLowerCase().match(/<\/?[a-z][a-z0-9-]*/g)||[];
  const tagSim=multisetDice(tagsBefore, tagsAfter);
  const lenRatio=after.length/Math.max(1,before.length);
  return {similarity:sim, tagSimilarity:tagSim, lenRatio};
}
async function handlePreviewEdit(req,res,key){
  const instruction=String(req.body?.editInstruction||"").trim().slice(0,500);
  if(instruction.length<3)
    return res.status(400).json({error:"Describe the one change first — e.g. “make the hero heading gold”."});
  if(isGibberish(instruction))
    return res.status(400).json({error:"That edit instruction looks like gibberish — describe one element change in plain words.",code:"gibberish"});
  const rawCurrent=String(req.body?.currentHtml||"");
  if(rawCurrent.length>120000)
    return res.status(400).json({error:"Preview is too large to edit — press Redesign for a fresh, smaller design."});
  const current=sanitise(rawCurrent);
  if(!/<body[\s>]/i.test(current) || current.length<400)
    return res.status(400).json({error:"No valid preview to edit — debrief first and wait for Preview is ready."});
  const {html:tokenised, images}=extractDataImages(current);
  if(tokenised.length>40000)
    return res.status(400).json({error:"Preview is too large to edit — press Redesign for a fresh, smaller design."});
  const briefText=String(req.body?.brief?.originalBrief||"").slice(0,1000);
  const instructions=`You are BriefReady's preview editor. The user has an AI-designed preview page (full HTML below) and wants ONE specific element changed. Return the SAME document with ONLY that change applied.

EDIT REQUEST (apply exactly this, nothing else): ${instruction}
${briefText?`Original client brief (context only): ${briefText}\n`:""}
HARD RULES:
- Same design: identical layout, sections, order, colours, fonts, spacing, class names and copy everywhere EXCEPT the one element the request names.
- Do NOT redesign, restyle, reorder, add or remove sections, or "improve" anything unasked. A different-looking page is a failure.
- If the request names a colour/text/size/position, change only that property of that element (inline style or its existing CSS rule).
- If the request renames/changes text or a repeated element (e.g. every "ADD TO CART" button), apply it to EVERY matching instance in the document, unless the request scopes it to one (first/only/hero/top). Changing only the first of several identical buttons is a failure.
- If the named element is ambiguous and not repeated, pick the single closest matching element and change only it.
- Keep every __BRIEFREADY_IMG_n__ token exactly where it is (they are the client's real logo/product images).
- Keep the dashed "Preview from confirmed details only" strip and all to-be-confirmed placeholders unless the request explicitly targets them.
- No JavaScript, no external resources. Return ONLY the complete HTML document, no markdown fences, no explanation.`;
  const input="Current preview HTML:\n"+tokenised;
  const models=["gemma-4-26b-a4b-it","deepseek-v4.1-flash-1017",MODEL,"qwen4-35b-a3b"];
  const controllers=models.map(()=>new AbortController());
  const maxTokens=Math.min(8000, Math.max(3000, Math.ceil(tokenised.length/2.6)));
  const attempt=async(model,i)=>{
    const timer=setTimeout(()=>controllers[i].abort(),50000);
    try{
      const r=await fetch(ENDPOINT,{method:"POST",signal:controllers[i].signal,
        headers:{"Content-Type":"application/json",Authorization:`Bearer ${key.trim()}`},
        body:JSON.stringify({model,instructions,input,temperature:0.2,max_output_tokens:maxTokens,store:false})});
      const body=await r.json().catch(()=>({}));
      if(!r.ok) throw new Error(body?.error?.message||`HTTP ${r.status}`);
      let html=sanitise(outputTextOf(body));
      const visible=html.replace(/<style[\s\S]*?<\/style>/gi," ")
        .replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
      if(!/<body[\s>]/i.test(html)||visible.length<=50||html.length<400)
        throw new Error(`${model}: invalid edited preview`);
      for(let n=0;n<images.length;n++)
        if(!html.includes(`__BRIEFREADY_IMG_${n}__`))
          throw new Error(`${model}: dropped an attached image`);
      const stats=editDiffStats(tokenised, html);
      if(stats.similarity<0.72||stats.tagSimilarity<0.75||stats.lenRatio<0.6||stats.lenRatio>1.6)
        throw new Error(`${model}: changed too much (${Math.round(stats.similarity*100)}% same) — rejected, preview unchanged`);
      html=_humanizeVisible(html);
      const rename=parseRename(instruction);
      const renamed=applyRenameAll(html, rename);
      html=ensureCreamHero(fixPaletteDrift(dedupeSections(stripInternalFacts(restoreDataImages(renamed.html, images), null)), coloursNamedIn(briefText)), coloursNamedIn(briefText));
      const usage=body.usage||{};
      return {html, meta:{mode:"edit", editInstruction:instruction,
        diffSimilarity:Math.round(stats.similarity*1000)/1000,
        tagSimilarity:Math.round(stats.tagSimilarity*1000)/1000,
        renamedInstances:renamed.replaced,
        }};
    }finally{clearTimeout(timer);}
  };
  try{
    const winner=await Promise.any(models.map(attempt));
    controllers.forEach(c=>c.abort());
    return res.status(200).json(winner);
  }catch(err){
    const detail=(err?.errors||[]).map(e=>String(e?.message||e)).join(" | ").slice(0,400);
    return res.status(502).json({error:"AI preview edit failed — your preview is unchanged",detail});
  }
}

export default async function handler(req, res) {
  if(req.method==="POST" && !guard(req,res,20)) return;
  res.setHeader("Cache-Control", "no-store");
  const key = process.env.ADAPTION_API_KEY;
  if (req.method === "GET") {
    return res.status(key ? 200 : 503).json({ ok: Boolean(key), keyConfigured: Boolean(key) });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!key) return res.status(503).json({ ok: false, keyConfigured: false, error: "ADAPTION_API_KEY not set on server" });

  if (req.body?.mode === "edit") return handlePreviewEdit(req, res, key);
  const brief = req.body?.brief || {};
  const _bt=String(brief.originalBrief||brief.originalText||brief.text||brief.prompt||"");
  const _hasConfirmed=(Array.isArray(brief.confirmed)&&brief.confirmed.length>0)||
    (brief.known&&Object.values(brief.known).some(v=>String(v||"").trim()))||
    (brief.clientAnswers&&Object.values(brief.clientAnswers).some(v=>String(v||"").trim()));
  if(_bt && (isGibberish(_bt) || (!hasBriefSignal(_bt) && !_hasConfirmed)))
    return res.status(400).json({error:"Please use a proper prompt / client message — paste what the client actually wants built (business, purpose, pages, colours, budget…), not random letters. Nothing was sent to the AI.",code:"gibberish",gibberish:true});
  const runSeed = String(req.body?.runSeed || Math.random()).slice(0, 64);
  // ALL attachments, together, labelled by role (logo|product|reference):
  // up to 3 logo/product + 4 reference screenshots. The labelled array
  // wins; legacy `image`/`logo` fields are only a fallback so nothing
  // is ever double-sent or dropped.
  const images = [];
  if (Array.isArray(req.body?.images) && req.body.images.length) {
    for (const item of req.body.images) {
      const role = ["logo", "product", "reference"].includes(item?.role)
        ? item.role : null;
      const dataUrl = validDataUrl(item?.dataUrl || item?.image || item?.url, 600_000);
      if (!role || !dataUrl)
        return res.status(400).json({ error: "Invalid attached image (role or data URL)" });
      images.push({ role, dataUrl,
        name: String(item?.name || role + " image").slice(0, 80) });
    }
  } else {
    const legacyImage = validDataUrl(req.body?.image, 4_000_000);
    const legacyLogo = validDataUrl(req.body?.logo, 1_000_000);
    const legacyRole = String(req.body?.imageRole || brief.imageRole || "reference");
    if (legacyLogo) images.push({ role: "logo", name: "logo", dataUrl: legacyLogo });
    if (legacyImage)
      images.push({ role: legacyRole === "product" ? "product" : "reference",
                    name: "attached image", dataUrl: legacyImage });
  }
  const logos = images.filter((i) => i.role === "logo").map((i) => i.dataUrl);
  const products = images.filter((i) => i.role === "product").map((i) => i.dataUrl);
  const references = images.filter((i) => i.role === "reference");
  if (logos.length + products.length > 3)
    return res.status(400).json({ error: "Too many logo/product images (max 3)" });
  if (references.length > 4)
    return res.status(400).json({ error: "Too many reference screenshots (max 4)" });
  if (images.reduce((sum, i) => sum + i.dataUrl.length, 0) > 2_200_000)
    return res.status(400).json({ error: "Attached images too large together — remove one or shrink them" });
  const logo = logos[0] || null;
  const named = namedColoursOf(brief);
  const colourList = named.map((c) => `${c.name} (${c.hex})`).join(", ");
  const checklist = previewChecklist(brief);
  const architecture = pickArchitecture(brief, runSeed);
  // A rolling strap / product grid only when actually asked for — in the
  // brief text, the frontend's marqueeAsked flag, reference tags, or a
  // fetched reference pattern. Otherwise both are banned defaults.
  const briefText = JSON.stringify(brief).toLowerCase();
  const marqueeAsked = brief?.marqueeAsked === true ||
    /marquee|rolling text|scrolling text|ticker/.test(
      String(brief?.originalBrief || "").toLowerCase()) ||
    /"rolling-text"/.test(briefText);
  // v68 AI-images: Adaption hosted models output TEXT only (image is an
  // input modality; no image-generation model/endpoint exists — verified
  // docs.adaptionlabs.ai/inference-stacks/models 2026-12-25). So when the
  // brief asks for AI-generated images, the Adaption preview model itself
  // draws the imagery as rich inline SVG illustration. Adaption-only, no
  // external image service, no extra credits beyond the preview call.
  const aiImagesAsked = /ai[- ]generated|generate[^.]{0,40}(image|photo|picture)|ai (images?|photos?|pictures?|art)|images? (yourself|for the|of people)|people(s)? (as )?background|background image/.test(
    String(brief?.originalBrief || "").toLowerCase());
  const gridAsked = references.length > 0 ||
    /\bgrid\b|category blocks|product blocks/.test(
      String(brief?.originalBrief || "").toLowerCase());

  const instructions = `You are BriefReady's preview designer. Design ONE fresh website preview page as a single self-contained HTML document with inline <style> only. NO JavaScript, NO external fonts/images/links. Subtle CSS animation is allowed.

ARCHITECTURE THIS RUN (mandatory — this is what makes this run structurally different): ${architecture.name}. ${architecture.direction}
BANNED DEFAULTS (previews kept repeating these — a design using them fails):
- ${marqueeAsked
  ? "A rolling strap/marquee is allowed ONLY because the brief/reference asked for it; keep it to one strip."
  : "NO rolling strap, marquee, ticker or scrolling-text bar anywhere — the brief never asked for one."}
- NO plain white top nav bar (white strip, logo left, links right) unless the architecture above explicitly describes a light masthead/pill — the nav must match the architecture.
- ${gridAsked
  ? "A product/category block grid is allowed for the reference/brief-asked section only; every other section follows the architecture's presentation."
  : "NO uniform grid of identical product boxes/cards — present products/items exactly as the architecture says (list rows, bands, rail, zigzag…)."}
- Never combine strap + white nav + product grid together.

COMPLETENESS CHECKLIST (mandatory — a design missing any item fails):
- Navigation (in the architecture's nav style): CONFIRMED PAGES are ${checklist.navLabels.length ? checklist.navLabels.join(", ") : "NONE stated"} — ${checklist.navLabels.length ? "a visible link for EVERY one of those, and NO other page link" : "so the nav is brand/title plus the CTA only, with NO page links at all"}. Sections listed below are page sections, NOT nav items, unless the same name is also a confirmed page above (a Booking/enquiry section never creates a Booking nav link).
- Hero with an <h1>${checklist.title ? ` naming ${checklist.title}` : ""} and the primary call to action${checklist.cta ? ` as a real button/link labelled "${checklist.cta}"` : ""} (also repeat the CTA in its section).
- A full section for EVERY confirmed section/page: ${checklist.sections.length ? checklist.sections.join(", ") : "every confirmed item below"} — heading text must match the label.
- Every confirmed item visibly covered: ${checklist.confirmed.length ? checklist.confirmed.slice(0, 14).join(" | ") : "see brief JSON"}.
${checklist.formRequired ? `- A real form (${checklist.formKind}) built as <div role="form"> with labelled <input>/<textarea> fields (name, phone${checklist.formKind === "booking" ? ", date, guests" : ", message"}) and a button${checklist.cta ? ` labelled "${checklist.cta}"` : ""}. Use role="form", NOT a <form> tag (the preview sanitiser strips <form> elements); no JavaScript.` : "- No form was confirmed — do not invent one."}
- Footer. Complete document ending </body></html> — never stop mid-section or mid-tag; if space is tight, shorten copy/CSS, never drop a checklist item.
- Human words only in visible copy: never raw keys like primaryGoal, site-type, hero-centre or clientAnswers.

Grounding rules (strict):
- Use ONLY facts from the brief JSON. Unknown title = "[Title?]". Never invent business name, prices (use "₹ ?"), products, menu items, hours, phone, claims, discounts or offers (no "70% OFF", "free shipping" unless the brief says so — use dashed placeholders like "offer to be confirmed" instead, including inside a marquee).
- NO INVENTED CONTENT (checked deterministically, invented designs lose): navigation links ONLY for the confirmed pages listed above${checklist.cta ? ` plus the one CTA button "${checklist.cta}"` : ""} — no extra Booking/Shop/Gallery nav item, in header, side rail, bottom nav or footer, as link, button or list item. NO invented tagline/slogan/hero subhead claim ("Serving quality...", "fresh & delicious", "made with love", "your trusted...", "taste the difference") unless those exact claim words are in the brief — the hero subhead restates confirmed facts only (confirmed sections, colours, purpose) or reads "Details to be confirmed". No category upgrade ("Fine Dining", "luxury", "gourmet", "premium") unless the brief says it. No named dishes/products/menu items unless the brief names them — use "Menu item to be confirmed" placeholders. No geography beyond the place the brief states (a city is not its state/country — do not add the state or "India"). Footer: NO copyright year (no "© 2027") unless the brief states one. NEVER show project-management facts anywhere in the preview — no deadline, launch/delivery date, budget or project cost, in the footer or anywhere else, even if the brief states them; they are not website content. No ratings, customer counts, "since YYYY", opening hours, phone or email unless stated — dashed "to be confirmed" placeholders instead.
${named.length
  ? `- COLOURS — EVERY named colour must visibly appear: ${colourList}.${named.some((c) => c.name === "cream") ? " CREAM HERO: cream is the hero ground — the hero section background IS the cream hex above (warm cream, not white, not yellow), with dark text on it." : ""} Give EACH one a real visible role (nav band/rail, hero, section bands, list-row accents/borders, buttons, footer) — not just a hairline. Before finishing, check them off one by one: ${named.map((c) => c.name).join(" ✓, ")} ✓. A design missing any of them (e.g. no yellow) is a failure. Use only these colours and their tints/shades, plus neutral white/grey/black for text and surfaces.`
  : `- Colours: none named in the brief — neutral grey/white with a dashed "colours to be confirmed" note.`}
- Rejected features must NOT appear. Unclear features appear only as dashed "to be confirmed" placeholders.
- If the brief says images blank/later, use dotted blank placeholder areas labelled "image to come" — a full grid of empty blocks is exactly right, do not skip the blocks.
${aiImagesAsked
  ? `- AI IMAGES ASKED: the client explicitly wants AI-generated images. You cannot emit photos, so DRAW the imagery yourself as BOLD inline SVG illustration (this is the AI-generated image). HARD REQUIREMENTS — faint outline art FAILS: (1) hero = a full-bleed scene filling its whole area: solid background <rect x="0" y="0" width="800" height="500"> with a rich gradient, large glowing shapes, and if people were asked, big elegant human silhouettes in motion (solid dark shapes, heads/torsos/limbs readable at a glance); (2) one product illustration per product/item, RECOGNIZABLE instantly (a sneaker = chunky sole band, toe box, heel counter, tongue, 4+ lace lines, side accent stripe, ground shadow ellipse — drawn large, subject filling 70-85% of the viewBox, never a tiny icon floating in empty space), each a different colourway; (3) every SVG: viewBox="0 0 800 500", preserveAspectRatio="xMidYMid slice", style="width:100%;height:100%;display:block", AT LEAST 12 drawing shapes (path/rect/circle/ellipse/polygon), SOLID fills (fill-opacity 0.85-1; opacity below 0.5 only for 1-2 glow layers), strokes stroke-width>=4 where used, container min-height 320px hero / 220px product so art fills the area. NO outline-only line art, NO pale grey shapes on white, NO "[AI generated image to come]" text, NO empty dotted boxes where an AI image was asked. Under the hero add a tiny caption: "AI-generated illustration by Adaption — illustrative, final photos to be confirmed". Invented product names/prices still banned unless brief asked you to generate data; prices stay "₹ ?" unless brief gave them.`
  : ``}
${logos.length
  ? `- LOGO ATTACHED (${logos.length}): the client's actual logo image(s) are attached (labelled below). You MUST put <img src="LOGO_DATA_URL" alt="logo" style="height:44px;width:auto;max-width:170px;object-fit:contain"> in the header/nav (exact placeholder text LOGO_DATA_URL — the server swaps in the FIRST real logo).${logos.length > 1 ? " Further logos are alternates: LOGO2_DATA_URL / LOGO3_DATA_URL, footer/about only." : ""} Never draw a dashed "[logo:?]" box when a logo is attached.`
  : `- No logo attached: unknown logo = a dashed box "[logo:?]".`}
${products.length
  ? `- PRODUCT IMAGES ATTACHED (${products.length}): the client's actual product image(s) are attached (labelled below). You MUST place every one with <img src="PRODUCT1_DATA_URL" alt="product">, PRODUCT2_DATA_URL, PRODUCT3_DATA_URL as applicable (exact placeholders — the server swaps in the real images): first product as the hero/central picture, the rest in the gallery/product cards, sized with object-fit:cover. Attached products replace blank placeholders even if the brief said other images come later; blocks without an attached product stay blank dotted boxes. Design around the actual products shown.`
  : `- No product images attached.`}
${references.length
  ? `- REFERENCE SCREENSHOTS ATTACHED (${references.length}): recreate their section STRUCTURE in the preview as combined inspiration — e.g. if they show a grid of category/product blocks, build that grid: each block = blank dotted image box on top (or an attached product image), category label under it, a dashed placeholder offer/price line (never copy its % OFF text), and "Shop Now". Use up to 8–12 compact blocks so it reads like the references. Structure and rhythm only — never copy their photos, brands, product names or offer text.`
  : `- No reference screenshot attached.`}
${marqueeAsked
  ? "- The brief/reference asked for a moving horizontal bar/marquee: build ONE with CSS @keyframes translating a repeated strip endlessly; its words come only from the brief (categories/features it names) or dashed placeholders — no invented offers."
  : "- No marquee/rolling strap (see banned defaults)."}
- Run seed ${runSeed}: within the architecture above, vary typography scale, spacing, alignment, corner shapes and section order so no two runs look alike. Same brief, fresh design each run — but the architecture's nav, hero and product presentation are fixed for this run. Structure the client explicitly asked for (logo in the architecture's nav, reference blocks, named colours${marqueeAsked ? ", the marquee" : ""}) is NOT optional variation — always include it.
- Include the architecture's nav, its hero, main content sections matching confirmed type/features, and a footer with placeholders.
- Make it genuinely beautiful: strong hierarchy, generous spacing, refined type (system serif/sans stacks), subtle borders/shadows. Responsive-ish, max-width container.
- Add a small dashed strip at top: "Preview from confirmed details only — dashed = to be confirmed".
Keep CSS concise with short class names and repeated blocks compact, but completeness beats brevity: use up to ~${aiImagesAsked ? '30,000' : '24,000'} characters so EVERY checklist item, logo, product image, named colour and reference block is fully present and the document closes properly. Truncating a section to save space is a failure.
Return ONLY the HTML document, no markdown fences, no explanation.`;

  // Label every attached image so the model knows which is a logo,
  // which are products, and which are reference screenshots — all in
  // one request, none replacing another.
  // Curated brief for the model: completeness facts first, nothing
  // truncated mid-JSON (the old 6000-char slice cut confirmed items
  // and answers off the end of large payloads).
  const briefForModel = {
    originalBrief: String(brief.originalBrief || "").slice(0, 4000),
    title: checklist.title,
    /* v80: known.date/budget never reach the preview model. */
    known: (() => { const k = { ...(brief.known || {}) };
      delete k.date; delete k.budget; delete k.deadline; return k; })(),
    business: brief.business || null, purpose: brief.purpose || null,
    pages: brief.pages || null, sectionOrder: brief.sectionOrder || null,
    confirmedPages: checklist.confirmedPages, navLabels: checklist.navLabels,
    sections: checklist.sections,
    confirmed: checklist.confirmed, unclear: brief.unclear || [],
    rejectedFeatures: brief.rejectedFeatures || [],
    namedColours: named, primaryCta: checklist.cta,
    formRequired: checklist.formRequired, formKind: checklist.formKind,
    clientAnswers: brief.clientAnswers || {},
    focusPoints: brief.focusPoints || [],
    architecture: brief.architecture || null,
    references: (brief.references || []).slice(0, 4),
  };
  const briefJson = JSON.stringify(briefForModel).slice(0, 14000);
  const content = [
    { type: "input_text", text: "Brief JSON:\n" + briefJson },
  ];
  let productNo = 0, logoNo = 0, referenceNo = 0;
  images.forEach((im, idx) => {
    let label;
    if (im.role === "logo") {
      logoNo++;
      label = `Attached image ${idx + 1} of ${images.length} — LOGO ${logoNo} (“${im.name}”)` +
        (logoNo === 1
          ? `: the client's actual logo. Embed it in the header with <img src="LOGO_DATA_URL" alt="logo"> (exact placeholder; server swaps in this logo):`
          : `: alternate logo. Only use <img src="LOGO${logoNo}_DATA_URL" alt="logo"> in footer/about if it fits:`);
    } else if (im.role === "product") {
      productNo++;
      label = `Attached image ${idx + 1} of ${images.length} — PRODUCT ${productNo} (“${im.name}”): ` +
        `the client's actual product image. Place it with <img src="PRODUCT${productNo}_DATA_URL" alt="product"> ` +
        (productNo === 1 ? "(hero/central picture):" : "(gallery/product card):");
    } else {
      referenceNo++;
      label = `Attached image ${idx + 1} of ${images.length} — REFERENCE SCREENSHOT ${referenceNo} of ${references.length} (“${im.name}”): ` +
        `recreate this section/block structure with blank image boxes (structure only, no copied photos/brands/offers):`;
    }
    content.push({ type: "input_text", text: label });
    content.push({ type: "input_image", image_url: im.dataUrl });
  });
  const input = content.length > 1
    ? [{ role: "user", content }]
    : "Brief JSON:\n" + briefJson;

  const models = ["gemma-4-26b-a4b-it", "deepseek-v4.1-flash-1017", MODEL, "qwen4-35b-a3b"];
  // Race every model in parallel; first valid preview wins (credits are
  // plentiful, reliability is not). Losers are aborted.
  const controllers = models.map(() => new AbortController());
  const attempt = async (model, i) => {
    const timer = setTimeout(() => controllers[i].abort(), 50000);
    try {
      const r = await fetch(ENDPOINT, {
        method: "POST", signal: controllers[i].signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key.trim()}` },
        body: JSON.stringify({ model, instructions, input, temperature: 0.7, max_output_tokens: aiImagesAsked ? 6500 : 5200, store: false }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body?.error?.message || `HTTP ${r.status}`);
      let html = sanitise(outputTextOf(body));
      // A blank/invalid design must not win the race: require a <body>
      // with real visible text, else this model loses and another wins.
      const visible = html
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (!/<body[\s>]/i.test(html) || visible.length <= 50 || html.length < 250)
        throw new Error(`${model}: invalid preview`);
      // Deterministic guarantees on the winning design: the actual
      // logo in the header, and every named colour visibly present.
      const svgQ = aiImagesAsked ? svgQuality(html) : null;
      html = _humanizeVisible(html);
      // v75: invented content is repaired to placeholders, and the
      // candidate is scored down / held for a cleaner model.
      const invented = inventedContent(html, checklist);
      const inventedRepair = repairInvented(html, checklist, invented);
      html = stripInternalFacts(inventedRepair.html, checklist);
      html = dedupeSections(html);
      html = fixPaletteDrift(html, named);
      html = ensureCreamHero(html, named);
      html = embedImages(html, logos, products);
      // Completeness is scored BEFORE repair/colour-bar so the race
      // prefers a genuinely complete design; repair then guarantees
      // the returned page has every nav label/section/CTA/form.
      const report = previewCompleteness(html, checklist, named);
      const repaired = _repairPreview(html, checklist, named, report);
      html = repaired.html;
      const ensured = ensureColours(html, named);
      html = ensured.html;
      const finalReport = previewCompleteness(html, checklist, named);
      const usage = body.usage || {};
      return { html, meta: {
        architecture: architecture.name,
        architectureId: architecture.id,
        marqueeAsked,
        logoEmbedded: Boolean(logo && html.includes(logo)),
        logosProvided: logos.length,
        productsEmbedded: products.filter((prod) => html.includes(prod)).length,
        productCount: products.length,
        referenceUsed: references.length > 0,
        referencesUsed: references.length,
        imagesUsed: images.length,
        namedColours: named.map((c) => c.name),
        colourBarInjected: ensured.injected,
        aiImagesAsked, aiSvgIllustrations: (html.match(/<svg[\s>]/gi) || []).length,
        svgBold: svgQ ? svgQ.good : null,
        svgWeakFallback: Boolean(svgQ && svgQ.good < 2),
        invented: {
          found: invented.map((f) => f.kind + ": " + f.text),
          repaired: inventedRepair.repaired,
        },
        completeness: {
          score: Math.round(finalReport.score * 1000) / 1000,
          present: finalReport.present, total: finalReport.total,
          missing: finalReport.missing.map((m) => m.kind + ": " + m.label),
          repaired: repaired.repaired,
          modelScore: Math.round(report.score * 1000) / 1000,
          modelMissing: report.missing.map((m) => m.kind + ": " + m.label),
        },
      }, _svgGood: svgQ ? svgQ.good : 99,
      _complete: report.complete && invented.length === 0,
      _score: report.score * 100 + Math.min(10, (svgQ ? svgQ.good : 2) * 2) -
        invented.length * 8 };
    } finally { clearTimeout(timer); }
  };
  // Best-available race: a COMPLETE preview (nav/sections/CTA/form/
  // colours, not truncated) with bold SVG art (when asked) wins at
  // once. An incomplete or weak-art candidate is held as
  // best-available for a grace window (12s, capped inside the 52s
  // server budget) for a better model to beat it, then the best is
  // returned — repaired — instead of failing. Weak art / repaired
  // incompleteness never fails the preview; 502 only when no model
  // returns a valid preview at all.
  const raceStarted = Date.now();
  const settled = await new Promise((resolve) => {
    let pending = models.length, best = null, grace = null, done = false;
    const errors = [];
    const finish = (winner) => {
      if (done) return; done = true;
      if (grace) clearTimeout(grace);
      controllers.forEach((c) => c.abort());
      resolve({ winner, errors });
    };
    models.forEach((model, i) => {
      attempt(model, i).then((cand) => {
        const boldEnough = !aiImagesAsked || cand._svgGood >= 2;
        if (cand._complete && boldEnough) return finish(cand);
        if (!best || cand._score > best._score) best = cand;
        if (!grace) {
          const wait = Math.max(0, Math.min(12000,
            raceStarted + 52000 - Date.now()));
          grace = setTimeout(() => finish(best), wait);
        }
        if (--pending === 0) finish(best);
      }).catch((e) => {
        errors.push(String(e?.message || e));
        if (--pending === 0) finish(best);
      });
    });
  });
  if (settled.winner) {
    const { _svgGood, _complete, _score, ...winner } = settled.winner;
    return res.status(200).json(winner);
  }
  return res.status(502).json({ error: "AI preview failed",
    detail: settled.errors.join(" | ").slice(0, 400) });
}
