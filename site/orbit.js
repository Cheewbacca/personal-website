const ship = document.querySelector(".ship");
const art = document.querySelector(".art");
const opening = document.getElementById("top");
const screenElement = document.querySelector(".screen");
const chapters = [...document.querySelectorAll(".chapter")];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 860px)");
let courier;
const hint = document.querySelector(".launch-hint");
const back = document.querySelector(".return-top");
let launchScale, bottom, drag, flight, animation, power = 0;

let waypoints = [];
let frame = 0;
let position = 0;
let lastTime = 0;
let width, height, hold;

const sabers = document.querySelector(".sabers");
const saberLinks = [opening, ...chapters].map(section => {
  const source = section === opening ? back : document.querySelector(`.nav a[href="#${section.id}"]`);
  const link = document.createElement("a");
  link.href = "#" + section.id;
  const label = document.createElement("span");
  label.textContent = (source ?? section.querySelector("h2")).textContent.replace(/^↑\s*/, "");
  link.append(label, document.createElement("i"));
  sabers?.append(link);
  link.addEventListener("pointerenter", () => link.classList.remove("dismissed"));
  link.addEventListener("focus", () => link.classList.remove("dismissed"));
  return link;
});

let chapterTops = [];
let currentSaberIndex = -1;
function updateSabers() {
  if (!sabers) return;
  const middle = scrollY + height / 2;
  const index = narrow.matches || flight ? -1 : chapterTops.findLastIndex(top => top <= middle) + 1;
  if (currentSaberIndex === index) return;
  currentSaberIndex = index;
  sabers.hidden = index <= 0 || index === saberLinks.length - 1;
  for (const [i, link] of saberLinks.entries()) {
    link.classList.toggle("lit", !sabers.hidden && i <= index);
    if (!sabers.hidden && i === index) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

function measure() {
  resetLaunch();
  width = document.documentElement.clientWidth;
  height = document.getElementById("stars").clientHeight;
  sky?.resize();
  courier?.resize();
  const mobile = narrow.matches;
  const desert = document.body.dataset.direction === "horizon";
  const top = document.querySelector(".header").offsetHeight;
  hold = chapters[0].offsetTop - screenElement.offsetHeight;
  chapterTops = chapters.map(section => section.offsetTop);
  updateSabers();
  const center = mobile || !desert
    ? top + art.offsetTop + art.offsetHeight * .50
    : height * .62;

  waypoints = [{
    scroll: 0,
    x: desert ? (mobile ? .40 : .71) : (mobile ? .55 : .61),
    y: center,
    scale: desert ? 1 : .84,
    yaw: -43, pitch: 22, bank: desert ? -4 : 4
  }];
  if (hold > 0) {
    waypoints.push({
      scroll: hold,
      x: mobile ? .64 : .83,
      y: center - Math.min(art.offsetHeight * .18, height * .13),
      scale: .49,
      yaw: 9, pitch: 8, bank: -10
    });
  }
  for (const [index, section] of chapters.entries()) {
    const left = section.classList.contains("right");
    waypoints.push({
      scroll: chapterTops[index],
      x: left ? (mobile ? .39 : .27) : (mobile ? .64 : .74),
      y: height * (mobile ? .795 : .52),
      scale: [1.08, .81, .94, .76, .95, .62][index],
      yaw: [115, 226, 318, 398, 318, 432][index],
      pitch: [31, 57, -15, 42, 16, 22][index],
      bank: [8, -11, 6, -8, 6, -5][index]
    });
  }
  launchScale = Math.min(.8, height * (mobile ? .226 : .42) / ship.offsetWidth);
  bottom = document.documentElement.scrollHeight - innerHeight;
  cancelAnimationFrame(frame);
  position = reduced.matches ? 0 : Math.max(0, scrollY);
  render(position);
}

function render(scroll, flying = false) {
  frame = 0;
  sky?.draw(scroll);
  const next = waypoints.findIndex(point => point.scroll > scroll);
  const end = next < 0 ? waypoints.length - 1 : next;
  const from = waypoints[end - 1];
  const to = waypoints[end];
  const fraction = Math.min(1, (scroll - from.scroll) / (to.scroll - from.scroll));
  const ease = fraction * fraction * (3 - 2 * fraction);
  const departing = hold > 0 && end === 1;
  const flyby = departing ? 0 : Math.sin(Math.PI * fraction) ** 2;
  const mix = key => from[key] + (to[key] - from[key]) * ease;

  // The pilot's course bends across the empty gap between successive text blocks.
  // Only blend the last stretch into the launch pose.
  const remaining = bottom - scroll;
  const t = courier?.available && !reduced.matches ? Math.max(0, Math.min(1, 1 - remaining / (height * .20))) : 0;
  const dock = t * t * (3 - 2 * t);
  const blend = (a, b) => a + (b - a) * dock;
  const ready = dock > .999 && remaining <= 1 && !flight;
  ship.classList.toggle("ready", ready);
  hint.textContent = ready ? hint.dataset.pull : "";
  const x = width * blend(mix("x"), narrow.matches ? .5 : .74);
  const y = blend(mix("y"), height * (narrow.matches ? .747 : .49)) - height * flyby * (narrow.matches ? .22 : .06);
  const scale = blend(mix("scale"), launchScale) * (1 - .53 * flyby);
  const roll = mix("bank") + (to.x > from.x ? -12 : 12) * flyby;
  if (!flying) {
    courier?.draw(blend(mix("yaw"), 360), blend(mix("pitch"), courier.elevation), blend(-roll, 0));
    // The opening poster already includes the model's bank and perspective.
    ship.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${scale})`;
    ship.classList.toggle("positioned", scroll === 0 || !!courier || ship.classList.contains("fallback"));
  }
  const progress = Math.min(scroll / (height + hold), 1);
  const launch = hold ? Math.min(scroll / hold, 1) : 0;
  art.style.transform = `translateY(${progress * 12}%) scale(${1 + launch * .10 + progress * .16})`;
  art.style.filter = `brightness(${1 - progress * progress})`;
}

// Ease wheel notches while keeping direct anchor jumps in sync with the text.
function advance(time) {
  const target = Math.max(0, scrollY);
  const delta = target - position;
  const elapsed = Math.max(1, time - lastTime);
  lastTime = time;
  if (Math.abs(delta) > height * .48 || Math.abs(delta) < .5) {
    position = target;
  } else {
    position += delta * (1 - Math.exp(-elapsed / 48));
  }
  render(position);
  if (position !== target) frame = requestAnimationFrame(advance);
}

addEventListener("scroll", () => {
  updateSabers();
  if (frame || reduced.matches || flight) return;
  if (drag || animation) resetLaunch();
  lastTime = performance.now() - 12;
  frame = requestAnimationFrame(advance);
}, { passive: true });
function resetLaunch() {
  cancelAnimationFrame(animation);
  animation = flight = drag = null;
  ship.classList.remove("flying");
  power = 0;
  ship.style.translate = ship.style.opacity = "";
  courier?.burn(0);
}

function paintThrust(time) {
  ship.style.translate = "0 " + power * Math.min(42, height * .04) + "px";
  courier.burn(power, time);
}

function thrust(time) {
  paintThrust(time);
  animation = requestAnimationFrame(thrust);
}

function abortPull() {
  if (!drag) return;
  drag = null;
  hint.textContent = hint.dataset.pull;
  cancelAnimationFrame(animation);
  const initial = power;
  const start = performance.now();
  function settle(time) {
    power = initial * Math.max(0, 1 - (time - start) / 200) ** 2;
    if (!power) return resetLaunch();
    paintThrust(time);
    animation = requestAnimationFrame(settle);
  }
  animation = requestAnimationFrame(settle);
}

function returnHome() {
  cancelAnimationFrame(frame);
  frame = 0;
  resetLaunch();
  window.scrollTo({top: 0, behavior: "instant"});
  position = 0;
  render(0);
  history.replaceState(null, "", "#top");
  opening.focus({preventScroll: true});
}

function launchShip() {
  if (flight) return;
  if (reduced.matches || !courier?.available || !ship.classList.contains("ready")) return returnHome();
  cancelAnimationFrame(animation);
  cancelAnimationFrame(frame);
  drag = null;
  flight = { start: performance.now(), scroll: scrollY };
  updateSabers();
  ship.classList.replace("ready", "flying");
  hint.textContent = "";
  const offset = power * Math.min(42, height * .04);
  function fly(time) {
    const f = Math.max(0, (time - flight.start) / 1550);
    if (f >= 1) return returnHome();
    const progress = f * f * (3 - 2 * f);
    window.scrollTo({top: flight.scroll * (1 - progress), behavior: "instant"});
    position = scrollY;
    render(position, f < .74);
    if (f < .74) {
      ship.style.translate = "0 " + (offset - height * 2.65 * f * f) + "px";
      courier.burn(1, time);
    } else {
      ship.classList.remove("flying");
      courier.burn(0);
      ship.style.translate = "";
      ship.style.opacity = Math.min(1, (f - .74) / .22);
    }
    animation = requestAnimationFrame(fly);
  }
  animation = requestAnimationFrame(fly);
}

back.addEventListener("click", event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  launchShip();
});
ship.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button || drag || !ship.classList.contains("ready")) return;
  cancelAnimationFrame(frame);
  frame = 0;
  resetLaunch();
  ship.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, y: event.clientY };
  animation = requestAnimationFrame(thrust);
});
function pull(event) {
  if (drag?.id !== event.pointerId) return;
  power = Math.max(0, Math.min(1, (event.clientY - drag.y) / Math.min(112, height * .13)));
  hint.textContent = power >= .55 ? hint.dataset.release : hint.dataset.pull;
}
ship.addEventListener("pointermove", pull);
ship.addEventListener("pointerup", event => {
  if (drag?.id !== event.pointerId) return;
  pull(event);
  if (power >= .55) launchShip();
  else abortPull();
});
for (const type of ["pointercancel", "lostpointercapture"]) {
  ship.addEventListener(type, event => {
    if (event.pointerId === drag?.id) abortPull();
  });
}
addEventListener("blur", abortPull);
addEventListener("keydown", event => {
  if (event.key === "Escape") {
    abortPull();
    sabers?.querySelectorAll("a:hover, a:focus").forEach(link => link.classList.add("dismissed"));
  }
});
ship.addEventListener("webglcontextlost", measure, true);
ship.addEventListener("webglcontextrestored", () => requestAnimationFrame(measure), true);
const observer = new ResizeObserver(measure);
observer.observe(screenElement);
chapters.forEach(section => observer.observe(section));
addEventListener("resize", measure);
reduced.addEventListener("change", measure);
measure();

// Native fragment navigation and scroll restoration can follow the initial layout.
addEventListener("pageshow", measure);
function prepareShip() {
  // Restored scroll positions need their own pose. Keep an already visible
  // opening poster in place while the first gesture initializes WebGL.
  const showFallback = () => ship.classList.add("fallback", "positioned");
  const timeout = setTimeout(showFallback, preflightDeadline - performance.now());
  const events = ["pointerdown", "wheel", "keydown", "scroll"];
  if (!scrollY && !location.hash && !reduced.matches) {
    for (const type of events) addEventListener(type, onGesture, { passive: true });
  } else {
    loadCourier();
  }

  function onGesture() {
    for (const type of events) removeEventListener(type, onGesture);
    if (ship.classList.contains("positioned")) showFallback();
    loadCourier();
  }

  async function loadCourier() {
    try {
      const { createCourier } = await import("./courier.js");
      courier = createCourier(ship);
      if (!courier) return showFallback();
      courier.resize();
      render(position);
      ship.classList.add("rendered");
    } catch (error) {
      showFallback();
      console.warn("Static ship only", error);
    } finally {
      clearTimeout(timeout);
    }
  }
}

if (document.body.dataset.direction === "module") prepareShip();
