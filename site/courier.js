// Model space: +Y up, nose along -Z. Build all the static parts into one draw call.
function courierMesh() {
  const data = [];
  const tau = 2 * Math.PI;
  const bone = [0.86, 0.81, 0.72];
  const grey = [0.49, 0.49, 0.47];
  const steel = [0.29, 0.30, 0.32];
  const carbon = [0.115, 0.12, 0.14];
  const paint = [0.53, 0.15, 0.10];
  const glass = [0.045, 0.10, 0.15];
  const thrust = [0.16, 0.82, 1.35];
  const marker = [1.6, 0.73, 0.19];
  let seed = 71;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function plate() {
    const value = .74 + .32 * random();
    return bone.map(channel => channel * value);
  }

  function face(a, b, c, d, color) {
    const u = b.map((n, i) => n - a[i]);
    const v = c.map((n, i) => n - a[i]);
    const normal = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0]
    ];
    const length = Math.hypot(...normal);
    if (!length) return;
    const unit = normal.map(n => n / length);
    for (const p of [a, b, c, a, c, d]) data.push(...p, ...unit, ...color);
  }

  // Join two cross-sections. The same method forms ribs, armour and window frames.
  function join(start, end, color) {
    for (let i = 0; i < start.length; i++) {
      const j = (i + 1) % start.length;
      face(start[i], start[j], end[j], end[i], color);
    }
  }
  function box(x, y, z, width, height, depth, color) {
    const section = level => [
      [x - width / 2, level, z - depth / 2], [x + width / 2, level, z - depth / 2],
      [x + width / 2, level, z + depth / 2], [x - width / 2, level, z + depth / 2]
    ];
    const bottom = section(y - height / 2);
    const top = section(y + height / 2);
    join(bottom, top, color);
    face(...bottom, color);
    face(...top, color);
  }
  function drum(x, y, z, radius, height, color, alongZ = false) {
    const point = (angle, level) => {
      const dx = radius * Math.cos(angle);
      const dy = radius * Math.sin(angle);
      return alongZ ? [x + dx, y + dy, z + level] : [x + dx, y + level, z + dy];
    };
    const half = height / 2;
    for (let i = 0; i < 32; i++) {
      const a = i * tau / 32;
      const b = (i + 1) * tau / 32;
      face(point(a, half), point(b, half), point(b, -half), point(a, -half), color);
      for (const h of [-half, half]) {
        const center = alongZ ? [x, y, z + h] : [x, y + h, z];
        face(center, point(a, h), point(b, h), center, color);
      }
    }
  }

  // The outer hull has an inset machinery belt and two curved banks of engine cells.
  const polar = (angle, radius, y) => [
    1.53 * radius * Math.sin(angle), y, .34 + 1.31 * radius * Math.cos(angle)
  ];
  function band(a, b, r1, y1, r2, y2, color) {
    face(polar(a, r1, y1), polar(b, r1, y1), polar(b, r2, y2), polar(a, r2, y2), color);
  }
  for (let i = 0; i < 112; i++) {
    const a = (i - 56) * tau / 112;
    const b = a + tau / 112;
    const angle = Math.abs((a + b) / 2);
    const engine = angle < 1.14 && angle > .14;
    band(a, b, .969, -.14, .969, .14, carbon);
    if (engine) {
      band(a + .003, b - .003, .978, -.084, .978, .084, thrust);
      band(a + .004, b - .004, .98, -.044, .98, .044, [.78, 1.7, 1.9]);
    } else {
      const rib = random() * .07;
      band(a + .005, b - .005, .98, -.07, .98, rib, i % 3 ? grey : steel);
      if (i % 7 === 0) band(a, b, .981, .04, .981, .07, marker);
    }
    for (const sign of [-1, 1]) {
      band(a, b, .955, .096 * sign, 1, .096 * sign, steel);
      band(a, b, 1, .096 * sign, 1, .154 * sign, grey);
      band(a, b, 1, .154 * sign, .962, .198 * sign, plate());
      band(a, b, .962, .198 * sign, .28, .355 * sign, steel);
      const seam = i % 4 === 0 ? .012 : .001;
      const red = (angle > 1.22 && angle < 1.55) || (angle > 2.15 && angle < 2.29);
      const strip = red ? paint : plate();
      band(a + seam, b, .96, .207 * sign, .826, .238 * sign, strip);
      band(a + seam, b, .815, .24 * sign, .60, .29 * sign, red ? paint : plate());
      band(a + seam, b, .593, .291 * sign, .28, .364 * sign, plate());
      if (i % 4 === 1) band(a + .01, b, .79, .249 * sign, .76, .256 * sign, carbon);
    }
  }
  drum(0, 0, .34, .51, .72, steel);
  drum(0, -.372, .34, .37, .04, grey);
  drum(0, -.395, .34, .22, .025, carbon);

  // Tapered spine and armoured prow, with actual recessed strips between plates.
  function section(z, width, top, base, bevel) {
    return [
      [-width + bevel, top, z], [width - bevel, top, z],
      [width, top - bevel, z], [width, base + bevel, z],
      [width - bevel, base, z], [-width + bevel, base, z],
      [-width, base + bevel, z], [-width, top - bevel, z]
    ];
  }
  function wedge(rear, front, color) {
    const back = section(...rear);
    const tip = section(...front);
    join(back, tip, color);
    for (const end of [back, tip]) {
      face(end[0], end[1], end[2], end[7], color);
      face(end[7], end[2], end[3], end[6], color);
      face(end[6], end[3], end[4], end[5], color);
    }
  }
  const prow = t => [.19 - 2.28 * t, .93 - .72 * t, .39 - .23 * t, -.32 + .21 * t, .12 - .05 * t];
  wedge(prow(0), prow(1), carbon);
  for (let i = 0; i < 16; i++) {
    const panel = t => {
      const [z, w, top, base, bevel] = prow(t);
      return [z, w + .013, top + .013, base - .013, bevel];
    };
    wedge(panel(i / 16), panel((i + .94) / 16), i === 11 || i === 12 ? paint : plate());
  }
  box(0, .028, -2.098, .225, .053, .028, carbon);
  box(0, .025, -2.115, .125, .018, .01, marker);
  wedge([.43, .46, .45, .22, .065], [-1.21, .235, .33, .20, .05], grey);
  wedge([.28, .335, .59, .35, .073], [-.35, .31, .64, .32, .083], plate());
  wedge([-.36, .31, .635, .31, .08], [-.99, .244, .357, .28, .032], glass);
  wedge([-.68, .28, .505, .28, .052], [-.707, .277, .493, .28, .05], grey);
  box(0, .623, -.18, .385, .028, .21, steel);
  box(0, .64, -.18, .33, .012, .16, grey);
  box(0, .51, .285, .42, .068, .025, carbon);
  for (let i = -3; i <= 3; i++) box(i * .053, .51, .303, .016, .07, .018, grey);
  for (const side of [-1, 1]) {
    box(side * .333, .48, -.083, .025, .128, .43, glass);
    box(side * .348, .48, -.083, .017, .135, .024, bone);
    for (let i = 0; i < 12; i++) {
      box(side * .43, .36, -.32 + i * .056, .128, .058, .032, steel);
    }
  }
  for (const x of [-.225, 0, .225]) {
    const pane = (z, y) => [x * (1 + z * .12), y, z];
    const start = pane(-.36, .642);
    const end = pane(-.99, .365);
    face(start, end, [end[0] + .019, end[1], end[2]], [start[0] + .019, start[1], start[2]], bone);
  }

  // Access hatches, cooling fans, recessed service tracks and exposed hardware.
  for (const side of [-1, 1]) {
    for (const [offset, z, y, radius] of [[.32, .73, .36, .184], [.70, .93, .30, .148], [.84, .51, .305, .12]]) {
      const x = side * offset;
      drum(x, y, z, radius, .094, grey);
      drum(x, y + .056, z, radius * .85, .022, carbon);
      for (let line = -3; line <= 3; line++) {
        const dz = line * radius * .2;
        const length = 2 * Math.sqrt((radius * .8) ** 2 - dz ** 2);
        box(x, y + .072, z + dz, length, .012, .012, steel);
      }
    }
    box(side * .114, .305, 1.066, .042, .08, .80, grey);
    for (let i = 0; i < 11; i++) {
      box(side * .055, .34, .78 + i * .059, .087, .038, .028, carbon);
    }
    for (let i = 0; i < 54; i++) {
      const a = side * (.44 + random() * 1.83);
      const r = .50 + random() * .42;
      const [x, y, z] = polar(a, r, .435 - r * .23);
      box(x, y, z, .023 + random() * .08, .02 + random() * .048, .025 + random() * .078, i % 4 ? plate() : steel);
    }
  }
  box(0, 0, 1.52, .39, .42, .32, carbon);
  for (let i = -3; i <= 3; i++) box(i * .05, 0, 1.69, .026, .37, .07, steel);

  // Offset outrigger, visible from the starboard side and beneath the ship.
  box(1.18, 0, -.47, .65, .17, .44, steel);
  drum(1.42, 0, -.65, .156, 1.39, grey, true);
  for (let i = 0; i < 10; i++) {
    drum(1.42, 0, -.062 - i * .13, .177 - i * .005, .116, i === 6 ? paint : plate(), true);
  }
  drum(1.42, 0, .06, .178, .14, steel, true);
  drum(1.42, 0, .135, .117, .018, thrust, true);
  drum(1.42, 0, -1.36, .093, .06, carbon, true);
  drum(1.42, 0, -1.398, .043, .03, steel, true);
  for (const z of [-1.12, -.96, -.33]) drum(1.42, 0, z, .169, .04, steel, true);
  drum(-1.48, 0, .29, .105, .42, steel, true);
  box(-1.49, .035, .06, .075, .068, .045, marker);
  return new Float32Array(data);
}

// The camera looks down -Z. A perspective divide gives the near wing more weight.
export function createCourier(container) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true });
  if (!gl) return null;

  const vertex = `
    attribute vec3 point, normal, color;
    uniform mat3 orientation;
    varying vec3 localPoint, surface, albedo, eye;
    void main() {
      vec3 p = orientation * point;
      localPoint = point;
      eye = vec3(0., 0., 8.) - p;
      surface = orientation * normal;
      albedo = color;
      gl_Position = vec4(p.xy * 3.36, -p.z, eye.z);
    }`;
  const fragment = `
    precision highp float;
    varying vec3 localPoint, surface, albedo, eye;
    uniform sampler2D grain;
    void main() {
      vec3 v = normalize(eye);
      vec3 n = normalize(surface);
      if (dot(n, v) < 0.) n = -n;
      vec3 key = normalize(vec3(-.55, .82, .44));
      vec3 rim = normalize(vec3(.52, .65, -.9));
      float diffuse = max(0., dot(n, key));
      float edge = pow(1. - clamp(dot(n, v), 0., 1.), 3.);
      vec2 uv = localPoint.xz + localPoint.y * vec2(.56, .89);
      float fine = texture2D(grain, uv * .42).r;
      float dust = texture2D(grain, uv * .078).r;
      float pits = texture2D(grain, uv * .17).r;
      float wear = .73 + fine * .24 + dust * .18;
      wear *= 1. - .46 * smoothstep(.78, .94, pits);
      vec3 light = vec3(.20, .23, .30) + vec3(.90, .85, .80) * diffuse;
      light += vec3(.52, .65, .82) * max(0., dot(n, rim));
      float highlight = pow(max(0., dot(n, normalize(key + v))), 48.);
      vec3 rgb = albedo * light * wear + highlight * .32;
      // Contact shading at the cabin base, with cool bounce from the exhaust lip.
      vec3 hull = vec3(abs(localPoint.x), abs(localPoint.y), localPoint.z);
      float cabin = length(max(vec2(hull.x - .35, abs(hull.z + .26) - .59), 0.));
      rgb *= 1. - .47 * exp(-12. * cabin) * (1. - smoothstep(.35, .48, hull.y));
      float engine = smoothstep(.44, 1.06, hull.z) * smoothstep(.15, .36, hull.x);
      rgb += vec3(.04, .38, .60) * engine * exp(-14. * abs(hull.y - .079));
      if (albedo.r < .06) rgb += vec3(.12, .21, .28) * smoothstep(.28, .95, n.y);
      rgb += vec3(.41, .64, .87) * edge * (.14 + max(0., dot(n, rim)));
      if (albedo.b > 1. || albedo.r > 1.) rgb = albedo;
      gl_FragColor = vec4(rgb, 1.);
    }`;

  const mesh = courierMesh();
  let orientation;
  function initialize() {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    orientation = gl.getUniformLocation(program, "orientation");
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    ["point", "normal", "color"].forEach((name, i) => {
      const attribute = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 36, i * 12);
    });

    // Mipmaps keep fine surface wear stable as the hull recedes.
    const noise = new Uint8Array(256 * 256);
    let seed = 231;
    for (let i = 0; i < noise.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      noise[i] = seed >>> 24;
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 256, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, noise);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.enable(gl.DEPTH_TEST);
    return true;
  }
  if (!initialize()) return null;
  container.append(canvas);
  let lastPose;
  function draw(yaw, pitch, roll) {
    lastPose = [yaw, pitch, roll];
    if (canvas.hidden) return;
    const rad = Math.PI / 180;
    const cy = Math.cos(yaw * rad), sy = Math.sin(yaw * rad);
    const cp = Math.cos(pitch * rad), sp = Math.sin(pitch * rad);
    const cr = Math.cos(roll * rad), sr = Math.sin(roll * rad);
    // Column-major rotation: yaw about the hull, elevation, camera roll.
    gl.uniformMatrix3fv(orientation, false, [
      cr * cy - sr * sp * sy, sr * cy + cr * sp * sy, -cp * sy,
      -sr * cp, cr * cp, sp,
      cr * sy + sr * sp * cy, sr * sy - cr * sp * cy, cp * cy
    ]);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 9);
  }
  function resize() {
    if (canvas.hidden) return;
    const size = Math.min(1100, Math.ceil(canvas.clientWidth * Math.max(1.35, devicePixelRatio)));
    if (canvas.width !== size) canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size);
  }
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    canvas.hidden = true;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    if (!initialize()) return;
    canvas.hidden = false;
    resize();
    draw(...lastPose);
  });

  // Project the two curved engine banks at the fixed vertical launch attitude.
  const plume = document.createElement("canvas");
  plume.className = "exhaust";
  plume.width = 600;
  plume.height = 900;
  const ctx = plume.getContext("2d");
  container.prepend(plume);
  plume.hidden = true;
  const elevation = 64;
  const angle = elevation * Math.PI / 180;
  const jets = [];
  for (const side of [-1, 1]) {
    for (let i = 3; i < 20; i++) {
      const a = (i + .5) * Math.PI / 56;
      const z = .34 + 1.31 * .98 * Math.cos(a);
      const k = 300 * 3.36 / (8 - z * Math.cos(angle));
      jets.push([300 + side * k * 1.53 * .98 * Math.sin(a), 300 + k * z * Math.sin(angle), i]);
    }
  }
  function burn(power, time) {
    plume.hidden = !power || canvas.hidden;
    if (plume.hidden) return;
    ctx.clearRect(0, 0, 600, 900);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = Math.min(1, power * 3);
    for (const [x, y, i] of jets) {
      const length = (30 + 186 * power) * (1 - i * .022 + .11 * Math.sin(i * 23 + time * .032));
      ctx.save();
      ctx.translate(x, y - 4);
      ctx.scale(17 + power * 10, length);
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      glow.addColorStop(0, "#ddffffee");
      glow.addColorStop(.27, "#37beff99");
      glow.addColorStop(.64, "#165eff42");
      glow.addColorStop(1, "#003aff00");
      ctx.fillStyle = glow;
      ctx.fillRect(-1, 0, 2, 1);
      ctx.restore();
    }
  }
  return { resize, draw, burn, elevation, get available() { return !canvas.hidden; } };
}
