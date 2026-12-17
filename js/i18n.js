(function () {
  "use strict";
  var LANG_KEY = "chastota991_lang";
  var lang = "ru";
  try {
    lang = localStorage.getItem(LANG_KEY) || "ru";
  } catch (e) {}
  if (lang !== "en") lang = "ru";

  var ruEls = Array.prototype.slice.call(document.querySelectorAll('[data-i18n]:not([lang="en"])'));
  var enEls = Array.prototype.slice.call(document.querySelectorAll('[data-i18n][lang="en"]'));

  function apply() {
    document.documentElement.lang = lang === "en" ? "en" : "ru";
    document.body.classList.toggle("lang-en", lang === "en");
    document.body.classList.toggle("lang-ru", lang === "ru");
    var i;
    for (i = 0; i < ruEls.length; i++) ruEls[i].classList.toggle("hidden", lang === "en");
    for (i = 0; i < enEls.length; i++) enEls[i].classList.toggle("hidden", lang !== "en");
    var btns = document.querySelectorAll(".lang-switch button[data-lang]");
    for (i = 0; i < btns.length; i++) {
      btns[i].classList.toggle("active", btns[i].getAttribute("data-lang") === lang);
      btns[i].setAttribute("aria-pressed", btns[i].getAttribute("data-lang") === lang ? "true" : "false");
    }
  }

  function bind() {
    var btns = document.querySelectorAll(".lang-switch button[data-lang]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function () {
        lang = this.getAttribute("data-lang") === "en" ? "en" : "ru";
        try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
        apply();
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { apply(); bind(); });
  } else {
    apply(); bind();
  }
})();