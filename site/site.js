if (!document.documentElement.classList.contains("redirecting")) {
  // Keep native anchor focus/history, but never animate a restored URL.
  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
        !event.target.closest('a[href^="#"]')) return;
    const root = document.documentElement;
    root.classList.add("navigating");
    requestAnimationFrame(() => root.classList.remove("navigating"));
  });

  for (const link of document.querySelectorAll(".languages a")) {
    link.search = "?lang=" + link.hreflang;
  }

  document.addEventListener("focusin", ({ target }) => {
    if (target.matches(".nav a:focus-visible") && matchMedia("(max-width: 860px)").matches) {
      target.scrollIntoView({ block: "nearest", inline: "nearest" });
      return;
    }
    if (!target.matches("summary:focus-visible")) return;
    requestAnimationFrame(() => {
      if (target !== document.activeElement) return;
      const { top, bottom } = target.getBoundingClientRect();
      if (top < 8 || bottom > innerHeight - 8) target.scrollIntoView({ block: "center" });
    });
  });

  const intro = document.querySelector("#hyperdrive-template");
  document.querySelector(".departure").after(intro.content.cloneNode(true));

  import("./hyperdrive/flight.js").catch(error => {
    document.documentElement.classList.remove("preflight");
    console.warn("Intro unavailable", error);
  });
}
