(function () {
  var ATTR_KEY = "chc_attribution";
  var CONSENT_KEY = "chc_cookie_consent";
  var TRACKED_PARAMS = [
    "gclid",
    "gbraid",
    "wbraid",
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content"
  ];

  function readStoredAttribution() {
    try {
      var raw = sessionStorage.getItem(ATTR_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function captureAttribution() {
    var stored = readStoredAttribution();
    var params = new URLSearchParams(window.location.search);
    var changed = false;

    for (var i = 0; i < TRACKED_PARAMS.length; i += 1) {
      var key = TRACKED_PARAMS[i];
      var val = params.get(key);
      if (val) {
        stored[key] = val;
        changed = true;
      }
    }

    if (changed) {
      try {
        sessionStorage.setItem(ATTR_KEY, JSON.stringify(stored));
      } catch (e) {}
    }

    return stored;
  }

  function decorateOutboundGoLinks(attribution) {
    var keys = Object.keys(attribution);
    if (keys.length === 0) return;

    var links = document.querySelectorAll('a[href*="/go/"]');
    for (var i = 0; i < links.length; i += 1) {
      var link = links[i];
      try {
        var url = new URL(link.getAttribute("href"), window.location.origin);
        for (var j = 0; j < keys.length; j += 1) {
          var paramKey = keys[j];
          if (attribution[paramKey] && !url.searchParams.has(paramKey)) {
            url.searchParams.set(paramKey, attribution[paramKey]);
          }
        }
        link.setAttribute("href", url.pathname + url.search + url.hash);
      } catch (e) {}
    }
  }

  function initMobileMenu() {
    var toggle = document.querySelector("[data-nav-toggle]");
    var mobileNav = document.getElementById("mobile-nav");
    if (!toggle || !mobileNav) return;

    function closeMenu() {
      toggle.setAttribute("aria-expanded", "false");
      mobileNav.hidden = true;
    }

    toggle.addEventListener("click", function () {
      var expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", expanded ? "false" : "true");
      mobileNav.hidden = expanded;
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !mobileNav.hidden) {
        closeMenu();
        toggle.focus();
      }
    });

    var navLinks = mobileNav.querySelectorAll("a");
    for (var i = 0; i < navLinks.length; i += 1) {
      navLinks[i].addEventListener("click", closeMenu);
    }
  }

  function initProductSearch() {
    var input = document.querySelector("[data-search-input]");
    var cards = document.querySelectorAll("[data-product-card]");
    var emptyState = document.querySelector("[data-search-empty]");
    if (!input || cards.length === 0) return;

    function filterCards() {
      var query = String(input.value || "").trim().toLowerCase();
      var visible = 0;

      for (var i = 0; i < cards.length; i += 1) {
        var card = cards[i];
        var haystack = [
          card.getAttribute("data-name") || "",
          card.getAttribute("data-category") || "",
          card.getAttribute("data-summary") || ""
        ]
          .join(" ")
          .toLowerCase();

        var match = query === "" || haystack.indexOf(query) !== -1;
        card.hidden = !match;
        if (match) visible += 1;
      }

      if (emptyState) {
        emptyState.hidden = visible > 0;
      }
    }

    input.addEventListener("input", filterCards);
  }

  function loadOptionalTags() {
    var cfg = window.CHC_CONFIG || {};
    var tagId = cfg.ga4MeasurementId || cfg.googleAdsConversionId || "";
    if (!tagId) return;

    if (document.getElementById("chc-gtag-script")) return;
    var s = document.createElement("script");
    s.id = "chc-gtag-script";
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(tagId);
    document.head.appendChild(s);

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    window.gtag("js", new Date());
    if (cfg.ga4MeasurementId) {
      window.gtag("config", cfg.ga4MeasurementId);
    }
    if (cfg.googleAdsConversionId) {
      window.gtag("config", cfg.googleAdsConversionId);
    }
  }

  function initCookieBanner() {
    var banner = document.getElementById("cookie-banner");
    var storedConsent = "";
    try {
      storedConsent = localStorage.getItem(CONSENT_KEY) || "";
    } catch (e) {}

    if (storedConsent === "all") {
      loadOptionalTags();
    }

    if (!banner || storedConsent) return;

    banner.hidden = false;

    var buttons = banner.querySelectorAll("[data-cookie-accept]");
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function (event) {
        var choice = event.currentTarget.getAttribute("data-cookie-accept") || "essential";
        try {
          localStorage.setItem(CONSENT_KEY, choice);
        } catch (e) {}
        banner.hidden = true;
        if (choice === "all") {
          loadOptionalTags();
        }
      });
    }
  }

  var attribution = captureAttribution();
  decorateOutboundGoLinks(attribution);
  initMobileMenu();
  initProductSearch();
  initCookieBanner();
})();
