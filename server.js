const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, "data.json");
const STORIES_FILE = path.join(ROOT, "stories.html");
const TEXTS_FILE = path.join(ROOT, "texts.html");
const POSTS_FILE = path.join(ROOT, "posts.html");
const INDEX_FILE = path.join(ROOT, "index.html");
const ABOUT_FILE = path.join(ROOT, "about.html");
const PROGRAMS_FILE = path.join(ROOT, "programs.html");
const CONTACT_FILE = path.join(ROOT, "contact.html");
const DEPLOY = path.join(ROOT, "deploy.cmd");
const IMAGES_DIR = path.join(ROOT, "images");
const PORT = 4117;

function safeName(s) {
  return String(s || "img").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60);
}
function contentType(ext) {
  ext = (ext || "").toLowerCase();
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  if (ext === "gif") return "image/gif";
  if (ext === "webp") return "image/webp";
  if (ext === "svg") return "image/svg+xml";
  if (ext === "avif") return "image/avif";
  return "application/octet-stream";
}

function readJSON() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch (e) {
    return { stories: [], texts: [], posts: [], index: {}, about: {}, programs: {}, contact: {} };
  }
}

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function imgTag(obj, key) {
  key = key || "image";
  var src = obj && obj[key];
  if (!src) return "";
  var safe = esc(src);
  return '<div class="bimg"><img src="' + safe + '" alt="" loading="lazy"></div>';
}
function heroImg(obj, key) {
  var src = obj && obj[key || "hero_image"];
  if (!src) return "";
  return '<div class="hero-img"><img src="' + esc(src) + '" alt="" loading="lazy"></div>';
}

function buildStories(data) {
  var items = (data.stories || [])
    .map(function (st) {
      var full = st.text_full || "";
      var fullEn = st.text_full_en || st.text_full || st.text || "";
      var lead = st.text || "";
      var leadEn = st.text_en || st.text || "";
      var hasFull = full && full !== lead;
      return (
        "      <li>\n" +
        imgTag(st, "image") +
        '        <strong data-i18n>' + esc(st.title) + "</strong>\n" +
        '        <strong lang="en" data-i18n>' + esc(st.title_en || st.title) + "</strong>\n" +
        '        <span data-i18n>' + esc(lead) + "</span>\n" +
        '        <span lang="en" data-i18n>' + esc(leadEn) + "</span>\n" +
        (hasFull ? '        <button class="story-toggle" type="button" aria-expanded="false" data-i18n>Читать далее</button>\n' +
          '        <button class="story-toggle" type="button" aria-expanded="false" lang="en" data-i18n>Read more</button>\n' +
          '        <div class="story-full" data-i18n>' + esc(full).replace(/\n/g, "<br>\n") + "</div>\n" +
          (fullEn && fullEn !== leadEn ? '        <div class="story-full" lang="en" data-i18n>' + esc(fullEn).replace(/\n/g, "<br>\n") + "</div>\n" : "") +
          "" : "") +
        "      </li>\n"
      );
    })
    .join("");

  return (
    '<!DOCTYPE html>\n<html lang="ru">\n<head>\n' +
    '<meta charset="UTF-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
    '<title>Истории — Частота 99.1</title>\n' +
    '<meta name="description" content="Истории проекта «Частота 99.1» — авторские тексты о людях, надежде, выборе и свете внутри человека.">\n' +
    '<link rel="stylesheet" href="css/style.css">\n</head>\n<body>\n' +
    header() +
    '<section class="hero">\n' +
    '  <div class="freq-tag" data-i18n>Истории</div>\n' +
    '  <div class="freq-tag" lang="en" data-i18n>Stories</div>\n' +
    '  <h1><em data-i18n>Маяк 99.1. Сообщения для тех, кто потерял дорогу</em><em lang="en" data-i18n>Frequency 99.1. Messages for those who lost their way</em></h1>\n' +
    '  <p class="lede" data-i18n>Авторские тексты о людях, выборе, потерях и надежде. Истории, которые могли случиться с каждым.</p>\n' +
    '  <p class="lede" lang="en" data-i18n>Original texts about people, choices, losses, and hope. Stories that could happen to any of us.</p>\n' +
    "</section>\n\n" +
    '<section>\n  <div class="wrap">\n' +
    '    <div class="kicker" data-i18n>Рассказы о людях</div>\n' +
    '    <div class="kicker" lang="en" data-i18n>Stories about people</div>\n' +
    '    <h2 class="section-title" data-i18n>Истории, которые могли случиться с каждым</h2>\n' +
    '    <h2 class="section-title" lang="en" data-i18n>Stories that could happen to anyone</h2>\n' +
    '    <ul class="story-list">\n' + items + "    </ul>\n  </div>\n</section>\n\n" +
    '<footer class="site">\n' +
    '  <div data-i18n>Частота 99.1 — маяк для заблудших. Если слышишь нас — оставайся.</div>\n' +
    '  <div lang="en" data-i18n>Frequency 99.1 — a beacon for the lost. If you hear us — stay.</div>\n' +
    '  <div class="freq">99.1</div>\n</footer>\n' +
    '<script src="js/i18n.js"></script>\n' +
    '<script>\n(function () {\n  "use strict";\n  document.querySelectorAll(".story-toggle").forEach(function (btn) {\n    btn.addEventListener("click", function () {\n      var li = btn.closest("li");\n      if (!li) return;\n      var open = btn.getAttribute("aria-expanded") === "true";\n      btn.setAttribute("aria-expanded", open ? "false" : "true");\n      li.classList.toggle("open", !open);\n    });\n  });\n})();\n</script>\n</body>\n</html>\n'
  );
}

function buildTexts(data) {
  var items = (data.texts || [])
    .map(function (t) {
      var body = (t.text || "").replace(/\n/g, "<br>\n");
      var bodyEn = (t.text_en || t.text || "").replace(/\n/g, "<br>\n");
      return (
        "      <article class=\"card text-block\">\n" +
        imgTag(t) +
        "        <h3 data-i18n>" + esc(t.title) + "</h3>\n" +
        '        <h3 lang="en" data-i18n>' + esc(t.title_en || t.title) + "</h3>\n" +
        '        <p data-i18n>' + body + "</p>\n" +
        '        <p lang="en" data-i18n>' + bodyEn + "</p>\n" +
        "      </article>\n"
      );
    })
    .join("\n");

  return (
    '<!DOCTYPE html>\n<html lang="ru">\n<head>\n' +
    '<meta charset="UTF-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
    '<title>Тексты — Частота 99.1</title>\n' +
    '<meta name="description" content="Тексты проекта «Частота 99.1» — авторские размышления и литературные миниатюры.">\n' +
    '<link rel="stylesheet" href="css/style.css">\n</head>\n<body>\n' +
    header() +
    '<section class="hero">\n' +
    '  <div class="freq-tag" data-i18n>Тексты</div>\n' +
    '  <div class="freq-tag" lang="en" data-i18n>Texts</div>\n' +
    '  <h1><em data-i18n>Библиотека души</em><em lang="en" data-i18n>Library of the Soul</em></h1>\n' +
    '  <p class="lede" data-i18n>Авторские размышления, философские записи и литературные миниатюры.</p>\n' +
    '  <p class="lede" lang="en" data-i18n>Author reflections, philosophical notes, and literary miniatures.</p>\n' +
    "</section>\n\n" +
    '<section>\n  <div class="wrap">\n' +
    '    <div class="kicker" data-i18n>Библиотека души</div>\n' +
    '    <div class="kicker" lang="en" data-i18n>Library of the Soul</div>\n' +
    '    <h2 class="section-title" data-i18n>Записи, которые можно перечитать</h2>\n' +
    '    <h2 class="section-title" lang="en" data-i18n>Notes worth rereading</h2>\n' +
    '    <div class="grid cols-2">\n' + items + "    </div>\n  </div>\n</section>\n\n" +
    '<footer class="site">\n' +
    '  <div data-i18n>Частота 99.1 — маяк для заблудших. Если слышишь нас — оставайся.</div>\n' +
    '  <div lang="en" data-i18n>Frequency 99.1 — a beacon for the lost. If you hear us — stay.</div>\n' +
    '  <div class="freq">99.1</div>\n</footer>\n' +
    '<script src="js/i18n.js"></script>\n</body>\n</html>\n'
  );
}

function buildPosts(data) {
  var items = (data.posts || [])
    .map(function (p) {
      var body = (p.text || "").replace(/\n/g, "<br>\n");
      var bodyEn = (p.text_en || p.text || "").replace(/\n/g, "<br>\n");
      return (
        "      <article class=\"card post-block\">\n" +
        imgTag(p) +
        "        <h3 data-i18n>" + esc(p.title) + "</h3>\n" +
        '        <h3 lang="en" data-i18n>' + esc(p.title_en || p.title) + "</h3>\n" +
        '        <p data-i18n>' + body + "</p>\n" +
        '        <p lang="en" data-i18n>' + bodyEn + "</p>\n" +
        "      </article>\n"
      );
    })
    .join("\n");

  return (
    '<!DOCTYPE html>\n<html lang="ru">\n<head>\n' +
    '<meta charset="UTF-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
    '<title>Посты — Частота 99.1</title>\n' +
    '<meta name="description" content="Посты проекта «Частота 99.1» — записи с частоты, письма читателям и сообщения на волне.">\n' +
    '<link rel="stylesheet" href="css/style.css">\n</head>\n<body>\n' +
    header() +
    '<section class="hero">\n' +
    '  <div class="freq-tag" data-i18n>Посты</div>\n' +
    '  <div class="freq-tag" lang="en" data-i18n>Posts</div>\n' +
    '  <h1><em data-i18n>С частоты 99.1</em><em lang="en" data-i18n>From frequency 99.1</em></h1>\n' +
    '  <p class="lede" data-i18n>Записи, письма и короткие сообщения, которые звучат в эфире.</p>\n' +
    '  <p class="lede" lang="en" data-i18n>Posts, letters, and short messages heard on the air.</p>\n' +
    "</section>\n\n" +
    '<section>\n  <div class="wrap">\n' +
    '    <div class="kicker" data-i18n>Ночной эфир</div>\n' +
    '    <div class="kicker" lang="en" data-i18n>Night airwaves</div>\n' +
    '    <h2 class="section-title" data-i18n>Сообщения на волне</h2>\n' +
    '    <h2 class="section-title" lang="en" data-i18n>Messages on the wave</h2>\n' +
    '    <div class="grid cols-2">\n' + items + "    </div>\n  </div>\n</section>\n\n" +
    '<footer class="site">\n' +
    '  <div data-i18n>Частота 99.1 — маяк для заблудших. Если слышишь нас — оставайся.</div>\n' +
    '  <div lang="en" data-i18n>Frequency 99.1 — a beacon for the lost. If you hear us — stay.</div>\n' +
    '  <div class="freq">99.1</div>\n</footer>\n' +
    '<script src="js/i18n.js"></script>\n</body>\n</html>\n'
  );
}

function footer(data) {
  var ft = data && data.footer_text ? data.footer_text : "Частота 99.1 — маяк для заблудших. Если слышишь нас — оставайся.";
  var ftEn = data && data.footer_text_en ? data.footer_text_en : "Frequency 99.1 — a beacon for the lost. If you hear us — stay.";
  return (
    '<footer class="site">\n' +
    '  <div data-i18n>' + esc(ft) + "</div>\n" +
    '  <div lang="en" data-i18n>' + esc(ftEn) + "</div>\n" +
    '  <div class="freq">99.1</div>\n</footer>\n'
  );
}

function buildIndex(data) {
  var i = data.index || {};
  var cols = (i.columns || [])
    .map(function (c) {
      return (
        '      <div class="card">\n' +
        '        <div class="num">' + esc(c.num) + "</div>\n" +
        imgTag(c) +
        '        <h3 data-i18n>' + esc(c.title) + "</h3>\n" +
        '        <h3 lang="en" data-i18n>' + esc(c.title_en || c.title) + "</h3>\n" +
        '        <p data-i18n>' + esc(c.text) + "</p>\n" +
        '        <p lang="en" data-i18n>' + esc(c.text_en || c.text) + "</p>\n" +
        "      </div>\n"
      );
    })
    .join("");
  return (
    '<!DOCTYPE html>\n<html lang="ru">\n<head>\n' +
    '<meta charset="UTF-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
    "<title>" + esc(i.title || "Частота 99.1") + "</title>\n" +
    '<meta name="description" content="' + esc(i.meta_desc || "") + '">\n' +
    '<link rel="stylesheet" href="css/style.css">\n</head>\n<body>\n' +
    header() +
    '<section class="hero">\n' +
    '  <div class="freq-tag" data-i18n>' + esc(i.hero_freq) + "</div>\n" +
    '  <div class="freq-tag" lang="en" data-i18n>' + esc(i.hero_freq_en) + "</div>\n" +
    '  <h1><em data-i18n>' + esc(i.hero_title) + '</em><em lang="en" data-i18n>' + esc(i.hero_title_en) + "</em></h1>\n" +
    '  <p class="lede" data-i18n>' + esc(i.hero_lede) + "</p>\n" +
    '  <p class="lede" lang="en" data-i18n>' + esc(i.hero_lede_en) + "</p>\n" +
    heroImg(i) +
    '  <div class="wave" aria-hidden="true">··· 99.1 ···</div>\n' +
    '  <nav class="quick">\n' +
    '    <a class="btn solid" href="stories.html" data-i18n>' + esc(i.btn_stories) + "</a>\n" +
    '    <a class="btn solid" href="stories.html" lang="en" data-i18n>' + esc(i.btn_stories_en) + "</a>\n" +
    '    <a class="btn" href="programs.html" data-i18n>' + esc(i.btn_programs) + "</a>\n" +
    '    <a class="btn" href="programs.html" lang="en" data-i18n>' + esc(i.btn_programs_en) + "</a>\n" +
    "  </nav>\n</section>\n\n" +
    '<section class="manifest">\n  <div class="wrap">\n' +
    '    <div class="kicker" data-i18n>' + esc(i.manifest_kicker) + "</div>\n" +
    '    <div class="kicker" lang="en" data-i18n>' + esc(i.manifest_kicker_en) + "</div>\n" +
    '    <h2 class="section-title" data-i18n>' + esc(i.manifest_title) + "</h2>\n" +
    '    <h2 class="section-title" lang="en" data-i18n>' + esc(i.manifest_title_en) + "</h2>\n" +
    '    <p data-i18n>' + esc(i.manifest_lead) + "</p>\n" +
    '    <p lang="en" data-i18n>' + esc(i.manifest_lead_en) + "</p>\n" +
    '    <p class="gold" data-i18n>' + esc(i.manifest_gold1) + "</p>\n" +
    '    <p class="gold" lang="en" data-i18n>' + esc(i.manifest_gold1_en) + "</p>\n" +
    '    <p class="gold" data-i18n>' + esc(i.manifest_gold2) + "</p>\n" +
    '    <p class="gold" lang="en" data-i18n>' + esc(i.manifest_gold2_en) + "</p>\n" +
    '    <blockquote class="quote" data-i18n>' + esc(i.manifest_quote) + "</blockquote>\n" +
    '    <blockquote class="quote" lang="en" data-i18n>' + esc(i.manifest_quote_en) + "</blockquote>\n" +
    "  </div>\n</section>\n\n" +
    "<section>\n  <div class=\"wrap\">\n" +
    '    <div class="kicker" data-i18n>' + esc(i.columns_kicker) + "</div>\n" +
    '    <div class="kicker" lang="en" data-i18n>' + esc(i.columns_kicker_en) + "</div>\n" +
    '    <h2 class="section-title" data-i18n>' + esc(i.columns_title) + "</h2>\n" +
    '    <h2 class="section-title" lang="en" data-i18n>' + esc(i.columns_title_en) + "</h2>\n" +
    '    <div class="grid cols-3">\n' + cols + "    </div>\n  </div>\n</section>\n\n" +
    footer(data) +
    '<script src="js/i18n.js"></script>\n</body>\n</html>\n'
  );
}

function cardGrid(items, colsClass) {
  return (items || [])
    .map(function (c) {
      return (
        '      <div class="card">\n' +
        '        <div class="num">' + esc(c.num) + "</div>\n" +
        imgTag(c) +
        '        <h3 data-i18n>' + esc(c.title) + "</h3>\n" +
        '        <h3 lang="en" data-i18n>' + esc(c.title_en || c.title) + "</h3>\n" +
        '        <p data-i18n>' + esc(c.text) + "</p>\n" +
        '        <p lang="en" data-i18n>' + esc(c.text_en || c.text) + "</p>\n" +
        "      </div>\n"
      );
    })
    .join("");
}

function buildAbout(data) {
  var a = data.about || {};
  var cols = cardGrid(a.columns, "grid cols-2");
  var chars = cardGrid(a.serial_chars, "grid cols-3");
  return (
    '<!DOCTYPE html>\n<html lang="ru">\n<head>\n' +
    '<meta charset="UTF-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
    "<title>" + esc(a.title || "О проекте") + "</title>\n" +
    '<meta name="description" content="' + esc(a.meta_desc || "") + '">\n' +
    '<link rel="stylesheet" href="css/style.css">\n</head>\n<body>\n' +
    header() +
    '<section class="hero">\n' +
    '  <div class="freq-tag" data-i18n>' + esc(a.hero_freq) + "</div>\n" +
    '  <div class="freq-tag" lang="en" data-i18n>' + esc(a.hero_freq_en) + "</div>\n" +
    '  <h1><em data-i18n>' + esc(a.hero_title) + '</em><em lang="en" data-i18n>' + esc(a.hero_title_en) + "</em></h1>\n" +
    '  <p class="lede" data-i18n>' + esc(a.hero_lede) + "</p>\n" +
    '  <p class="lede" lang="en" data-i18n>' + esc(a.hero_lede_en) + "</p>\n" +
    heroImg(a) +
    "</section>\n\n" +
    '<section>\n  <div class="wrap">\n' +
    '    <div class="kicker" data-i18n>' + esc(a.intro_kicker) + "</div>\n" +
    '    <div class="kicker" lang="en" data-i18n>' + esc(a.intro_kicker_en) + "</div>\n" +
    '    <h2 class="section-title" data-i18n>' + esc(a.intro_title) + "</h2>\n" +
    '    <h2 class="section-title" lang="en" data-i18n>' + esc(a.intro_title_en) + "</h2>\n" +
    '    <div class="lead">\n' +
    '      <p data-i18n>' + esc(a.intro_p1) + "</p>\n" +
    '      <p lang="en" data-i18n>' + esc(a.intro_p1_en) + "</p>\n" +
    '      <p data-i18n>' + esc(a.intro_p2) + "</p>\n" +
    '      <p lang="en" data-i18n>' + esc(a.intro_p2_en) + "</p>\n" +
    "    </div>\n  </div>\n</section>\n\n" +
    '<section>\n  <div class="wrap">\n' +
    '    <div class="kicker" data-i18n>' + esc(a.columns_kicker) + "</div>\n" +
    '    <div class="kicker" lang="en" data-i18n>' + esc(a.columns_kicker_en) + "</div>\n" +
    '    <h2 class="section-title" data-i18n>' + esc(a.columns_title) + "</h2>\n" +
    '    <h2 class="section-title" lang="en" data-i18n>' + esc(a.columns_title_en) + "</h2>\n" +
    '    <div class="grid cols-2">\n' + cols + "    </div>\n  </div>\n</section>\n\n" +
    '<section>\n  <div class="wrap">\n' +
    '    <div class="kicker" data-i18n>' + esc(a.serial_kicker) + "</div>\n" +
    '    <div class="kicker" lang="en" data-i18n>' + esc(a.serial_kicker_en) + "</div>\n" +
    '    <h2 class="section-title" data-i18n>' + esc(a.serial_title) + "</h2>\n" +
    '    <h2 class="section-title" lang="en" data-i18n>' + esc(a.serial_title_en) + "</h2>\n" +
    '    <div class="lead">\n' +
    '      <p data-i18n>' + esc(a.serial_lead) + "</p>\n" +
    '      <p lang="en" data-i18n>' + esc(a.serial_lead_en) + "</p>\n" +
    "    </div>\n" +
    '    <div class="grid cols-3">\n' + chars + "    </div>\n" +
    '    <blockquote class="quote" data-i18n>' + esc(a.serial_quote) + "</blockquote>\n" +
    '    <blockquote class="quote" lang="en" data-i18n>' + esc(a.serial_quote_en) + "</blockquote>\n" +
    "  </div>\n</section>\n\n" +
    footer(data) +
    '<script src="js/i18n.js"></script>\n</body>\n</html>\n'
  );
}

function buildPrograms(data) {
  var p = data.programs || {};
  var progs = (p.programs || [])
    .map(function (pg) {
      var feat = (pg.features || [])
        .map(function (f, idx) {
          return "          <li data-i18n>" + esc(f) + "</li>\n          <li lang=\"en\" data-i18n>" + esc((pg.features_en || [])[idx] || f) + "</li>\n";
        })
        .join("");
      return (
        '      <div class="program">\n        <div class="p-head">\n' +
        '          <span class="pill" data-i18n>' + esc(pg.pill) + "</span>\n" +
        '          <span class="pill" lang="en" data-i18n>' + esc(pg.pill_en) + "</span>\n" +
        "          <h2>" + esc(pg.name) + "</h2>\n" +
        '          <p class="tagline" data-i18n>' + esc(pg.tagline) + "</p>\n" +
        '          <p class="tagline" lang="en" data-i18n>' + esc(pg.tagline_en) + "</p>\n" +
        "        </div>\n        <div class=\"p-body\">\n" +
        imgTag(pg) +
        '          <p data-i18n>' + esc(pg.body) + "</p>\n" +
        '          <p lang="en" data-i18n>' + esc(pg.body_en) + "</p>\n" +
        "          <ul>\n" + feat + "          </ul>\n        </div>\n        <div class=\"p-foot\">\n" +
        '          <span class="price" data-i18n>' + esc(pg.price) + "</span>\n" +
        '          <span class="price na" lang="en" data-i18n>' + esc(pg.price_en) + "</span>\n" +
        '          <a class="btn" href="contact.html" data-i18n>' + esc(pg.call) + "</a>\n" +
        '          <a class="btn" href="contact.html" lang="en" data-i18n>' + esc(pg.call_en) + "</a>\n" +
        "        </div>\n      </div>\n"
      );
    })
    .join("");
  return (
    '<!DOCTYPE html>\n<html lang="ru">\n<head>\n' +
    '<meta charset="UTF-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
    "<title>" + esc(p.title || "Программы") + "</title>\n" +
    '<meta name="description" content="' + esc(p.meta_desc || "") + '">\n' +
    '<link rel="stylesheet" href="css/style.css">\n</head>\n<body>\n' +
    header() +
    '<section class="hero">\n' +
    '  <div class="freq-tag" data-i18n>' + esc(p.hero_freq) + "</div>\n" +
    '  <div class="freq-tag" lang="en" data-i18n>' + esc(p.hero_freq_en) + "</div>\n" +
    '  <h1><em data-i18n>' + esc(p.hero_title) + '</em><em lang="en" data-i18n>' + esc(p.hero_title_en) + "</em></h1>\n" +
    '  <p class="lede" data-i18n>' + esc(p.hero_lede) + "</p>\n" +
    '  <p class="lede" lang="en" data-i18n>' + esc(p.hero_lede_en) + "</p>\n" +
    heroImg(p) +
    "</section>\n\n" +
    '<section>\n  <div class="wrap">\n    <div class="program-grid">\n' + progs + "    </div>\n  </div>\n</section>\n\n" +
    footer(data) +
    '<script src="js/i18n.js"></script>\n</body>\n</html>\n'
  );
}

function buildContact(data) {
  var c = data.contact || {};
  return (
    '<!DOCTYPE html>\n<html lang="ru">\n<head>\n' +
    '<meta charset="UTF-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
    "<title>" + esc(c.title || "Контакты") + "</title>\n" +
    '<meta name="description" content="' + esc(c.meta_desc || "") + '">\n' +
    '<link rel="stylesheet" href="css/style.css">\n</head>\n<body>\n' +
    header() +
    '<section class="hero">\n' +
    '  <div class="freq-tag" data-i18n>' + esc(c.hero_freq) + "</div>\n" +
    '  <div class="freq-tag" lang="en" data-i18n>' + esc(c.hero_freq_en) + "</div>\n" +
    '  <h1><em data-i18n>' + esc(c.hero_title) + '</em><em lang="en" data-i18n>' + esc(c.hero_title_en) + "</em></h1>\n" +
    '  <p class="lede" data-i18n>' + esc(c.hero_lede) + "</p>\n" +
    '  <p class="lede" lang="en" data-i18n>' + esc(c.hero_lede_en) + "</p>\n" +
    heroImg(c) +
    "</section>\n\n" +
    '<section>\n  <div class="wrap">\n    <div class="grid cols-2">\n' +
    '      <div class="card">\n        <h3 data-i18n>' + esc(c.card1_title) + "</h3>\n" +
    '        <h3 lang="en" data-i18n>' + esc(c.card1_title_en) + "</h3>\n" +
    '        <p data-i18n>' + esc(c.card1_text) + "</p>\n" +
    '        <p lang="en" data-i18n>' + esc(c.card1_text_en) + "</p>\n" +
    '        <p data-i18n>Email: <a href="mailto:' + esc(c.card1_email) + '">' + esc(c.card1_email) + "</a></p>\n" +
    "      </div>\n" +
    '      <div class="card">\n        <h3 data-i18n>' + esc(c.card2_title) + "</h3>\n" +
    '        <h3 lang="en" data-i18n>' + esc(c.card2_title_en) + "</h3>\n" +
    '        <p data-i18n>' + esc(c.card2_text) + "</p>\n" +
    '        <p lang="en" data-i18n>' + esc(c.card2_text_en) + "</p>\n" +
    '        <p data-i18n>Email: <a href="mailto:' + esc(c.card2_email) + '">' + esc(c.card2_email) + "</a></p>\n" +
    "      </div>\n" +
    "    </div>\n\n" +
    '    <div class="kicker" style="margin-top:46px" data-i18n>' + esc(c.form_kicker) + "</div>\n" +
    '    <div class="kicker" style="margin-top:46px" lang="en" data-i18n>' + esc(c.form_kicker_en) + "</div>\n" +
    '    <form class="card" style="margin-top:14px;max-width:640px" id="contactForm">\n      <div style="display:grid;gap:14px">\n' +
    '        <div><label for="cf-name" data-i18n>' + esc(c.form_name) + '</label><label for="cf-name" lang="en" data-i18n>' + esc(c.form_name_en) + "</label><br>\n" +
    '          <input id="cf-name" type="text" style="width:100%;padding:10px;margin-top:6px;background:#202832;border:1px solid var(--line);color:var(--ivory);border-radius:6px">\n        </div>\n' +
    '        <div><label for="cf-email" data-i18n>Email</label><br>\n          <input id="cf-email" type="email" style="width:100%;padding:10px;margin-top:6px;background:#202832;border:1px solid var(--line);color:var(--ivory);border-radius:6px">\n        </div>\n' +
    '        <div><label for="cf-msg" data-i18n>' + esc(c.form_msg) + '</label><label for="cf-msg" lang="en" data-i18n>' + esc(c.form_msg_en) + "</label><br>\n" +
    '          <textarea id="cf-msg" rows="5" style="width:100%;padding:10px;margin-top:6px;background:#202832;border:1px solid var(--line);color:var(--ivory);border-radius:6px"></textarea>\n        </div>\n' +
    "        <div>\n          <button class=\"btn solid\" type=\"submit\" data-i18n>" + esc(c.form_btn) + "</button>\n" +
    '          <button class="btn solid" type="submit" lang="en" data-i18n>' + esc(c.form_btn_en) + "</button>\n        </div>\n" +
    '        <p id="formNote" class="hidden" style="color:var(--gold)" data-i18n>' + esc(c.form_note) + "</p>\n" +
    '        <p id="formNote" class="hidden" style="color:var(--gold)" lang="en" data-i18n>' + esc(c.form_note_en) + "</p>\n" +
    "      </div>\n    </form>\n  </div>\n</section>\n\n" +
    footer(data) +
    '<script src="js/i18n.js"></script>\n<script>\n(function () {\n  "use strict";\n  var form = document.getElementById("contactForm");\n  if (!form) return;\n  form.addEventListener("submit", function (e) {\n    e.preventDefault();\n    var n = document.getElementById("formNote");\n    if (n) n.classList.remove("hidden");\n  });\n})();\n</script>\n</body>\n</html>\n'
  );
}

function header() {
  return `<header class="site">
  <nav class="nav">
    <a class="brand" href="index.html" aria-label="Частота 99.1">
      <span class="name">Частота 99.1</span>
      <span class="freq">Маяк для заблудших</span>
    </a>
    <div class="nav-links">
      <a href="index.html" data-i18n>Главная</a>
      <a href="index.html" lang="en" data-i18n>Home</a>
      <a href="about.html" data-i18n>О проекте</a>
      <a href="about.html" lang="en" data-i18n>About</a>
      <a href="programs.html" data-i18n>Программы</a>
      <a href="programs.html" lang="en" data-i18n>Programs</a>
      <a href="stories.html" data-i18n>Истории</a>
      <a href="stories.html" lang="en" data-i18n>Stories</a>
      <a href="texts.html" data-i18n>Тексты</a>
      <a href="texts.html" lang="en" data-i18n>Texts</a>
      <a href="posts.html" data-i18n>Посты</a>
      <a href="posts.html" lang="en" data-i18n>Posts</a>
      <a href="contact.html" data-i18n>Контакты</a>
      <a href="contact.html" lang="en" data-i18n>Contact</a>
      <div class="lang-switch" role="group" aria-label="Язык / Language">
        <button data-lang="ru" aria-pressed="true">RU</button>
        <button data-lang="en" aria-pressed="false">EN</button>
      </div>
    </div>
  </nav>
</header>`;
}

function sendJSON(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
  res.end(body);
}

function readBody(req, cb) {
  let d = "";
  req.on("data", (c) => (d += c));
  req.on("end", () => cb(d));
}

// Режим CLI: осуществить пересборку всех статичных HTML из data.json без запуска сервера.
// Запуск: node server.js --build
if (!module.parent && process.argv.indexOf("--build") !== -1) {
  try {
    const data = readJSON();
    fs.writeFileSync(STORIES_FILE, buildStories(data), "utf8");
    fs.writeFileSync(TEXTS_FILE, buildTexts(data), "utf8");
    fs.writeFileSync(POSTS_FILE, buildPosts(data), "utf8");
    fs.writeFileSync(INDEX_FILE, buildIndex(data), "utf8");
    fs.writeFileSync(ABOUT_FILE, buildAbout(data), "utf8");
    fs.writeFileSync(PROGRAMS_FILE, buildPrograms(data), "utf8");
    fs.writeFileSync(CONTACT_FILE, buildContact(data), "utf8");
    console.log("Сайт пересобран из data.json");
    process.exit(0);
  } catch (e) {
    console.error("Ошибка пересборки:", (e && e.message) || e);
    process.exit(1);
  }
}

const server = http.createServer(function (req, res) {
  const url = req.url.split("?")[0];

  // Отдать data.json напрямую (для страниц, которые читают его в браузере)
  if (req.method === "GET" && url === "/data.json") {
    try {
      const body = fs.readFileSync(DATA_FILE, "utf8");
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(body);
    } catch (e) {
      res.writeHead(500);
      res.end("data.json not found");
    }
    return;
  }

  // API: вернуть данные
  if (req.method === "GET" && url === "/api/data") {
    return sendJSON(res, 200, readJSON());
  }

  // API: загрузка изображения (multipart/form-data с полем file)
  if (req.method === "POST" && url === "/api/upload") {
    return readBody(req, function (raw) {
      try {
        const m = /name="file"[^>]*filename="([^"]+)"/.exec(raw);
        if (!m) return sendJSON(res, 400, { ok: false, error: "Поле file не найдено" });
        const fname = m[1];
        const ext = (path.extname(fname) || "").replace(/^\./, "").toLowerCase();
        if (["jpg","jpeg","png","gif","webp","svg","avif"].indexOf(ext) === -1) {
          return sendJSON(res, 400, { ok: false, error: "Недопустимый тип файла: " + (ext || "?") });
        }
        // тело после пустой строки (CRLF CRLF), отделяем бинарные данные от multipart-обрамления
        const idx = raw.indexOf("\r\n\r\n");
        if (idx < 0) return sendJSON(res, 400, { ok: false, error: "Некорректный multipart" });
        let data = raw.slice(idx + 4);
        const end = data.indexOf("\r\n--");
        if (end > -1) data = data.slice(0, end);
        const finalName = Date.now() + "-" + safeName(path.basename(fname, "." + ext)) + "." + ext;
        if (!fs.existsSync(IMAGES_DIR)) fs.mkdirSync(IMAGES_DIR, { recursive: true });
        fs.writeFileSync(path.join(IMAGES_DIR, finalName), Buffer.from(data.replace(/\s+$/g, ""), "binary"), "binary");
        return sendJSON(res, 200, { ok: true, url: "images/" + finalName });
      } catch (e) {
        return sendJSON(res, 500, { ok: false, error: String((e && e.message) || e) });
      }
    });
  }

  // API: сохранить и опубликовать
  if (req.method === "POST" && url === "/api/publish") {
    return readBody(req, function (body) {
      try {
        const data = JSON.parse(body);
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
        fs.writeFileSync(STORIES_FILE, buildStories(data), "utf8");
        fs.writeFileSync(TEXTS_FILE, buildTexts(data), "utf8");
        fs.writeFileSync(POSTS_FILE, buildPosts(data), "utf8");
        fs.writeFileSync(INDEX_FILE, buildIndex(data), "utf8");
        fs.writeFileSync(ABOUT_FILE, buildAbout(data), "utf8");
        fs.writeFileSync(PROGRAMS_FILE, buildPrograms(data), "utf8");
        fs.writeFileSync(CONTACT_FILE, buildContact(data), "utf8");

        // Запускаем deploy.cmd (git push)
        const r = spawnSync("cmd.exe", ["/c", DEPLOY], { cwd: ROOT, encoding: "utf8", timeout: 60000 });
        const out = (r.stdout || "") + (r.stderr || "");
        return sendJSON(res, 200, { ok: true, output: out });
      } catch (e) {
        return sendJSON(res, 500, { ok: false, error: String((e && e.message) || e) });
      }
    });
  }

  // Панель управления
  if (req.method === "GET" && url === "/") {
    fs.readFile(path.join(ROOT, "editor.html"), function (err, html) {
      if (err) {
        res.writeHead(404);
        return res.end("editor.html not found");
      }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
    });
    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, function () {
  console.log("Панель управления «Частота 99.1» работает:");
  console.log("  Откройте в браузере:  http://localhost:" + PORT + "/");
});

function stop() {
  server.close(() => process.exit(0));
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);