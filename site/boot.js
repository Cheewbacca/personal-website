// Decide what to show before the browser paints either language.
const preflightDeadline = performance.now() + 1200;
const manualChoice = new URLSearchParams(location.search).has("lang");
const pageLanguage = document.documentElement.lang;
const languagePreferenceKey = "site-language";
const supportedLanguages = ["en", "uk"];

function preferredLanguage() {
  const current = new URL(location.href);
  if (current.searchParams.get("lang") === pageLanguage) {
    try {
      localStorage.setItem(languagePreferenceKey, pageLanguage);
    } catch {
      // The manual choice still applies to this visit.
    }
    current.searchParams.delete("lang");
    history.replaceState(history.state, "", current);
    return pageLanguage;
  }

  let savedLanguage;
  try {
    savedLanguage = localStorage.getItem(languagePreferenceKey);
  } catch {
    // Browser preferences are still available without storage.
  }
  if (supportedLanguages.includes(savedLanguage)) return savedLanguage;

  const preferences = navigator.languages?.length ? navigator.languages : [navigator.language];
  return preferences
    .map(language => language?.toLowerCase().split("-")[0])
    .find(language => supportedLanguages.includes(language)) ?? "en";
}

const preference = preferredLanguage();
if (pageLanguage === "en" && preference === "uk") {
  document.documentElement.classList.add("redirecting");
  location.replace("./ua/" + location.search + location.hash);
} else if (!manualChoice && !location.hash && !document.hidden &&
           !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  try {
    const launchKey = "hyperdrive-launch-portfolio";
    if (!sessionStorage.getItem(launchKey)) {
      sessionStorage.setItem(launchKey, "yes");
      document.documentElement.classList.add("preflight");
      const reveal = () => document.documentElement.classList.remove("preflight");
      setTimeout(reveal, preflightDeadline - performance.now());
      for (const type of ["pointerdown", "keydown", "scroll", "pagehide"]) {
        addEventListener(type, reveal, { once: true, passive: true });
      }
    }
  } catch {}
}

if ("IntersectionObserver" in window && !location.hash) {
  document.documentElement.classList.add("defer-about", "defer-contact");
  document.addEventListener("DOMContentLoaded", () => {
    const landscapes = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        document.documentElement.classList.remove("defer-" + target.id);
        landscapes.unobserve(target);
      }
    }, { rootMargin: "20% 0px" });
    landscapes.observe(document.getElementById("about"));
    landscapes.observe(document.getElementById("contact"));
  });
}

// Draw the same sky before any deferred scripts or WebGL work.
function createSky(stars) {
  const context = stars.getContext("2d");
  if (!context) return;
  let width, height, field;
  function createField() {
    lastScroll = undefined;
    width = document.documentElement.clientWidth;
    height = stars.clientHeight;
    const ratio = Math.min(devicePixelRatio, 2);
    stars.width = Math.round(width * ratio);
    stars.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    let seed = 62;
    const random = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    field = Array.from({ length: Math.min(2800, Math.round(width * height / 670)) }, () => {
      const x = random() * width;
      const y = random() * height;
      const brightness = random() ** 3;
      return { x, y, brightness };
    });
  }

  let lastScroll;
  function drawSky(scroll) {
    if (lastScroll === scroll) return;
    lastScroll = scroll;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "white";
    for (const { x, y, brightness } of field) {
      const depth = .025 + brightness * .10;
      const top = ((y - scroll * depth) % height + height) % height;
      const left = (x + scroll * depth * .25) % width;
      context.globalAlpha = .25 + brightness * .73;
      context.beginPath();
      context.arc(left, top, .38 + .82 * brightness, 0, 2 * Math.PI);
      context.fill();
    }
  }

  createField();
  drawSky(scrollY);
  return {
    draw: drawSky,
    resize() {
      if (width !== document.documentElement.clientWidth || height !== stars.clientHeight ||
          stars.width !== Math.round(width * Math.min(devicePixelRatio, 2))) createField();
    }
  };
}
