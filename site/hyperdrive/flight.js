const embeddedScreen = document.querySelector("[data-hyperdrive]");
const screen = embeddedScreen ?? document.querySelector(".screen");
const background = screen.querySelector(".stars");
const flight = screen.querySelector(".flight");
const warp = flight.querySelector(".warp");
const cockpit = flight.querySelector(".cockpit");
const panel = cockpit.getContext("2d");
const artwork = new Image();
const controls = screen.querySelector(".controls");
const soundButton = controls.querySelector(".sound");
const soundLabel = soundButton.querySelector("span");
const control = controls.querySelector(".control");
const label = control.querySelector(".control-label");
const icon = control.querySelector(".control-icon");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const backgroundContext = background?.getContext("2d");
const warpContext = warp.getContext("2d");
const light = flight.querySelector(".light");
const lightContext = light.getContext("2d");
const lit = Boolean(lightContext) && new URLSearchParams(location.search).get("look") !== "flat";
const intro = Boolean(embeddedScreen) || location.pathname === "/intro";
const storageKey = "hyperdrive-launch-" + (embeddedScreen ? "portfolio" : intro ? "three" : lit ? "lit" : "flat");
const uk = embeddedScreen && document.documentElement.lang === "uk";
const strings = {
  "Replay intro": "Повторити вступ",
  "Retry intro": "Повторити спробу",
  "Skip intro": "Пропустити вступ",
  "Play with sound": "Відтворити зі звуком",
  "Mute sound": "Вимкнути звук",
  "Enable sound": "Увімкнути звук",
};
flight.classList.toggle("lit", lit);
light.hidden = !lit;
const automaticStartDeadline = embeddedScreen ? preflightDeadline : performance.now() + 500;
const compare = !embeddedScreen && (location.pathname === "/three" || location.pathname === "/canvas");
const mobileIntro = embeddedScreen && matchMedia("(max-width: 860px)").matches;
let three = !mobileIntro && (intro || location.pathname === "/three");
const versions = screen.querySelector(".versions");
const inspectButton = screen.querySelector(".inspect");
const scrub = screen.querySelector(".scrub");
const slider = scrub?.querySelector("input");
const statusLine = screen.querySelector('[role="status"]');
let scene3D, inspecting = false;
const canvas3D = document.createElement("canvas");
const window2D = flight.querySelector(".window");
const looking = { x: 0, y: 0 };
const leverStartTime = .12;
const leverLockTime = .68;
const ignitionTime = leverLockTime + .14;
const warpTime = ignitionTime + .89;
const endTime = ignitionTime + 1.97;
const lampFadeEnd = 1.15;

let artRequest;
let frame = 0;
let pending = false;
let flightStart = 0;
let requestId = 0;
let distance = 0;
let previousTime = 0;
let width = 1;
let height = 1;
let plateWidth = 0;
let plateHeight = 0;
let streak;
let skyReady = false;

function randomFrom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const random = randomFrom(724);
const particles = Array.from({ length: 2700 }, () => {
  const angle = random() * Math.PI * 2;
  const radius = 0.014 + 0.73 * random() ** 0.68;
  return {
    x: Math.cos(angle) * radius, y: Math.sin(angle) * radius,
    radius, depth: random(), group: Math.floor(random() * 3),
  };
});

function sizeCanvas(canvas, context) {
  const { clientWidth, clientHeight } = canvas;
  const scale = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = Math.max(1, Math.round(clientWidth * scale));
  canvas.height = Math.max(1, Math.round(clientHeight * scale));
  context.setTransform(scale, 0, 0, scale, 0, 0);
  return [clientWidth, clientHeight];
}

function paintBackground() {
  if (!backgroundContext) return;
  const [w, h] = sizeCanvas(background, backgroundContext);
  const next = randomFrom(62);
  const count = Math.min(1100, Math.round(w * h / 950));
  for (let i = 0; i < count; i++) {
    const x = next() * w;
    const y = next() * h;
    const brightness = next() ** 3;
    const radius = 0.34 + 0.86 * brightness;
    backgroundContext.fillStyle = `rgba(255,255,255,${0.16 + 0.76 * brightness})`;
    backgroundContext.beginPath();
    backgroundContext.arc(x, y, radius, 0, Math.PI * 2);
    backgroundContext.fill();
  }
}

function setControl(text, glyph) {
  label.textContent = uk ? strings[text] ?? text : text;
  control.setAttribute("aria-label", label.textContent);
  icon.textContent = glyph;
}

function releaseScene() {
  scene3D?.dispose();
  scene3D = undefined;
  if (embeddedScreen && !canvas3D.hidden) {
    canvas3D.width = canvas3D.height = 1;
    canvas3D.hidden = true;
  }
}

function finish() {
  resetPlayback();
  releaseScene();
}

function resetPlayback() {
  requestId++;
  pending = false;
  cancelAnimationFrame(frame);
  stopSound();
  inspecting = false;
  if (scrub) scrub.hidden = true;
  if (inspectButton) {
    inspectButton.hidden = !compare || reducedMotion.matches;
    inspectButton.textContent = "Inspect";
  }
  frame = 0;
  flight.hidden = true;
  if (embeddedScreen) setSound(false);
  screen.dataset.flight = "rest";
  setControl("Replay intro", "↻");
}

function smooth(start, end, time) {
  const x = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

// Render once on demand. The latch, engine and jump share the picture's clock,
// so a missed animation frame never queues a late sound effect.
function synthesizeFlight(context) {
  const rate = 44100;
  const buffer = context.createBuffer(1, Math.ceil(endTime * rate), rate);
  const samples = buffer.getChannelData(0);
  const noise = randomFrom(1842);
  const tau = Math.PI * 2;
  let bass = 0, mid = 0, air = 0;
  let motor = 0, turbine = 0, sweep = 0;

  function latch(t, pitch) {
    if (t < 0 || t > .24) return 0;
    const phase = tau * pitch * t;
    return .48 * Math.exp(-170 * t) * air +
      .34 * Math.exp(-29 * t) * Math.sin(phase) +
      .14 * Math.exp(-51 * t) * Math.sin(phase * 4.32) +
      .06 * Math.exp(-21 * t) * Math.sin(phase * 9.71);
  }

  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const white = noise() * 2 - 1;
    air += .49 * (white - air);
    mid += .083 * (air - mid);
    bass += .012 * (mid - bass);

    // Metal release, sliding teeth and the heavier double stop.
    const travel = smooth(leverStartTime, leverLockTime, t);
    const slide = Math.sin(Math.PI * travel);
    const teeth = (.5 + .5 * Math.cos(13 * tau * travel)) ** 6;
    let signal = .52 * latch(t - leverStartTime, 357) +
      slide * ((.29 + .52 * teeth) * mid + .07 * (air - mid)) +
      latch(t - leverLockTime, 148) + .39 * latch(t - leverLockTime - .036, 265);

    // Turbine harmonics carry the ignition on small speakers.
    const run = t - ignitionTime;
    const spin = smooth(ignitionTime, warpTime, t);
    const engine = smooth(0, .035, run) * (1 - smooth(warpTime - .12, warpTime + .36, t));
    motor += tau * (41 + 49 * spin + 2 * Math.sin(t * 56)) / rate;
    turbine += tau * (162 + 370 * spin + 12 * mid) / rate;
    signal += engine * (.16 * Math.sin(motor) + .073 * Math.sin(motor * 2.03) +
      .047 * Math.sin(turbine + 1.3 * Math.sin(motor)) + 1.55 * bass + .32 * mid);

    // A rising rush folds down in pitch as the star trails reach full length.
    const jump = t - warpTime;
    const rush = smooth(-.5, 0, jump) * (1 - smooth(0, .87, jump));
    const release = Math.max(0, jump);
    sweep += tau * (39 + 116 * spin * Math.exp(-9 * release)) / rate;
    signal += rush * (1.42 * mid + .27 * (air - mid) + 1.6 * bass) +
      smooth(-.015, .01, jump) * Math.exp(-4.6 * release) *
      (.51 * Math.sin(sweep) + .14 * Math.sin(sweep * 3.01));

    const echo = (samples[i - 1291] || 0) * .19 + (samples[i - 2281] || 0) * .12;
    samples[i] = .86 * Math.tanh(signal + echo) * (1 - smooth(endTime - .32, endTime, t));
  }
  return buffer;
}

let audioContext;
let soundtrack;
let playingSound;
let soundEnabled = false;

function setSound(enabled) {
  soundEnabled = enabled;
  const text = enabled ? "Mute sound" : !flight.hidden ? "Enable sound" : "Play with sound";
  soundLabel.textContent = uk ? strings[text] : text;
  soundButton.setAttribute("aria-label", soundLabel.textContent);
  soundButton.classList.toggle("active", enabled);
  if (compare) soundButton.setAttribute("aria-pressed", String(enabled));
  if (!enabled) stopSound();
}

function stopSound() {
  if (!playingSound) return;
  const { source, gain } = playingSound;
  const now = audioContext.currentTime;
  gain.gain.setValueAtTime(1, now);
  gain.gain.linearRampToValueAtTime(0, now + .015);
  source.stop(now + .016);
  playingSound = undefined;
}

async function prepareSound() {
  try {
    audioContext ??= new AudioContext({ latencyHint: "interactive" });
    // Resume inside the click handler, before waiting for the cockpit image.
    await Promise.race([audioContext.resume(), new Promise(resolve => setTimeout(resolve, 400))]);
    if (audioContext.state !== "running") return false;
    soundtrack ??= synthesizeFlight(audioContext);
    return true;
  } catch {
    return false;
  }
}

function playSound(startTime) {
  const source = audioContext.createBufferSource();
  const gain = audioContext.createGain();
  source.buffer = soundtrack;
  source.connect(gain).connect(audioContext.destination);
  playingSound = { source, gain };
  const lead = .025;
  const latency = (audioContext.baseLatency || 0) + (audioContext.outputLatency || 0);
  const audibleAt = performance.now() + (lead + Math.min(.15, latency)) * 1000;
  source.start(audioContext.currentTime + lead, startTime == null ? 0 : Math.max(0, (audibleAt - startTime) / 1000));
  return audibleAt;
}

function drawFlatFlight(time, speed) {
  cockpit.style.transform = `scale(${1.012 + .073 * smooth(.25, 1.65, time)})`;
  const centerX = width * 0.505;
  const centerY = height * 0.602;
  const spread = Math.min(width * 0.84, height * 1.45);
  const count = width < 650 ? 1500 : particles.length;
  warpContext.clearRect(0, 0, width, height);

  for (let group = 0; group < 3; group++) {
    const alpha = 0.24 + group * 0.19;
    warpContext.strokeStyle = `rgba(255,255,255,${alpha})`;
    warpContext.lineWidth = 0.63 + group * 0.34;
    warpContext.beginPath();
    for (let i = 0; i < count; i++) {
      const star = particles[i];
      if (star.group !== group) continue;
      const depth = 0.055 + (star.depth - distance + 5) % 1;
      const front = spread / depth;
      const x = centerX + star.x * front;
      const y = centerY + star.y * front;
      if (x < -width || x > width * 2 || y < -height || y > height * 2) continue;
      const back = spread / (depth + 0.001 + speed * (0.27 + group * 0.12));
      warpContext.moveTo(centerX + star.x * back, centerY + star.y * back);
      warpContext.lineTo(x + 0.44, y);
    }
    warpContext.stroke();
  }
}

// Cache the optical profile of one trail. A short bright head fades into a soft tail.
function makeStreak() {
  const sprite = document.createElement("canvas");
  sprite.width = 128;
  sprite.height = 24;
  const brush = sprite.getContext("2d");
  const pixels = brush.createImageData(sprite.width, sprite.height);
  for (let y = 0; y < sprite.height; y++) {
    const offset = (y + 0.5 - sprite.height / 2) / 12;
    const core = Math.exp(-34 * offset ** 2);
    const haze = Math.exp(-4 * offset ** 2);
    for (let x = 0; x < sprite.width; x++) {
      const u = x / sprite.width;
      const intensity = smooth(0, 0.84, u) * (1 - smooth(.92, 1, u));
      const alpha = Math.min(1, (core + haze * .23) * intensity);
      pixels.data.set([235, 244, 255, Math.round(alpha * 255)], (y * sprite.width + x) * 4);
    }
  }
  brush.putImageData(pixels, 0, 0);
  return sprite;
}

function drawStars(speed, centerX, centerY) {
  const spread = Math.min(width * .78, height * 1.2);
  const count = width < 650 ? 1250 : particles.length;
  const scale = warp.width / width;
  const size = Math.max(.72, Math.min(1.35, width / 1350));
  warpContext.save();
  warpContext.globalCompositeOperation = "lighter";
  // A second, slower plane fills the horizon with short, faint points.
  warpContext.strokeStyle = "rgba(220,234,255,.42)";
  warpContext.lineWidth = size;
  warpContext.beginPath();
  for (let i = 0; i < count; i++) {
    const star = particles[i];
    const depth = 1.15 + (star.depth - distance * .32 + 1) % 1;
    const projection = spread / depth;
    const x = centerX + star.y * projection;
    const y = centerY - star.x * projection;
    const tail = 1.5 + speed * (3 + 7 * star.depth);
    warpContext.moveTo(x, y);
    warpContext.lineTo(x + star.y * tail, y - star.x * tail);
  }
  warpContext.stroke();
  for (let i = 0; i < count; i++) {
    const star = particles[i];
    const depth = .055 + (star.depth - distance + 5) % 1;
    const front = spread / depth;
    const back = spread / (depth + speed * (.12 + star.group * .086));
    const x = centerX + star.x * back;
    const y = centerY + star.y * back;
    if (x < 0 || y < 0 || x > width || y > height) continue;
    const length = Math.max(2, (front - back) * star.radius);
    const thickness = size * (3.8 + star.group * 2.3) * (1 + .85 * speed * (1 - depth));
    const dx = scale * star.x / star.radius;
    const dy = scale * star.y / star.radius;
    warpContext.setTransform(dx, dy, -dy, dx, scale * x, scale * y);
    warpContext.globalAlpha = (.35 + .31 * star.group) * smooth(1.055, .91, depth) * smooth(.055, .14, depth);
    warpContext.drawImage(streak, 0, -thickness / 2, length, thickness);
  }
  warpContext.restore();
}

// Source coordinates on the 1672 × 941 cockpit. The artwork shows the locked
// position. Only redraw the moving assembly until it seats in the console.
function drawLever(elapsed) {
  const travel = smooth(leverStartTime, leverLockTime, elapsed);
  panel.clearRect(736, 540, 200, 264);
  panel.drawImage(artwork, 736, 540, 200, 264, 736, 540, 200, 264);
  if (travel < 1) {
    // Continue the console lip behind the raised grip. Its two outer mounts
    // stay on the console while the inner shafts rotate away from the pilot.
    panel.clearRect(769, 695, 135, 31);
    panel.drawImage(artwork, 816, 726, 40, 6, 769, 722, 135, 7);

    // Keep the shortened arm aligned with the original stop at y = 716.
    const armLength = 150;
    const stopAngle = Math.acos((835 - 716) / armLength);
    const angle = stopAngle * travel;
    const perspective = 1.07 / (1 + .07 * Math.sin(angle) / Math.sin(stopAngle));
    const gripY = 835 - armLength * Math.cos(angle) * perspective;
    for (const side of [-1, 1]) {
      const pivotX = 836 + side * 41;
      const topX = 836 + side * 39 * perspective;
      const length = 785 - gripY;
      panel.save();
      panel.translate(topX, gripY);
      panel.transform(1, 0, (pivotX - topX) / length, 1, 0, 0);
      panel.drawImage(artwork, side < 0 ? 791 : 871, 738, 12, 43, -6, 0, 12, length);
      panel.restore();
    }
    panel.save();
    panel.translate(836, gripY);
    panel.scale(perspective, perspective);
    panel.beginPath();
    panel.roundRect(-66, -20, 132, 30, 8);
    panel.clip();
    panel.drawImage(artwork, 769, 696, 135, 30, -67, -20, 135, 30);
    panel.restore();
  }

  const power = smooth(leverLockTime, leverLockTime + .07, elapsed) * (1 - smooth(.86, lampFadeEnd, elapsed));
  if (power > 0) {
    panel.save();
    panel.globalAlpha = power;
    panel.shadowColor = "#ff9f35";
    panel.shadowBlur = 11;
    panel.fillStyle = "#ffe6aa";
    for (const x of [822, 827, 832, 841, 846, 851]) {
      panel.fillRect(x, 788, 3, 4);
    }
    panel.restore();
  }
}

function vibrateCabin(elapsed) {
  const sinceLock = elapsed - leverLockTime;
  const sinceIgnition = elapsed - ignitionTime;
  if (sinceLock <= 0 || sinceIgnition >= .58) {
    cockpit.style.translate = "";
    return;
  }
  // A single damped impact at the stop, followed by a lighter engine tremor.
  const amplitude = Math.min(2.6, height * .003, width * .004);
  const impact = Math.exp(-10 * sinceLock) * Math.sin(2 * Math.PI * 9 * sinceLock);
  const engine = smooth(0, .08, sinceIgnition) * (1 - smooth(.1, .58, sinceIgnition));
  const x = amplitude * (.32 * impact + .24 * engine * Math.sin(2 * Math.PI * 8 * sinceIgnition));
  const y = amplitude * (impact + .5 * engine * Math.sin(2 * Math.PI * 11 * sinceIgnition));
  cockpit.style.translate = `${x}px ${y}px`;
}

function drawLitFlight(time, speed) {
  // A short acceleration and rebound displace the near frame relative to the sky.
  const thrust = smooth(.25, .8, time) - smooth(.88, 1.55, time);
  const lean = Math.sin(time * 4.2) * thrust;
  const zoom = 1.012 + .019 * thrust;
  const shiftX = width * .003 * lean;
  const shiftY = height * .005 * thrust;
  const centerX = width * .5 - shiftX * .45;
  const centerY = height * .5 + plateHeight * .097 - shiftY * .4;
  warpContext.clearRect(0, 0, width, height);
  drawStars(speed, centerX, centerY);

  cockpit.style.transform = `translate(${shiftX}px, ${shiftY}px) scale(${zoom})`;
  cockpit.style.setProperty("--exposure", .86 + .43 * speed);

  // Scatter only light that actually passes through the windows. The small
  // buffer is blurred over the frame so passing stars light nearby edges.
  lightContext.clearRect(0, 0, width, height);
  lightContext.drawImage(warp, 0, 0, width, height);
  lightContext.globalCompositeOperation = "destination-out";
  const left = (width - plateWidth * zoom) / 2 + shiftX;
  const top = (height - plateHeight * zoom) / 2 + shiftY - height * .1 * (zoom - 1);
  lightContext.drawImage(cockpit, left, top, plateWidth * zoom, plateHeight * zoom);
  lightContext.globalCompositeOperation = "source-over";
}

// Integrate the easing curve so a paused comparison and a live frame agree
// independently of frame rate, including after dragging the time slider back.
function travelAt(time) {
  function ramp(start, end) {
    const t = Math.min(1, Math.max(0, (time - start) / (end - start)));
    return (end - start) * t ** 3 * (1 - .5 * t) + Math.max(0, time - end);
  }
  return .045 * time + 1.32 * (ramp(.23, warpTime - ignitionTime) - ramp(1.24, 1.76));
}

function renderFrame(elapsed, now) {
  const time = Math.max(0, elapsed - ignitionTime);
  const speed = smooth(.23, warpTime - ignitionTime, time) * (1 - smooth(1.24, 1.76, time));
  const fadeOut = 1 - smooth(1.23, 1.95, time);
  flight.style.opacity = fadeOut;
  if (!embeddedScreen && (lit || three)) screen.style.setProperty("--reveal", smooth(1.56, 1.94, time));
  if (three) {
    scene3D.render({
      time, speed, distance: travelAt(time), looking, playing: !inspecting,
      travel: smooth(leverStartTime, leverLockTime, elapsed),
      sinceLock: elapsed - leverLockTime,
    });
    return;
  }
  if (inspecting || previousTime <= flightStart + lampFadeEnd * 1000) drawLever(elapsed);
  vibrateCabin(elapsed);
  // The cockpit reacts to the lever before the stars begin to move.
  if (!inspecting && time === 0 && skyReady) {
    previousTime = now;
    return;
  }
  const delta = Math.max(0, Math.min(.04, time, (now - previousTime) / 1000));
  distance = compare ? travelAt(time) : distance + delta * (.045 + 1.32 * speed);
  previousTime = now;
  if (lit) {
    drawLitFlight(time, speed);
  } else {
    drawFlatFlight(time, speed);
  }
  skyReady = true;
}

function paintFlight(now) {
  const elapsed = Math.max(0, (now - flightStart) / 1000);
  if (elapsed >= endTime) return finish();
  renderFrame(elapsed, now);
  frame = requestAnimationFrame(paintFlight);
}

function sizeFlight() {
  skyReady = false;
  if (three) return scene3D.resize(flight.clientWidth, flight.clientHeight);
  [width, height] = sizeCanvas(warp, warpContext);
  if (!lit) return;
  streak ??= makeStreak();
  const cover = Math.max(width / cockpit.width, height / cockpit.height);
  plateWidth = cockpit.width * cover;
  plateHeight = cockpit.height * cover;
  light.width = Math.ceil(width / 6);
  light.height = Math.ceil(height / 6);
  lightContext.setTransform(light.width / width, 0, 0, light.height / height, 0, 0);
}

function loadCockpit() {
  if (!artRequest) {
    artwork.src = new URL(mobileIntro ? "cockpit-mobile.webp" : "cockpit.webp", import.meta.url).href;
    artRequest = artwork.decode().then(() => {
      panel.drawImage(artwork, 0, 0);
    }).catch(error => {
      artRequest = undefined;
      artwork.removeAttribute("src");
      throw error;
    });
  }
  return artRequest;
}

async function prepareRenderer(want3D, ticket, automatic = false) {
  if (want3D && !scene3D) {
    try {
      if (!canvas3D.getContext("webgl2", {antialias:true,alpha:false})) throw Error("WebGL 2 unavailable");
      const { createScene } = await import("./three/scene.min.js");
      if (ticket !== requestId || (automatic && performance.now()>automaticStartDeadline)) return;
      scene3D = createScene(canvas3D, particles, smooth);
    } catch (error) {
      if (ticket !== requestId) return;
      console.warn("Using Canvas 2D", error);
      want3D = false;
    }
  }
  if (!want3D) await loadCockpit();
  if (ticket !== requestId) return;
  if (!want3D) releaseScene();
  three = want3D;
  screen.dataset.renderer = three ? "three" : "canvas";
  canvas3D.hidden = !three;
  window2D.hidden = three;
}

async function start(automatic = false) {
  if (embeddedScreen && automatic && performance.now() > automaticStartDeadline) return;
  const ticket = ++requestId;
  pending = true;
  const ready = soundEnabled && prepareSound();
  try {
    const [, audible] = await Promise.all([prepareRenderer(three,ticket,automatic),ready]);
    if (ticket === requestId && !audible) setSound(false);
  } catch {
    if (ticket === requestId) {
      finish();
      if (!automatic) setControl("Retry intro", "↻");
    }
    return;
  }
  if (ticket !== requestId) return;
  pending = false;
  if (reducedMotion.matches || document.hidden) return finish();
  if (!compare) try { sessionStorage.setItem(storageKey, "yes"); } catch {}
  if (automatic && (performance.now() > automaticStartDeadline || document.activeElement !== document.body)) return finish();
  if (automatic && embeddedScreen && !document.documentElement.classList.contains("preflight")) return finish();
  inspecting = false;
  looking.x = looking.y = 0;
  if (scrub) scrub.hidden = true;
  if (inspectButton) inspectButton.hidden = true;
  flight.hidden = false;
  setSound(soundEnabled);
  flight.style.opacity = 1;
  screen.dataset.flight = "playing";
  setControl("Skip intro", "×");
  sizeFlight();
  distance = 0;
  flightStart = previousTime = soundEnabled ? playSound() : performance.now();
  paintFlight(flightStart);
}

function syncPreference() {
  resetPlayback();
  if (reducedMotion.matches) releaseScene();
  controls.hidden = reducedMotion.matches;
  soundButton.hidden = !window.AudioContext;
}

function showFrame() {
  const elapsed = slider.valueAsNumber;
  scrub.querySelector("output").textContent = elapsed.toFixed(2) + " s";
  for (const link of versions.children) link.search = "?t=" + elapsed.toFixed(2);
  renderFrame(elapsed, performance.now());
}

function inspect() {
  if (reducedMotion.matches || (three && !scene3D)) return;
  resetPlayback();
  inspecting = true;
  flight.hidden = scrub.hidden = false;
  screen.dataset.flight = "inspect";
  inspectButton.textContent = "Exit";
  setControl("Play intro", "▷");
  sizeFlight();
  showFrame();
}

function setupComparison() {
  screen.classList.add("compare");
  versions.hidden = false;
  slider.max = endTime;
  slider.value = new URLSearchParams(location.search).get("t") || 0;
  setSound(false);
  const canvas = canvas3D;
  let anchor;
  canvas.addEventListener("pointerdown", event => {
    if (!inspecting) return;
    canvas.setPointerCapture(event.pointerId);
    anchor = { x: event.clientX, y: event.clientY, yaw: looking.x, pitch: looking.y };
  });
  canvas.addEventListener("pointermove", event => {
    if (!inspecting || !canvas.hasPointerCapture(event.pointerId)) return;
    const clamp = n => Math.max(-1, Math.min(1, n));
    looking.x = clamp(anchor.yaw + (event.clientX - anchor.x) / (canvas.clientWidth * .35));
    looking.y = clamp(anchor.pitch + (event.clientY - anchor.y) / (canvas.clientHeight * .35));
    showFrame();
  });
  for (const link of versions.children) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (frame) {
        slider.value = (performance.now() - flightStart) / 1000;
        finish();
      }
      selectRenderer(link.pathname === "/three");
    });
  }
  inspectButton.addEventListener("click", () => inspecting ? finish() : selectRenderer(three));
  slider.addEventListener("input", showFrame);
  new ResizeObserver(() => {
    if (!inspecting && !frame) return;
    sizeFlight();
    if (inspecting) showFrame();
  }).observe(flight);

  selectRenderer(three, true);

  async function selectRenderer(want3D, initial = false) {
    const ticket=++requestId;
    if (initial && !location.hash) screen.dataset.flight = "loading";
    controls.hidden = true;
    statusLine.textContent = want3D ? "Building cockpit…" : "Loading cockpit…";
    try {
      await prepareRenderer(want3D,ticket);
    } catch (error) {
      console.warn("Cockpit unavailable", error);
      return showFailure(want3D);
    }
    if (ticket!==requestId) {
      statusLine.textContent = "";
      controls.hidden = reducedMotion.matches;
      return;
    }
    looking.x = looking.y = 0;
    versions.children[three ? 0 : 1].removeAttribute("aria-current");
    versions.children[three ? 1 : 0].setAttribute("aria-current", "page");
    scrub.querySelector(".hint").textContent = three ? "Drag to look" : "Canvas 2D";
    statusLine.textContent = "";
    syncPreference();
    if (!initial || (!location.hash && document.activeElement === document.body)) inspect();
    if (!initial || want3D!==three) {
      const link = versions.children[three ? 1 : 0];
      history.replaceState(null, "", link.href);
      link.focus({preventScroll:true});
    }
  }

  function showFailure(want3D) {
    finish();
    controls.hidden = true;
    statusLine.innerHTML = want3D
      ? '3D unavailable. <a href="/canvas">Open Canvas</a> · <a href="/three">Retry</a>'
      : 'Cockpit unavailable. <a href="/canvas">Retry</a>';
  }
}

if (backgroundContext) {
  paintBackground();
  new ResizeObserver(paintBackground).observe(screen);
}
if (warpContext && panel) {
  if (intro || compare) {
    canvas3D.className = "model-view";
    canvas3D.hidden = true;
    flight.append(canvas3D);
    canvas3D.addEventListener("webglcontextlost", () => {
      if (!three) return;
      finish();
      three = false;
      if (compare) location.replace("/canvas?t=" + slider.value);
    });
  }
  syncPreference();
  setSound(false);
  reducedMotion.addEventListener("change", syncPreference);
  new ResizeObserver(() => {
    if (frame && !compare) sizeFlight();
  }).observe(flight);

  soundButton.addEventListener("click", async () => {
    if (pending) return;
    if (soundEnabled) {
      setSound(false);
      return;
    }
    if (frame) {
      const ticket = requestId;
      setSound(true);
      const ready = await prepareSound();
      if (ticket !== requestId || !soundEnabled || !frame) return;
      if (ready) playSound(flightStart);
      else setSound(false);
      return;
    }
    resetPlayback();
    setSound(true);
    start();
  });
  control.addEventListener("click", () => {
    if (frame) finish();
    else start();
  });
  (embeddedScreen ? document : screen).addEventListener("focusin", event => {
    if ((pending || frame || inspecting) && !controls.contains(event.target) && !scrub?.contains(event.target)) finish();
  });
  if (embeddedScreen) {
    const updateControls = () => controls.classList.toggle("away", scrollY > 8 && !controls.matches(":has(:focus-visible)"));
    updateControls();
    controls.addEventListener("focusout", () => requestAnimationFrame(updateControls));
    document.addEventListener("pointerdown", event => {
      if ((pending || frame) && !controls.contains(event.target)) finish();
    }, { passive: true });
    addEventListener("scroll", () => {
      updateControls();
      if ((pending || frame) && scrollY > 0) finish();
    }, { passive: true });
  }
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") finish();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !inspecting) finish();
  });
  addEventListener("pagehide", finish);

  let autoplay = document.documentElement.classList.contains("preflight");
  if (!embeddedScreen) {
    try { autoplay = sessionStorage.getItem(storageKey) !== "yes"; } catch {}
  }
  if (compare) {
    if (!reducedMotion.matches) setupComparison();
    else reducedMotion.addEventListener("change", () => setupComparison(), { once: true });
  } else if (autoplay && !location.hash && !reducedMotion.matches && !document.hidden) {
    start(true).finally(() => document.documentElement.classList.remove("preflight"));
  }
}
