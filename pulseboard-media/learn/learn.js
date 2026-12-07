// Learn hub: /learn, /blog, /academy (EN) and /tr/... (TR). Server-rendered for search engines.
// Content: content/posts.json and content/lessons.json (bundled), refreshed every few hours from GitHub.
// A post is public once its date is today (UTC) or earlier. New URLs are announced to IndexNow (Bing, Yahoo, others).
const fs = require("fs"), path = require("path"), https = require("https"), zlib = require("zlib");

const SITE = (process.env.PUBLIC_URL || "https://pulseboardly.com").replace(/\/+$/, "");
const KEY = "pb7d2e91c4a85f3b60e1d4c9a7f25b83";
const REMOTE = "https://raw.githubusercontent.com/amroduveydari1/amroduveydari1/main/pulseboard-media/learn/";
const DIR = path.join(__dirname, "content");
let posts = [], lessons = [];

const readJson = (f) => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")); } catch (e) { return []; } };
const okItem = (x) => x && /^[a-z0-9-]{3,90}$/.test(x.slug || "") && /^\d{4}-\d{2}-\d{2}$/.test(x.date || "2000-01-01") && x.en && x.en.title && x.en.desc && typeof x.en.body === "string" && (!x.tr || (x.tr.title && x.tr.desc && typeof x.tr.body === "string"));
const clean = (a) => (Array.isArray(a) ? a.filter(okItem) : []);
function load() { posts = clean(readJson("posts.json")); lessons = clean(readJson("lessons.json")).sort((a, b) => (a.order || 0) - (b.order || 0)); }
load();

const today = () => new Date().toISOString().slice(0, 10);
const visiblePosts = () => posts.filter((p) => p.date <= today()).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
const L = (x, lang) => (lang === "tr" ? x.tr : x.en);
const pre = (lang) => (lang === "tr" ? "/tr" : "");

const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const safeHref = (u) => (/^(https?:\/\/|\/)/.test(u) ? u : "#");
function inline(s) {
  return esc(s)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => '<a href="' + safeHref(u.replace(/&amp;/g, "&")) + '">' + t + "</a>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}
function md(body) {
  return String(body).split(/\n{2,}/).map((b) => {
    b = b.trim();
    if (!b) return "";
    if (b.startsWith("## ")) return "<h2>" + inline(b.slice(3)) + "</h2>";
    if (b.startsWith("### ")) return "<h3>" + inline(b.slice(4)) + "</h3>";
    if (b.startsWith("> ")) return "<blockquote>" + inline(b.replace(/^> ?/gm, " ").trim()) + "</blockquote>";
    const lines = b.split("\n");
    if (lines.every((l) => /^- /.test(l))) return "<ul>" + lines.map((l) => "<li>" + inline(l.slice(2)) + "</li>").join("") + "</ul>";
    if (lines.every((l) => /^\d+\. /.test(l))) return "<ol>" + lines.map((l) => "<li>" + inline(l.replace(/^\d+\. /, "")) + "</li>").join("") + "</ol>";
    return "<p>" + inline(lines.join(" ")) + "</p>";
  }).join("\n");
}
const mins = (body) => Math.max(1, Math.round(String(body).split(/\s+/).length / 200));
const fmtDate = (d, lang) => { try { return new Date(d + "T00:00:00Z").toLocaleDateString(lang === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }); } catch (e) { return d; } };
const jsonld = (o) => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, "\\u003c") + "</script>";

const UI = {
  en: { blog: "Blog", academy: "Academy", learn: "Learn", paper: "Whitepaper", open: "Open the app", min: "min read", lesson: "Lesson", all: "All posts", allL: "All lessons", next: "Next", prev: "Previous", home: "Home",
    cta: "Try Pulseboard free for 7 days", ctaP: "Your website, your products and what is working in your niche, turned into three tasks a day. No card needed.", ctaB: "Start free",
    legal: ["Privacy policy", "Terms of service", "Refund policy"], blogH: "The Pulseboard blog", blogD: "Practical, evidence-led marketing notes for small online shops: what to post, what to sell and how to decide.",
    acH: "Pulseboard Academy", acD: "Short lessons that take a small shop from reading its own numbers to a weekly routine. Each ends with one thing to do today.",
    leH: "Learn", leD: "Marketing guidance for small online shops: a daily blog, a step-by-step academy and the Pulseboard whitepaper.", related: "Keep learning", doIt: "Do this in Pulseboard", none: "New posts are on the way.", rss: "RSS feed", updated: "Published" },
  tr: { blog: "Blog", academy: "Akademi", learn: "Öğren", paper: "Teknik belge", open: "Uygulamayı aç", min: "dk okuma", lesson: "Ders", all: "Tüm yazılar", allL: "Tüm dersler", next: "Sonraki", prev: "Önceki", home: "Ana sayfa",
    cta: "Pulseboard'u 7 gün ücretsiz dene", ctaP: "Web siteniz, ürünleriniz ve nişinizde işe yarayanlar, günde üç göreve dönüşür. Kart gerekmez.", ctaB: "Ücretsiz başla",
    legal: ["Gizlilik politikası", "Kullanım koşulları", "İade politikası"], blogH: "Pulseboard blog", blogD: "Küçük online mağazalar için pratik, kanıta dayalı pazarlama notları: ne paylaşmalı, neyi satmalı, nasıl karar vermeli.",
    acH: "Pulseboard Akademi", acD: "Küçük bir mağazayı kendi rakamlarını okumaktan haftalık bir rutine taşıyan kısa dersler. Her ders bugün yapılacak tek bir işle biter.",
    leH: "Öğren", leD: "Küçük online mağazalar için pazarlama rehberi: günlük blog, adım adım akademi ve Pulseboard teknik belgesi.", related: "Okumaya devam et", doIt: "Bunu Pulseboard'da yap", none: "Yeni yazılar yolda.", rss: "RSS akışı", updated: "Yayın" },
};

const CSS = ':root{--bg:#faf9f7;--ink:#14171f;--mut:#5b6170;--line:#e6e4df;--acc:#3157e0;--soft:#eef1fd;--card:#fff}@media(prefers-color-scheme:dark){:root{--bg:#0f1117;--ink:#ecedf3;--mut:#a4a9ba;--line:#262a38;--acc:#8ea4ff;--soft:#1a1f36;--card:#161924}}*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased}a{color:var(--acc)}header.top{border-bottom:1px solid var(--line);background:var(--bg);position:sticky;top:0;z-index:5}.wrap{max-width:1040px;margin:0 auto;padding:0 20px}.bar{display:flex;align-items:center;justify-content:space-between;gap:14px;height:62px}.brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:19px;color:var(--ink);text-decoration:none}.brand img{width:30px;height:30px;border-radius:8px}nav.nav{display:flex;align-items:center;gap:6px;flex-wrap:wrap}nav.nav a{color:var(--mut);text-decoration:none;font-size:15px;padding:8px 10px;border-radius:8px}nav.nav a:hover,nav.nav a[aria-current]{color:var(--ink);background:var(--soft)}nav.nav a.btn{background:var(--acc);color:#fff;font-weight:600;padding:9px 14px}nav.nav a.lang{border:1px solid var(--line)}main{padding:44px 0 70px}h1{font-size:clamp(30px,5vw,46px);line-height:1.12;letter-spacing:-.02em;margin:0 0 14px;text-wrap:balance}h2{font-size:26px;line-height:1.25;margin:2em 0 .5em;letter-spacing:-.01em}h3{font-size:20px;margin:1.6em 0 .4em}.lead{font-size:20px;color:var(--mut);max-width:44em;margin:0 0 28px}.crumb{font-size:14px;color:var(--mut);margin-bottom:18px}.crumb a{color:var(--mut)}.meta{color:var(--mut);font-size:14px;margin:0 0 26px}article{max-width:720px}article p,article li{font-size:18.5px;line-height:1.72}article ul,article ol{padding-left:1.3em}article li{margin:.35em 0}blockquote{margin:1.4em 0;padding:4px 0 4px 18px;border-left:3px solid var(--acc);color:var(--mut);font-style:italic}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:18px;margin-top:8px}.card{display:block;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:22px;text-decoration:none;color:var(--ink);transition:transform .15s,border-color .15s}.card:hover{transform:translateY(-2px);border-color:var(--acc)}.card h3{margin:0 0 8px;font-size:19px;line-height:1.3}.card p{margin:0;color:var(--mut);font-size:15.5px;line-height:1.55}.tag{display:inline-block;font-size:12.5px;font-weight:600;color:var(--acc);background:var(--soft);padding:3px 9px;border-radius:999px;margin:0 6px 10px 0}.cta{margin:46px 0 10px;padding:28px;border-radius:18px;background:linear-gradient(135deg,#243b9b,#3157e0 60%,#6f4df0);color:#fff;max-width:720px}.cta h2{margin:0 0 8px;color:#fff;font-size:24px}.cta p{margin:0 0 16px;opacity:.92}.cta a{display:inline-block;background:#fff;color:#1d2f86;font-weight:700;text-decoration:none;padding:11px 18px;border-radius:10px}.pn{display:flex;justify-content:space-between;gap:14px;max-width:720px;margin-top:34px;font-size:15px}footer{border-top:1px solid var(--line);padding:26px 0 40px;color:var(--mut);font-size:14px}footer a{color:var(--mut);margin-right:14px}.num{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9px;background:var(--soft);color:var(--acc);font-weight:700;font-size:14px;margin-bottom:10px}@media(max-width:640px){main{padding-top:30px}.bar{height:auto;padding:10px 0}article p,article li{font-size:17.5px}}';

function page(o) {
  const lang = o.lang, t = UI[lang], canon = SITE + o.path;
  const alts = o.alts || {};
  let head = '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(o.title) + '</title><meta name="description" content="' + esc(o.desc) + '">' + (o.noindex ? '<meta name="robots" content="noindex">' : '<meta name="robots" content="index,follow,max-image-preview:large">') + '<link rel="canonical" href="' + esc(canon) + '">';
  if (alts.en && alts.tr) head += '<link rel="alternate" hreflang="en" href="' + SITE + alts.en + '"><link rel="alternate" hreflang="tr" href="' + SITE + alts.tr + '"><link rel="alternate" hreflang="x-default" href="' + SITE + alts.en + '">';
  head += '<meta property="og:type" content="' + (o.type || "website") + '"><meta property="og:title" content="' + esc(o.title) + '"><meta property="og:description" content="' + esc(o.desc) + '"><meta property="og:url" content="' + esc(canon) + '"><meta property="og:site_name" content="Pulseboard"><meta property="og:locale" content="' + (lang === "tr" ? "tr_TR" : "en_US") + '"><meta property="og:image" content="' + SITE + (o.image || "/og-image.png") + '"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/icon-192.png"><link rel="alternate" type="application/rss+xml" title="Pulseboard ' + t.blog + '" href="' + pre(lang) + '/blog/feed.xml">';
  if (o.ld) head += o.ld.map(jsonld).join("");
  const alt = lang === "tr" ? (alts.en || "/blog") : (alts.tr || "/tr/blog");
  const nav = '<a href="' + pre(lang) + '/blog"' + (o.sec === "blog" ? " aria-current=page" : "") + ">" + t.blog + '</a><a href="' + pre(lang) + '/academy"' + (o.sec === "academy" ? " aria-current=page" : "") + ">" + t.academy + '</a><a href="/whitepaper">' + t.paper + '</a><a class="lang" href="' + alt + '" hreflang="' + (lang === "tr" ? "en" : "tr") + '">' + (lang === "tr" ? "EN" : "TR") + '</a><a class="btn" href="/">' + t.open + "</a>";
  const foot = '<a href="/privacy">' + t.legal[0] + '</a><a href="/terms">' + t.legal[1] + '</a><a href="/refunds">' + t.legal[2] + '</a><a href="' + pre(lang) + '/blog/feed.xml">' + t.rss + '</a><a href="mailto:contact@pulseboardly.com">contact@pulseboardly.com</a><p style="margin:14px 0 0">© 2026 Pulseboard</p>';
  return "<!doctype html><html lang=\"" + lang + "\"><head>" + head + "<style>" + CSS + "</style></head><body><header class=\"top\"><div class=\"wrap bar\"><a class=\"brand\" href=\"/\"><img src=\"/icon-192.png\" alt=\"\" width=\"30\" height=\"30\">Pulseboard</a><nav class=\"nav\" aria-label=\"Main\">" + nav + "</nav></div></header><main><div class=\"wrap\">" + o.body + "</div></main><footer><div class=\"wrap\">" + foot + "</div></footer></body></html>";
}

const imgFor = (slug, lang) => (fs.existsSync(path.join(DIR, "img", slug + "-" + lang + ".jpg")) ? "/learn-img/" + slug + "-" + lang + ".jpg" : null);
const heroImg = (src, alt) => (src ? '<img src="' + src + '" alt="' + esc(alt) + '" width="1200" height="630" loading="eager" style="width:100%;max-width:720px;height:auto;border-radius:16px;margin:0 0 26px;border:1px solid var(--line)">' : "");
const ctaBox = (lang) => { const t = UI[lang]; return '<aside class="cta"><h2>' + t.cta + "</h2><p>" + t.ctaP + '</p><a href="/">' + t.ctaB + "</a></aside>"; };
const crumbLd = (items) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it[0], item: SITE + it[1] })) });
const orgLd = () => ({ "@type": "Organization", name: "Pulseboard", url: SITE, logo: { "@type": "ImageObject", url: SITE + "/icon-512.png" } });

function send(req, res, code, html, type, cache) {
  const buf = Buffer.from(html, "utf8");
  const h = { "content-type": type || "text/html; charset=utf-8", "cache-control": cache || "public, max-age=600", vary: "Accept-Encoding" };
  if (/\bgzip\b/.test(req.headers["accept-encoding"] || "") && buf.length > 900) { const z = zlib.gzipSync(buf); h["content-encoding"] = "gzip"; h["content-length"] = z.length; res.writeHead(code, h); return res.end(req.method === "HEAD" ? undefined : z); }
  h["content-length"] = buf.length; res.writeHead(code, h); res.end(req.method === "HEAD" ? undefined : buf);
}

function notFound(req, res, lang) {
  const t = UI[lang];
  send(req, res, 404, page({ lang, title: "Not found | Pulseboard", desc: "Page not found", path: pre(lang) + "/learn", noindex: true, body: '<h1>404</h1><p class="lead">' + (lang === "tr" ? "Bu sayfa bulunamadı." : "This page does not exist.") + '</p><p><a href="' + pre(lang) + '/blog">' + t.blog + '</a> · <a href="' + pre(lang) + '/academy">' + t.academy + "</a></p>" }), null, "no-store");
}

function postCard(p, lang) { const c = L(p, lang); return '<a class="card" href="' + pre(lang) + "/blog/" + p.slug + '">' + (p.tags && p.tags[0] ? '<span class="tag">' + esc(p.tags[0]) + "</span>" : "") + "<h3>" + esc(c.title) + "</h3><p>" + esc(c.desc) + '</p><p style="margin-top:12px;font-size:13.5px">' + fmtDate(p.date, lang) + " · " + mins(c.body) + " " + UI[lang].min + "</p></a>"; }
const withLang = (arr, lang) => (lang === "tr" ? arr.filter((x) => x.tr) : arr);

function renderHub(req, res, lang) {
  const t = UI[lang], ps = withLang(visiblePosts(), lang).slice(0, 6);
  const body = '<div class="crumb"><a href="/">' + t.home + "</a> / " + t.learn + "</div><h1>" + t.leH + '</h1><p class="lead">' + t.leD + '</p><div class="grid"><a class="card" href="' + pre(lang) + '/blog"><h3>' + t.blog + "</h3><p>" + t.blogD + '</p></a><a class="card" href="' + pre(lang) + '/academy"><h3>' + t.academy + "</h3><p>" + t.acD + '</p></a><a class="card" href="/whitepaper"><h3>' + t.paper + "</h3><p>" + (lang === "tr" ? "Yöntem, sistem tasarımı, sınırlar ve yol haritası." : "The method, system design, limits and roadmap.") + "</p></a></div>" + (ps.length ? "<h2>" + t.blog + '</h2><div class="grid">' + ps.map((p) => postCard(p, lang)).join("") + "</div>" : "") + ctaBox(lang);
  send(req, res, 200, page({ lang, title: t.leH + " | Pulseboard", desc: t.leD, path: pre(lang) + "/learn", alts: { en: "/learn", tr: "/tr/learn" }, sec: "", body, ld: [crumbLd([[t.home, "/"], [t.leH, pre(lang) + "/learn"]])] }));
}

function renderBlogIndex(req, res, lang) {
  const t = UI[lang], ps = withLang(visiblePosts(), lang);
  const body = '<div class="crumb"><a href="/">' + t.home + '</a> / <a href="' + pre(lang) + '/learn">' + t.learn + "</a> / " + t.blog + "</div><h1>" + t.blogH + '</h1><p class="lead">' + t.blogD + "</p>" + (ps.length ? '<div class="grid">' + ps.map((p) => postCard(p, lang)).join("") + "</div>" : "<p>" + t.none + "</p>") + ctaBox(lang);
  send(req, res, 200, page({ lang, title: t.blogH + " | Pulseboard", desc: t.blogD, path: pre(lang) + "/blog", alts: { en: "/blog", tr: "/tr/blog" }, sec: "blog", body, ld: [crumbLd([[t.home, "/"], [t.blog, pre(lang) + "/blog"]]), { "@context": "https://schema.org", "@type": "Blog", name: t.blogH, url: SITE + pre(lang) + "/blog", inLanguage: lang, publisher: orgLd() }] }));
}

function renderPost(req, res, lang, slug) {
  const t = UI[lang], all = withLang(visiblePosts(), lang), i = all.findIndex((p) => p.slug === slug);
  if (i < 0) return notFound(req, res, lang);
  const p = all[i], c = L(p, lang), path_ = pre(lang) + "/blog/" + slug;
  const both = p.en && p.tr, alts = both ? { en: "/blog/" + slug, tr: "/tr/blog/" + slug } : {};
  const lesson = p.lesson && lessons.find((l) => l.slug === p.lesson && L(l, lang));
  const more = all.filter((x) => x.slug !== slug && ((x.tags || [])[0] === (p.tags || [])[0])).concat(all.filter((x) => x.slug !== slug)).filter((x, k, a) => a.indexOf(x) === k).slice(0, 3);
  const tags = (p.tags || []).map((g) => '<span class="tag">' + esc(g) + "</span>").join("");
  const body = '<div class="crumb"><a href="/">' + t.home + '</a> / <a href="' + pre(lang) + '/blog">' + t.blog + "</a></div><article>" + tags + "<h1>" + esc(c.title) + '</h1><p class="meta">' + t.updated + " " + fmtDate(p.date, lang) + " · " + mins(c.body) + " " + t.min + "</p>" + heroImg(imgFor(p.slug, lang), c.title) + md(c.body) + "</article>" + ctaBox(lang)
    + (lesson ? '<p style="max-width:720px">' + t.related + ': <a href="' + pre(lang) + "/academy/" + lesson.slug + '">' + esc(L(lesson, lang).title) + "</a></p>" : "")
    + (more.length ? "<h2>" + t.related + '</h2><div class="grid">' + more.map((x) => postCard(x, lang)).join("") + "</div>" : "");
  const ld = [crumbLd([[t.home, "/"], [t.blog, pre(lang) + "/blog"], [c.title, path_]]), { "@context": "https://schema.org", "@type": "BlogPosting", headline: c.title, description: c.desc, inLanguage: lang, datePublished: p.date, dateModified: p.updated || p.date, mainEntityOfPage: SITE + path_, image: SITE + (imgFor(p.slug, lang) || "/og-image.png"), author: { "@type": "Organization", name: "Pulseboard", url: SITE }, publisher: orgLd(), keywords: (p.tags || []).join(", ") }];
  send(req, res, 200, page({ lang, title: c.title + " | Pulseboard", desc: c.desc, path: path_, alts, sec: "blog", type: "article", image: imgFor(p.slug, lang), body, ld }));
}

function renderAcademyIndex(req, res, lang) {
  const t = UI[lang], ls = withLang(lessons, lang);
  const items = ls.map((l, k) => { const c = L(l, lang); return '<a class="card" href="' + pre(lang) + "/academy/" + l.slug + '"><span class="num">' + (k + 1) + "</span><h3>" + esc(c.title) + "</h3><p>" + esc(c.desc) + '</p><p style="margin-top:12px;font-size:13.5px">' + (l.minutes || mins(c.body)) + " " + t.min + "</p></a>"; }).join("");
  const body = '<div class="crumb"><a href="/">' + t.home + '</a> / <a href="' + pre(lang) + '/learn">' + t.learn + "</a> / " + t.academy + "</div><h1>" + t.acH + '</h1><p class="lead">' + t.acD + "</p>" + (ls.length ? '<div class="grid">' + items + "</div>" : "<p>" + t.none + "</p>") + ctaBox(lang);
  send(req, res, 200, page({ lang, title: t.acH + " | Pulseboard", desc: t.acD, path: pre(lang) + "/academy", alts: { en: "/academy", tr: "/tr/academy" }, sec: "academy", body, ld: [crumbLd([[t.home, "/"], [t.academy, pre(lang) + "/academy"]]), { "@context": "https://schema.org", "@type": "ItemList", name: t.acH, itemListElement: ls.map((l, k) => ({ "@type": "ListItem", position: k + 1, url: SITE + pre(lang) + "/academy/" + l.slug, name: L(l, lang).title })) }] }));
}

function renderLesson(req, res, lang, slug) {
  const t = UI[lang], ls = withLang(lessons, lang), i = ls.findIndex((l) => l.slug === slug);
  if (i < 0) return notFound(req, res, lang);
  const l = ls[i], c = L(l, lang), path_ = pre(lang) + "/academy/" + slug;
  const alts = l.en && l.tr ? { en: "/academy/" + slug, tr: "/tr/academy/" + slug } : {};
  const prev = ls[i - 1], next = ls[i + 1];
  const body = '<div class="crumb"><a href="/">' + t.home + '</a> / <a href="' + pre(lang) + '/academy">' + t.academy + "</a></div><article><span class=\"tag\">" + t.lesson + " " + (i + 1) + "</span><h1>" + esc(c.title) + '</h1><p class="meta">' + (l.minutes || mins(c.body)) + " " + t.min + "</p>" + heroImg(imgFor(l.slug, lang), c.title) + md(c.body) + "</article>" + ctaBox(lang)
    + '<div class="pn"><span>' + (prev ? '<a href="' + pre(lang) + "/academy/" + prev.slug + '">← ' + esc(L(prev, lang).title) + "</a>" : "") + "</span><span>" + (next ? '<a href="' + pre(lang) + "/academy/" + next.slug + '">' + esc(L(next, lang).title) + " →</a>" : "") + "</span></div>";
  const ld = [crumbLd([[t.home, "/"], [t.academy, pre(lang) + "/academy"], [c.title, path_]]), { "@context": "https://schema.org", "@type": "LearningResource", name: c.title, description: c.desc, inLanguage: lang, educationalLevel: "Beginner", teaches: c.title, url: SITE + path_, isPartOf: { "@type": "Course", name: t.acH, provider: orgLd() }, datePublished: l.date || "2026-12-07", publisher: orgLd() }];
  send(req, res, 200, page({ lang, title: c.title + " | " + t.acH, desc: c.desc, path: path_, alts, sec: "academy", type: "article", image: imgFor(l.slug, lang), body, ld }));
}

function renderFeed(req, res, lang) {
  const ps = withLang(visiblePosts(), lang).slice(0, 30), t = UI[lang];
  const items = ps.map((p) => { const c = L(p, lang), u = SITE + pre(lang) + "/blog/" + p.slug; return "<item><title>" + esc(c.title) + "</title><link>" + u + "</link><guid isPermaLink=\"true\">" + u + "</guid><pubDate>" + new Date(p.date + "T08:00:00Z").toUTCString() + "</pubDate><description>" + esc(c.desc) + "</description></item>"; }).join("");
  const xml = '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Pulseboard ' + t.blog + "</title><link>" + SITE + pre(lang) + "/blog</link><description>" + esc(t.blogD) + "</description><language>" + lang + "</language>" + items + "</channel></rss>";
  send(req, res, 200, xml, "application/rss+xml; charset=utf-8", "public, max-age=900");
}

function parse(url) {
  let u = url.replace(/\/+$/, "") || "/", lang = "en";
  if (u === "/tr" || u.startsWith("/tr/")) { lang = "tr"; u = u.slice(3) || "/"; }
  return { lang, u };
}
function match(url) {
  if (url === "/" + KEY + ".txt") return true;
  if (/^\/learn-img\/[a-z0-9-]+\.jpg$/.test(url)) return true;
  const { u } = parse(url);
  return u === "/learn" || u === "/blog" || u === "/academy" || u === "/blog/feed.xml" || /^\/(blog|academy)\/[a-z0-9-]+$/.test(u);
}
function handle(req, res, url) {
  try {
    if (/^\/learn-img\/[a-z0-9-]+\.jpg$/.test(url)) {
      const f = path.join(DIR, "img", url.slice(11));
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
      const b = fs.readFileSync(f);
      res.writeHead(200, { "content-type": "image/jpeg", "cache-control": "public, max-age=604800", "content-length": b.length });
      return res.end(req.method === "HEAD" ? undefined : b);
    }
    if (url === "/" + KEY + ".txt") return send(req, res, 200, KEY, "text/plain; charset=utf-8", "public, max-age=86400");
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405, { allow: "GET, HEAD" }); return res.end(); }
    const { lang, u } = parse(url);
    if (url.length > 1 && url.endsWith("/")) { res.writeHead(301, { location: url.replace(/\/+$/, "") }); return res.end(); }
    if (u === "/learn") return renderHub(req, res, lang);
    if (u === "/blog") return renderBlogIndex(req, res, lang);
    if (u === "/blog/feed.xml") return renderFeed(req, res, lang);
    if (u === "/academy") return renderAcademyIndex(req, res, lang);
    let m = u.match(/^\/blog\/([a-z0-9-]+)$/); if (m) return renderPost(req, res, lang, m[1]);
    m = u.match(/^\/academy\/([a-z0-9-]+)$/); if (m) return renderLesson(req, res, lang, m[1]);
    notFound(req, res, lang);
  } catch (e) { console.error("learn", e && e.message); if (!res.headersSent) { res.writeHead(500); res.end("Error"); } }
}

function urls() {
  const out = [];
  const add = (p, d) => out.push({ loc: SITE + p, d });
  ["/learn", "/blog", "/academy"].forEach((p) => { add(p, today()); add("/tr" + p, today()); });
  visiblePosts().forEach((p) => { add("/blog/" + p.slug, p.updated || p.date); if (p.tr) add("/tr/blog/" + p.slug, p.updated || p.date); });
  lessons.forEach((l) => { add("/academy/" + l.slug, l.date || "2026-12-07"); if (l.tr) add("/tr/academy/" + l.slug, l.date || "2026-12-07"); });
  return out;
}
const sitemapXml = () => urls().map((x) => "\n<url><loc>" + x.loc + "</loc><lastmod>" + x.d + "</lastmod></url>").join("");

function fetchText(url, cb) {
  const r = https.get(url, { timeout: 15000, headers: { "user-agent": "pulseboard-content/1" } }, (res) => {
    if (res.statusCode !== 200) { res.resume(); return cb(null); }
    let b = ""; res.setEncoding("utf8");
    res.on("data", (c) => { b += c; if (b.length > 4e6) res.destroy(); });
    res.on("end", () => cb(b)); res.on("error", () => cb(null));
  });
  r.on("error", () => cb(null)); r.on("timeout", () => r.destroy());
}
function refresh(done) {
  let left = 2;
  const fin = () => { if (--left === 0) { load(); done && done(); } };
  ["posts.json", "lessons.json"].forEach((f) => fetchText(REMOTE + f, (txt) => {
    try { const a = JSON.parse(txt); if (Array.isArray(a) && clean(a).length) { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(path.join(DIR, f), JSON.stringify(a)); } } catch (e) { /* keep the bundled copy */ }
    fin();
  }));
}

function announce() {
  let seen = []; const f = path.join(DIR, ".pinged.json");
  try { seen = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) {}
  const fresh = urls().map((x) => x.loc).filter((u) => seen.indexOf(u) < 0);
  if (!fresh.length) return;
  const body = JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: SITE + "/" + KEY + ".txt", urlList: fresh.slice(0, 100) });
  const r = https.request({ hostname: "api.indexnow.org", path: "/indexnow", method: "POST", timeout: 15000, headers: { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(body) } }, (res) => {
    res.resume();
    if (res.statusCode >= 200 && res.statusCode < 300) { try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(f, JSON.stringify(seen.concat(fresh.slice(0, 100)))); } catch (e) {} }
  });
  r.on("error", () => {}); r.on("timeout", () => r.destroy()); r.end(body);
}

function start() {
  const cycle = () => refresh(() => { if (process.env.INDEXNOW !== "off") announce(); });
  setTimeout(cycle, 90 * 1000).unref();
  setInterval(cycle, 3 * 3600 * 1000).unref();
}

module.exports = { match, handle, sitemapXml, start, urls };
