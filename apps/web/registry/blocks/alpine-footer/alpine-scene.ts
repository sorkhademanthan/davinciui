// The illustration uses a 1440-unit artboard. Only the sky grows on narrow screens.
const W = 1440,
  baseline = 480,
  cap = 244;
type Pen = CanvasRenderingContext2D;
type Point = [number, number];
const tau = Math.PI * 2;
function sequence(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function shape(c: Pen, color: string | CanvasGradient, points: Point[]) {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y]) => c.lineTo(x, y));
  c.closePath();
  c.fill();
}
function dot(c: Pen, color: string, x: number, y: number, r: number) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
function line(c: Pen, color: string, width: number, ...points: Point[]) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  points.forEach(([x, y]) => c.lineTo(x, y));
  c.stroke();
}
function glow(c: Pen, x: number, y: number, radius: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = g;
  c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
}

// Midpoint displacement keeps the snow line and rock faces on the same ridge.
function ridge(points: Point[], random: () => number, roughness: number) {
  const result: Point[] = [];
  function split(a: Point, b: Point) {
    const distance = b[0] - a[0];
    if (distance < 3) {
      result.push(a);
      return;
    }
    const mid: Point = [
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2 +
        (random() - 0.5) * roughness * Math.pow(distance, 0.72),
    ];
    split(a, mid);
    split(mid, b);
  }
  points.slice(1).forEach((p, i) => split(points[i]!, p));
  result.push(points[points.length - 1]!);
  return result;
}

function landscape(
  c: Pen,
  night: boolean,
  extra: number,
  sheet: HTMLCanvasElement,
) {
  const rnd = sequence(143);
  const sunY = 141 - extra * 0.46,
    sunX = 1084,
    radius = 67 + extra * 0.09;
  const sky = c.createLinearGradient(0, -extra, 0, 495);
  sky.addColorStop(0, night ? "#111933" : "#dce8f2");
  sky.addColorStop(0.44, night ? "#394c83" : "#ffe4ce");
  sky.addColorStop(0.78, night ? "#926990" : "#ffab79");
  sky.addColorStop(1, night ? "#514572" : "#f6ceaf");
  c.fillStyle = sky;
  c.fillRect(0, -extra, W, 500 + extra);
  if (night) {
    const stars = sequence(44);
    for (let i = 0; i < 215; i++) {
      const x = stars() * W,
        y = stars() * (extra + 275) - extra;
      c.globalAlpha = 0.18 + stars() * 0.75;
      dot(c, "#fff8de", x, y, 0.45 + stars() ** 4 * 1.6);
      if (i % 16 === 0) {
        line(c, "#fff9e9", 0.8, [x - 3, y], [x + 3, y]);
        line(c, "#fff9e9", 0.8, [x, y - 4], [x, y + 4]);
      }
    }
    c.globalAlpha = 1;
  }
  glow(c, sunX, sunY, 320, night ? "#a4caff66" : "#ff895a98");
  glow(c, sunX, sunY, 128, night ? "#f2ecffa0" : "#ffca7edd");
  // Keep the disc circular even when a short viewport compresses the mountains.
  c.save();
  const { a, d } = c.getTransform();
  c.translate(sunX, sunY);
  c.scale(1, a / d);
  c.translate(-sunX, -sunY);
  const disc = c.createLinearGradient(0, sunY - radius, 0, sunY + radius);
  disc.addColorStop(0, night ? "#fffbdb" : "#ff995c");
  disc.addColorStop(1, night ? "#c5d4fa" : "#f65a39");
  c.fillStyle = disc;
  c.beginPath();
  c.arc(sunX, sunY, radius, 0, tau);
  c.fill();
  if (night) {
    dot(c, "#979ecd2d", sunX - 24, sunY - 20, 15);
    dot(c, "#979ecd25", sunX + 17, sunY + 26, 10);
    dot(c, "#979ecd28", sunX - 4, sunY - 37, 6);
  }
  c.restore();
  // Thin banks of sunlit mist.
  for (const [x, y, w] of [
    [70, 93, 235],
    [605, 60, 200],
    [858, 151, 270],
    [1140, 100, 226],
    [330, 167, 160],
  ] as const) {
    for (let i = 0; i < 4; i++) {
      const left = x + rnd() * 80,
        top = y + i * 6 - extra * 0.62,
        len = w * (0.42 + rnd() * 0.6);
      shape(c, night ? "#c5cfff12" : "#fffaf280", [
        [left, top],
        [left + len * 0.35, top - 3],
        [left + len * 0.56, top - 2],
        [left + len, top + 1],
        [left + len * 0.44, top + 3],
      ]);
    }
  }
  const peaks: Point[] = [
    [0, 221],
    [152, 125],
    [215, 162],
    [330, 76],
    [381, 129],
    [428, 109],
    [615, 247],
    [737, 183],
    [781, 205],
    [898, 151],
    [1000, 223],
    [1125, 193],
    [1262, 81],
    [1325, 133],
    [1380, 109],
    [W, 145],
  ];
  const rocky = ridge(
    peaks.map(([x, y]) => [x, y - extra * 0.42]),
    rnd,
    1.06,
  );
  const mountain = c.createLinearGradient(0, 80 - extra * 0.42, 0, 354);
  mountain.addColorStop(0, night ? "#52659b" : "#c78679");
  mountain.addColorStop(1, night ? "#947fa6" : "#ffdfbf");
  shape(c, mountain, [...rocky, [W, 500], [0, 500]]);
  c.save();
  c.clip();
  for (const [x, y] of peaks) {
    if (![152, 330, 428, 898, 1262, 1380].includes(x)) continue;
    const top = y - extra * 0.42;
    const right = rocky.filter(([a]) => a >= x && a < x + 84);
    const left = rocky.filter(([a]) => a >= x - 63 && a <= x);
    const face = c.createLinearGradient(0, top, 0, top + 145);
    face.addColorStop(0, night ? "#1c2c5caa" : "#7944609a");
    face.addColorStop(1, night ? "#1c2c5c00" : "#79446000");
    const rock = sequence(x);
    shape(c, face, [
      ...left,
      [x - 21, top + 49],
      [x - 10, top + 42],
      ...ridge(
        [
          [x - 104, top + 154],
          [x - 70, top + 123],
          [x - 60, top + 94],
          [x - 31, top + 73],
          [x - 10, top + 42],
        ],
        rock,
        1.2,
      ).reverse(),
      [x - 158, top + 172],
      [x - 104, top + 87],
      [x - 120, top + 92],
    ]);
    for (let i = 0; i < 9; i++) {
      const offset = rock() * 48;
      const tip = x + offset;
      const depth = 90 + rock() * 75;
      shape(c, face, [
        [tip, top + offset + 14],
        [tip - 20, top + offset + 60],
        [tip - 12, top + offset + 54],
        [tip - depth * 0.55, top + depth],
        [tip - depth * 0.33, top + depth],
      ]);
    }
    shape(c, night ? "#9daedb" : "#fff3dc", [
      ...left,
      ...right,
      ...ridge(
        [
          [x - 63, left[0]![1]],
          [x - 26, top + 32],
          [x - 19, top + 37],
          [x - 7, top + 13],
          [x + 9, top + 27],
          [x + 7, top + 15],
          [x + 42, top + 49],
          [x + 37, top + 38],
          [x + 83, right[right.length - 1]![1]],
        ],
        rnd,
        0.93,
      ).reverse(),
    ]);
  }
  c.restore();
  for (let layer = 0; layer < 3; layer++) {
    const hill: Point[] = [];
    for (let j = 0; j <= 24; j++) {
      const x = j * 60;
      hill.push([
        x,
        234 +
          layer * 68 +
          44 * Math.sin(j * 0.58 + layer * 2) +
          34 * Math.cos(j * 0.28 + layer * 1.27) -
          extra * (0.24 - 0.06 * layer),
      ]);
    }
    const path = ridge(hill, rnd, 0.48);
    const ink = (
      night
        ? ["#394574", "#24365c", "#19294b"]
        : ["#c59193", "#907f92", "#546780"]
    )[layer]!;
    const mist = c.createLinearGradient(
      0,
      162 + layer * 62 - extra * 0.22,
      0,
      485,
    );
    mist.addColorStop(0, ink);
    mist.addColorStop(1, night ? "#625781" : "#ffddba");
    shape(c, mist, [...path, [W, 505], [0, 505]]);
    if (layer) {
      // A broken treeline with bands of mist in front of the lower branches.
      const random = sequence(1211 + layer);
      c.save();
      c.fillStyle = mist;
      c.beginPath();
      for (const [x, y] of path) {
        const grove =
          0.54 + 0.22 * Math.sin(x * 0.021) + 0.24 * Math.cos(x * 0.033);
        const height = (12 + random() ** 1.5 * 39) * layer * grove;
        if (height < 5) continue;
        const base = y + 5;
        c.moveTo(x, base - height);
        for (let i = 1; i <= 6; i++) {
          const w = i * height * 0.028,
            level = base - height + (i * height) / 6;
          c.lineTo(x - w, level);
          if (i !== 6) c.lineTo(x - w * 0.55, level - height * 0.045);
        }
        for (let i = 6; i >= 1; i--) {
          const w = i * height * 0.028,
            level = base - height + (i * height) / 6;
          c.lineTo(x + w, level);
          c.lineTo(x + w * 0.55, level - height * 0.045);
        }
        c.closePath();
      }
      c.fill();
      c.restore();
    }
  }
  // Draw a nearer grove through the gaps between letters, with its feet in fog.
  const woods = sequence(146);
  const floor = 339 - extra * 0.17;
  const slope = (x: number) =>
    floor + Math.sin(0.014 * x) * 35 + Math.cos(0.028 * x) * 14;
  const bank = Array.from(
    { length: W / 4 + 1 },
    (_, i): Point => [i * 4, slope(i * 4) - 8 + woods() * 5],
  );
  const valley = c.createLinearGradient(0, floor - 65, 0, 500);
  valley.addColorStop(0, night ? "#213052" : "#697d80");
  valley.addColorStop(1, night ? "#665a86" : "#ffd6ad");
  shape(c, valley, [...bank, [W, 505], [0, 505]]);
  c.save();
  for (let x = -10; x <= W + 10; x += 3 + woods() * 9) {
    const base = slope(x) + woods() * 28;
    const h = (52 + woods() ** 2 * 64) * (0.76 + 0.24 * Math.cos(0.039 * x));
    c.globalAlpha = 0.33 + woods() * 0.26;
    c.drawImage(
      sheet,
      Math.floor(woods() * variants) * tileWidth * 2,
      0,
      tileWidth * 2,
      tileHeight * 2,
      x - h * 0.36,
      base - h,
      h * 0.72,
      (h * tileHeight) / rootY,
    );
  }
  c.restore();
  const fog = c.createLinearGradient(0, floor - 115, 0, 485);
  const haze = night ? "#67577e" : "#efc1aa";
  fog.addColorStop(0, haze + "00");
  fog.addColorStop(0.54, haze + "a8");
  fog.addColorStop(1, haze + "00");
  c.fillStyle = fog;
  c.fillRect(0, floor - 115, W, 615 - floor);
  const horizon = c.createLinearGradient(0, 380, 0, 500);
  const sand = night ? "#514572" : "#f6ceaf";
  horizon.addColorStop(0, sand + "00");
  horizon.addColorStop(1, sand);
  c.fillStyle = horizon;
  c.fillRect(0, 380, W, 120);
  const edge = c.createLinearGradient(0, -extra, 0, 47 - extra);
  const skyTop = night ? "#111933" : "#dce8f2";
  edge.addColorStop(0, skyTop);
  edge.addColorStop(1, skyTop + "00");
  c.fillStyle = edge;
  c.fillRect(0, -extra, W, 47);
  // Paper grain is baked into the static layer only.
  for (let i = 0; i < 24500; i++) {
    c.fillStyle = i % 2 ? "#3420470a" : "#ffffff16";
    c.fillRect(rnd() * W, rnd() * (500 + extra) - extra, 1.25, 1.25);
  }
}

function lettering(c: Pen, word: string, font: string) {
  c.font = "900 300px " + font;
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  const chars = Array.from(word);
  const metrics = chars.map((char) => c.measureText(char));
  const widths = metrics.map(
    (m) => m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width,
  );
  const height = Math.max(1, ...metrics.map((m) => m.actualBoundingBoxAscent));
  const gap = 14;
  // Diagonal pairs have much more negative space than straight stems.
  const overlaps = chars.map((char, i) => {
    const pair = char + (chars[i + 1] ?? "");
    const amount = /^(AV|VA|AW|WA)$/.test(pair)
      ? 0.23
      : pair === "DA"
        ? 0.055
        : 0;
    return Math.min(widths[i]!, widths[i + 1] ?? 0) * amount;
  });
  const scale =
    (W - 100 - gap * (chars.length - 1)) /
    widths.reduce((sum, v, i) => sum + v - overlaps[i]!, 0);
  let x = 50;
  for (const [i, char] of chars.entries()) {
    c.save();
    c.translate(x, baseline);
    c.scale(scale, (baseline - cap) / height);
    c.fillText(char, metrics[i]!.actualBoundingBoxLeft, 0);
    c.restore();
    x += (widths[i]! - overlaps[i]!) * scale + gap;
  }
}

// Read the alpha silhouette once, never in the animation loop. This lets a
// different brand or font move the roots, bridge anchors and windows together.
function survey(word: string, font: string) {
  const mask = document.createElement("canvas");
  mask.width = W;
  mask.height = 500;
  const c = mask.getContext("2d")!;
  lettering(c, word, font);
  const pixels = c.getImageData(0, 0, W, 500).data;
  const solid = (x: number, y: number) =>
    (pixels[(y * W + x) * 4 + 3] ?? 0) > 190;
  const ground = Array.from({ length: W }, (_, x) => {
    for (let y = cap - 8; y < baseline - 6; y++) if (solid(x, y)) return y;
    return 500;
  });
  const windows: Point[] = [];
  const rnd = sequence(918);
  for (let x = 60; x < 1390; x += 14)
    for (let y = 258; y < 472; y += 19) {
      if (
        rnd() < 0.22 &&
        solid(x - 4, y - 4) &&
        solid(x + 9, y - 4) &&
        solid(x - 4, y + 11) &&
        solid(x + 9, y + 11)
      )
        windows.push([x, y]);
    }
  // Find horizontal surfaces both on top of a letter and inside its counters.
  const sites: [number, number, number][] = [];
  for (let x = 53; x < 1387; x += 3) {
    let gap = 200;
    for (let y = cap - 8; y < baseline - 3; y++) {
      if (!solid(x, y)) {
        gap++;
        continue;
      }
      if (
        gap > 26 &&
        solid(x - 2, y + 2) &&
        solid(x + 2, y + 2) &&
        !solid(x - 2, y - 3) &&
        !solid(x + 2, y - 3)
      ) {
        sites.push([x, y, y > cap + 75 ? Math.min(gap, 86) : gap]);
      }
      gap = 0;
    }
  }
  const ledges: Point[] = [];
  const bridges: Point[] = [];
  let last = -1;
  for (let x = 55; x < 1385; x++) {
    const y = ground[x]!;
    if (y < cap + 8) {
      if (last > 0 && x - last > 45 && x - last < 205)
        bridges.push([last - 4, x + 4]);
      last = x;
    }
    if (
      y < cap + 90 &&
      Math.abs(ground[x - 4]! - y) < 6 &&
      Math.abs(ground[x + 4]! - y) < 6
    )
      ledges.push([x, y]);
  }
  const anchor = (goal: number) =>
    ledges.reduce<Point>(
      (best, p) => {
        const cost = ([x, y]: Point) =>
          Math.abs(x - goal) +
          Math.abs(y - cap) * 3 +
          Math.abs(ground[x + 13]! - ground[x - 13]!) * 3;
        return cost(p) < cost(best) ? p : best;
      },
      ledges[0] ?? [goal, cap],
    );
  return {
    windows,
    sites,
    bridges: bridges.filter((_, i) => i % 3 === 0).slice(0, 3),
    station: anchor(646),
    cabin: anchor(156),
    lodge: anchor(1210),
    flag: anchor(863),
  };
}
type Survey = ReturnType<typeof survey>;

function structures(c: Pen, map: Survey, night: boolean) {
  const ink = night ? "#0a1227" : "#132639";
  for (const [left, right] of map.bridges) {
    const arch = (x: number) =>
      cap + 4 - 10 * Math.sin((Math.PI * (x - left)) / (right - left));
    for (let x = left; x < right; x += 6)
      line(c, ink, 1, [x, arch(x)], [x, arch(x) - 10]);
    for (const offset of [0, 10]) {
      c.beginPath();
      for (let x = left; x <= right; x++) c.lineTo(x, arch(x) - offset);
      c.strokeStyle = ink;
      c.lineWidth = offset ? 1.5 : 3;
      c.stroke();
    }
  }
  const [tentX, tentY] = map.lodge;
  c.save();
  c.translate(tentX, tentY + 2);
  shape(c, "#ad4234", [
    [-27, 0],
    [-5, -29],
    [12, -25],
    [28, 0],
  ]);
  shape(c, night ? "#ff8731" : "#ffb841", [
    [-27, 0],
    [-5, -29],
    [10, 0],
  ]);
  shape(c, night ? "#ffed93" : "#623933", [
    [-16, 0],
    [-6, -21],
    [1, 0],
  ]);
  line(c, ink, 1, [-30, 0], [-4, -33], [13, 0]);
  if (night) glow(c, -6, -10, 37, "#ffbe4188");
  c.restore();
  {
    const [x, y] = map.cabin;
    c.save();
    c.translate(x, y + 4);
    c.fillStyle = night ? "#a25c46" : "#c05635";
    c.fillRect(6, -37, 5, 18);
    c.fillStyle = night ? "#3e4258" : "#a85e46";
    c.fillRect(-27, -21, 29, 22);
    shape(c, night ? "#696782" : "#ffe1a6", [
      [-1, 0],
      [-1, -23],
      [11, -35],
      [23, -22],
      [23, 0],
    ]);
    shape(c, night ? "#231e32" : "#713230", [
      [-32, -20],
      [-19, -36],
      [12, -36],
      [-2, -20],
    ]);
    line(c, ink, 3, [-5, -19], [11, -36], [26, -19]);
    c.fillStyle = ink;
    c.fillRect(8, -15, 7, 15);
    for (const a of [-22, -12, 9, 18]) {
      const b = a === 9 ? -25 : -15;
      c.fillStyle = night ? "#ffdd76" : "#35444b";
      c.fillRect(a, b, 4, 6);
      if (night) glow(c, a + 2, b + 3, 11, "#ffb354a0");
    }
    c.restore();
  }
  const [x, y] = map.flag;
  line(c, ink, 2, [x, y + 2], [x, y - 48]);
  shape(c, "#fa592e", [
    [x + 1, y - 48],
    [x + 26, y - 43],
    [x + 1, y - 34],
  ]);
  if (night)
    for (const [a, b] of map.windows) {
      c.fillStyle = a % 3 ? "#ffd182" : "#ffaf66";
      c.fillRect(a, b, 4.5, 7);
      glow(c, a + 2, b + 4, 12, "#ffad482d");
    }
}

// Each plant is illustrated once, then reused at different sizes as it grows.
// A shared sheet keeps the number of GPU textures independent of forest density.
const variants = 8;
const tileWidth = 100,
  tileHeight = 160,
  rootY = 145;
const species = ["spruce", "fir", "larch", "birch", "maple", "meadow"] as const;
type Species = (typeof species)[number];
type Colors = readonly [string, string, string, string];
const daylight: Record<Species, Colors> = {
  spruce: ["#102d3a", "#10464b", "#247066", "#699773"],
  fir: ["#133446", "#1b5058", "#417a78", "#89a783"],
  larch: ["#623c29", "#b65b29", "#eb9335", "#ffce61"],
  birch: ["#834128", "#d06126", "#f6a539", "#ffda68"],
  maple: ["#77362d", "#b93e22", "#ee662e", "#ffac46"],
  meadow: ["#17383c", "#306151", "#689046", "#d1c661"],
};
const moonlight: Record<Species, Colors> = {
  spruce: ["#081529", "#102c41", "#1c4955", "#5b9796"],
  fir: ["#0c1932", "#193350", "#305475", "#759bb5"],
  larch: ["#302235", "#663b42", "#a55945", "#e79859"],
  birch: ["#392236", "#8b4843", "#c47246", "#f4a957"],
  maple: ["#361930", "#652d43", "#a94445", "#ee8157"],
  meadow: ["#0a1e35", "#1d414d", "#356260", "#81ae88"],
};

function conifer(c: Pen, ink: Colors, rnd: () => number, narrow: boolean) {
  const reach = narrow ? 17 + rnd() * 7 : 25 + rnd() * 10;
  const layers = 15 + Math.floor(rnd() * 5);
  const lean = (rnd() - 0.5) * 8;
  const trunk = (level: number) => lean * (1 - level) ** 2;
  shape(c, ink[0], [
    [-2, 1],
    [lean, -138],
    [2, 1],
  ]);
  // Drooping boughs, broken tips and a sunlit edge on the right.
  for (let i = layers; i >= 0; i--) {
    const p = i / layers;
    const x = trunk(p),
      y = -138 + p * 106;
    for (const side of [-1, 1]) {
      const length = (2 + reach * Math.pow(p, 0.84)) * (0.72 + 0.35 * rnd());
      const fall = 6 + p * 7 + rnd() * 6;
      const shade = side === -1 ? 0 : 1;
      const bough: Point[] = [[x - side * 2.5, y - 4]];
      for (let j = 1; j <= 6; j++) {
        const f = j / 6;
        bough.push([
          x + side * length * f,
          y + fall * (1 - (1 - f) ** 2) - rnd() * 3,
        ]);
      }
      for (let j = 6; j >= 1; j--) {
        const f = j / 6;
        bough.push(
          [x + side * (length * f - 1), y + fall + 2 + rnd() * 5],
          [x + side * length * (f - 0.18), y + fall - 1 + rnd() * 2],
        );
      }
      shape(c, ink[shade]!, bough);
      for (let j = 0; j < 7; j++) {
        const f = rnd(),
          u = x + side * length * f,
          v = y + fall * f * (2 - f);
        shape(c, ink[shade + (rnd() > 0.23 ? 1 : 2)]!, [
          [u - side * 4, v - 5],
          [u + side * (rnd() * 6 + 2), v + rnd() * 3],
          [u, v + 2],
          [u - side * 5, v - 1],
        ]);
      }
    }
  }
}

function broadleaf(c: Pen, ink: Colors, rnd: () => number, round: boolean) {
  const spread = round ? 30 : 17,
    lean = (rnd() - 0.5) * 13;
  const bark = ink[0];
  shape(c, bark, [
    [-2.2, 0],
    [0, -50],
    [lean, -128],
    [3, -54],
    [2, 0],
  ]);
  for (let j = 0; j < 19; j++) {
    const p = j / 19,
      side = j % 2 ? 1 : -1;
    const x =
      lean * p +
      side *
        (0.4 + rnd() * 0.6) *
        spread *
        Math.sin(Math.PI * (0.17 + 0.83 * p));
    const y = -43 - p * 82 - rnd() * 7;
    line(c, bark, 1.4, [lean * p * 0.6, y + 26], [x * 0.75, y + 10], [x, y]);
    const r = (round ? 10 : 7) + rnd() * 4;
    dot(c, ink[x > 0 ? 1 : 0], x, y, r * 0.84);
    for (let i = 0; i < 34; i++) {
      const angle = rnd() * tau,
        distance = Math.sqrt(rnd()) * r * 1.35;
      const u = x + Math.sin(angle) * distance,
        v = y + Math.cos(angle) * distance;
      const intensity = (u - x) * 0.35 - (v - y) + x * 0.19 + rnd() * 8;
      const tone =
        intensity > 14 ? 3 : intensity > 6 ? 2 : intensity > -1 ? 1 : 0;
      dot(c, ink[tone], u, v, 1 + rnd() * 2.9);
      if (i % 5 === 0) dot(c, ink[2], u + 4, v - 4, 1.3);
    }
  }
}

function meadow(c: Pen, ink: Colors, rnd: () => number, night: boolean) {
  // This tile is drawn at the foot of the trees at its own aspect ratio.
  for (let i = 0; i < 56; i++) {
    const x = rnd() * 80 - 40,
      h = 6 + rnd() ** 2 * 24,
      lean = (rnd() - 0.5) * 19;
    shape(c, ink[Math.floor(rnd() * 3)]!, [
      [x - 3, 1],
      [x + lean, -h],
      [x + 3, 1],
    ]);
  }
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 70 - 35;
    dot(c, ink[rnd() > 0.48 ? 0 : 1], x, -rnd() * 5, 2 + rnd() * 6);
    if (i % 6 === 0) {
      const length = 4 + rnd() * 10;
      line(c, ink[1], 1.6, [x, 0], [x - 3, length * 0.55], [x, length]);
      dot(c, ink[2], x - 2, length * 0.6, 2.1);
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = rnd() * 68 - 34,
      y = -12 - rnd() * 30;
    line(c, ink[2], 1.4, [x, 0], [x + 3, y * 0.5], [x, y]);
    const petal = night
      ? "#ffd990"
      : i % 3 === 0
        ? "#fff1c8"
        : i % 3 === 1
          ? "#ff8042"
          : "#ffc742";
    dot(c, petal, x, y, 2 + rnd() * 2);
  }
}

function forestSheet(night: boolean) {
  const image = document.createElement("canvas");
  image.width = variants * tileWidth * 2;
  image.height = species.length * tileHeight * 2;
  const pen = image.getContext("2d")!;
  pen.scale(2, 2);
  species.forEach((name, row) => {
    const ink = (night ? moonlight : daylight)[name];
    for (let i = 0; i < variants; i++) {
      const rnd = sequence(49943 + row * 709 + i * 101);
      pen.save();
      pen.translate(i * tileWidth + tileWidth / 2, row * tileHeight + rootY);
      pen.beginPath();
      pen.rect(-tileWidth / 2 + 1, -rootY + 1, tileWidth - 2, tileHeight - 2);
      pen.clip();
      if (name === "meadow") meadow(pen, ink, rnd, night);
      else if (name === "maple" || name === "birch")
        broadleaf(pen, ink, rnd, name === "maple");
      else conifer(pen, ink, rnd, name !== "spruce");
      pen.restore();
    }
  });
  return image;
}

function flora(map: Survey, density: number) {
  const rnd = sequence(5041);
  const trees = [];
  const lastX = [-100, -100, -100];
  // Spaced groves leave clearings around the buildings and the sun.
  for (const [x, y, clearance] of map.sites) {
    const distance = Math.min(
      Math.abs(map.cabin[0] - x) - 26,
      Math.abs(map.lodge[0] - x) - 27,
      Math.abs(map.station[0] - x) - 14,
      Math.abs(map.flag[0] - x) - 9,
    );
    const grove =
      0.5 + 0.24 * Math.cos(x * 0.033) + 0.26 * Math.sin(x * 0.071 + 1);
    const arch = clearance < 180;
    for (const layer of [0, 1, 2]) {
      const flower = layer === 2;
      if (!flower && (distance < 1 || clearance < 42)) continue;
      const spacing = [11, 18, 12][layer]!;
      if (
        rnd() >
        ((density * (flower ? 0.96 : 0.44 + grove * 0.68)) / spacing) * 3
      )
        continue;
      if (x - lastX[layer]! < spacing * 0.59) continue;
      lastX[layer] = x;
      const seed = rnd();
      const type: Species = flower
        ? "meadow"
        : layer === 0 || rnd() > 0.33
          ? rnd() < 0.6
            ? "spruce"
            : "fir"
          : rnd() < 0.42
            ? "larch"
            : rnd() < 0.57
              ? "maple"
              : "birch";
      const size =
        layer === 0
          ? 36 + 54 * grove
          : layer === 1
            ? 52 + 103 * grove
            : 11 + 11 * grove;
      const limit = Math.min(
        clearance * 0.75,
        Math.abs(x - 1084) < 50 ? 58 : 160,
        distance * 4 + 32,
      );
      const height = flower
        ? size * (0.6 + 0.5 * rnd())
        : Math.min(size * (0.6 + rnd() * 0.5), limit);
      const width = height * (flower ? 1.65 : 0.63 + rnd() * 0.21);
      trees.push({
        x,
        y,
        height,
        width,
        layer,
        seed,
        flower,
        row: species.indexOf(type),
        column: Math.floor(rnd() * variants),
        breeze: 0,
        velocity: 0,
        start: 0,
        amount: 0,
        grown: false,
        initial:
          flower ||
          (!arch &&
            (layer === 0
              ? seed < 0.54
              : seed < 0.32 || (type === "maple" && seed < 0.92))),
      });
    }
  }
  return trees.sort((a, b) => a.layer - b.layer || b.height - a.height);
}

function walkers(c: Pen, map: Survey, t: number, night: boolean) {
  const bridge = map.bridges[0];
  if (bridge) {
    const [a, b] = bridge;
    const p = 0.5 + 0.44 * Math.sin(t * 0.3);
    const x = a + p * (b - a),
      y = cap + 3 - 10 * Math.sin(Math.PI * p);
    const step = 3 * Math.sin(t * 6);
    c.save();
    c.translate(x, y);
    c.scale(Math.cos(t * 0.3) > 0 ? 1 : -1, 1);
    line(c, "#101a30", 2, [-step, 0], [0, -8], [step, 0]);
    line(c, "#f25128", 5, [0, -8], [1, -15]);
    line(c, night ? "#ffe794" : "#23354a", 3, [-3, -9], [-3, -14]);
    dot(c, "#f5b66f", 1, -18, 2.5);
    line(c, "#122037", 2.6, [-2, -20], [4, -20]);
    if (night) glow(c, -3, -12, 16, "#ffc55b77");
    c.restore();
  }
  for (let i = 0; i < 5; i++) {
    const p = (i / 5 + t * 0.23) % 1;
    const [x, y] = map.cabin;
    c.globalAlpha = (1 - p) * 0.48;
    dot(
      c,
      "#fff2dd",
      x + 8 + p * 20 + Math.sin(p * 7 + t) * 4,
      y - 36 - p * 55,
      2 + p * 6,
    );
  }
  c.globalAlpha = 1;
}

function cableCar(
  c: Pen,
  station: Point,
  t: number,
  night: boolean,
  extra: number,
) {
  const [end, base] = station;
  const ink = night ? "#11182b" : "#1c3042";
  const height = (x: number) =>
    base -
    118 -
    (1 - x / end) * (88 + extra * 0.48) +
    Math.sin((Math.PI * x) / end) * 31;
  const top = height(end);
  line(
    c,
    ink,
    3,
    [end - 11, base + 1],
    [end - 3, top - 3],
    [end + 3, top - 3],
    [end + 11, base + 1],
  );
  line(
    c,
    ink,
    2,
    [end - 8, base - 20],
    [end + 6, base - 53],
    [end - 5, base - 83],
    [end + 5, base - 83],
    [end - 6, base - 53],
    [end + 8, base - 20],
  );
  line(c, ink, 5, [end - 16, top], [end + 16, top]);
  c.beginPath();
  for (let x = 0; x <= end; x++) c.lineTo(x, height(x));
  c.strokeStyle = ink;
  c.lineWidth = 1.7;
  c.stroke();
  const x = end * (0.48 + 0.445 * Math.sin(t * 0.155)),
    y = height(x);
  c.save();
  c.translate(x, y);
  c.rotate(0.04 * Math.sin(t * 2.1));
  line(c, ink, 3, [-6, 0], [6, 0]);
  line(c, ink, 2.8, [1, 0], [-4, 10], [0, 18]);
  c.fillStyle = ink;
  c.beginPath();
  c.roundRect(-24, 16, 48, 35, 9);
  c.fill();
  c.fillStyle = night ? "#b84135" : "#f34b28";
  c.beginPath();
  c.roundRect(-23, 17, 46, 31, 8);
  c.fill();
  for (let i = 0; i < 3; i++) {
    c.fillStyle = night ? "#ffca75" : "#273e4e";
    c.fillRect(-20 + i * 14, 21, 12, 14);
    c.fillStyle = "#ffffff40";
    c.fillRect(-19 + i * 14, 22, 2, 12);
  }
  line(c, "#ffeac5", 2, [-22, 39], [22, 39]);
  if (night) glow(c, 0, 27, 40, "#ffc9644a");
  c.restore();
}

function flight(c: Pen, t: number, night: boolean, extra: number) {
  for (let i = 0; i < 6; i++) {
    const x = ((t * 16 + 766 + i * 22) % 1650) - 75;
    const y =
      96 - extra * 0.58 + Math.abs(3 - i) * 10 + Math.sin(t * 1.3 + i * 3) * 5;
    const wing = Math.cos(t * 4 + i) * 5;
    line(
      c,
      night ? "#ffe9b6" : "#34394c",
      1.7,
      [x - 7, y - wing],
      [x - 3, y - 2],
      [x, y + 1],
      [x + 4, y - 2],
      [x + 8, y - wing],
    );
  }
  if (night) {
    const p = (t % 11) / 1.6;
    if (p < 1) {
      c.globalAlpha = Math.sin(p * Math.PI);
      const x = 1190 - p * 380,
        y = 12 - extra * 0.85 + p * 144;
      const trail = c.createLinearGradient(x, y, x + 160, y - 60);
      trail.addColorStop(0, "#fffde2");
      trail.addColorStop(1, "#ffffff00");
      shape(c, trail, [
        [x, y],
        [x + 160, y - 60],
        [x + 1, y + 2],
      ]);
      dot(c, "#fff", x, y, 2);
      c.globalAlpha = 1;
    }
  }
}

export function mountAlpineScene(
  canvas: HTMLCanvasElement,
  word: string,
  density: number,
  still = false,
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const c: Pen = context;
  const font = getComputedStyle(canvas).fontFamily;
  const map = survey(word, font);
  const forest = flora(map, Math.max(0, Math.min(2, density)));
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let night = false,
    visible = false,
    frame = 0,
    last = 0,
    time = 0,
    extra = 0;
  type Layers = { art: HTMLCanvasElement; sheet: HTMLCanvasElement };
  let cache: Layers | undefined,
    previous: Layers | undefined,
    fade = 1;
  let paused = false;
  const reduced = () => still || motion.matches || paused;
  function bake(sheet = forestSheet(night)) {
    const layer = document.createElement("canvas");
    layer.width = canvas.width;
    layer.height = canvas.height;
    const ctx = layer.getContext("2d")!;
    ctx.setTransform(layer.width / W, 0, 0, layer.height / (500 + extra), 0, 0);
    ctx.translate(0, extra);
    landscape(ctx, night, extra, sheet);
    ctx.fillStyle = night ? "#0a1227" : "#132639";
    lettering(ctx, word, font);
    structures(ctx, map, night);
    return { art: layer, sheet };
  }
  function draw(dt: number) {
    if (!cache) return;
    c.resetTransform();
    if (previous) {
      fade = Math.min(1, fade + dt * 1.55);
      c.drawImage(previous.art, 0, 0);
      c.globalAlpha = fade * fade * (3 - 2 * fade);
      if (fade === 1) previous = undefined;
    }
    c.drawImage(cache.art, 0, 0);
    c.globalAlpha = 1;
    c.scale(canvas.width / W, canvas.height / (500 + extra));
    c.translate(0, extra);
    const ctx = c;
    walkers(ctx, map, time, night);
    flight(ctx, time, night, extra);
    const wind = time * 1.65;
    const immediate = reduced();
    for (const tree of forest) {
      if (tree.start > time && !immediate && !tree.amount) continue;
      const { x, y, height, width, layer, flower, seed } = tree;
      const target = tree.grown ? 1 : 0;
      tree.amount = immediate
        ? target
        : Math.max(
            0,
            Math.min(
              1,
              tree.amount +
                (target ? 1 : -1) *
                  dt *
                  (1.15 + seed * 0.82 + (flower ? 0.75 : 0)),
            ),
          );
      if (!tree.amount) continue;
      const p = tree.amount,
        growth = p * p * (3 - 2 * p) + Math.sin(p * Math.PI) * p * 0.42;
      // Damped wind impulse. Substeps keep the spring stable on slow frames.
      if (immediate) {
        tree.velocity = 0;
        tree.breeze = 0;
      }
      for (let elapsed = 0; elapsed < dt; elapsed += 0.016) {
        const step = Math.min(0.016, dt - elapsed);
        tree.velocity -= step * (tree.breeze * 84 + tree.velocity * 8.6);
        tree.breeze += tree.velocity * step;
      }
      const sway =
        tree.breeze +
        (0.019 * Math.sin(wind + x * 0.017) +
          0.012 * Math.sin(2.5 * wind + x * 0.071)) *
          (flower ? 3 : 1);
      ctx.save();
      ctx.translate(x, y + 1);
      ctx.transform(1, 0, -sway, 1, 0, 0);
      ctx.scale(Math.pow(growth, 1.26), growth);
      const opacity = layer === 0 ? 0.73 : 1;
      const tileHeightUsed = flower ? 64 : tileHeight;
      const originY = rootY - (tileHeight - tileHeightUsed);
      function stamp(sheet: HTMLCanvasElement, alpha: number) {
        ctx.globalAlpha = opacity * alpha;
        ctx.drawImage(
          sheet,
          tree.column * tileWidth * 2,
          ((tree.row + 1) * tileHeight - tileHeightUsed) * 2,
          tileWidth * 2,
          tileHeightUsed * 2,
          -width / 2,
          -height,
          width,
          (height * tileHeightUsed) / originY,
        );
      }
      if (previous) stamp(previous.sheet, 1 - fade);
      stamp(cache.sheet, previous ? fade : 1);
      ctx.restore();
      if (
        !flower &&
        tree.grown &&
        !immediate &&
        (p < 1 || Math.abs(tree.breeze) > 0.06)
      ) {
        const drift = p < 1 ? p : Math.min(1, Math.abs(tree.breeze) * 5);
        ctx.save();
        ctx.globalAlpha = p < 1 ? Math.sin(p * Math.PI) : drift * 0.75;
        ctx.translate(
          x + Math.sin(drift * 5 + seed * 47) * 16 + sway * height,
          y - height * growth - 23 * drift,
        );
        ctx.rotate(seed * 90 + drift * 6);
        shape(ctx, night ? "#ffe990" : tree.row > 1 ? "#ff8b28" : "#9db453", [
          [0, -4],
          [2, 0],
          [0, 4],
          [-2, 0],
        ]);
        ctx.restore();
      }
      if (night && layer !== 0 && seed > 0.78) {
        const z =
          y - height * growth - 7 + Math.cos(time * 1.3 + seed * 50) * 8;
        const u = x + Math.sin(time + seed * 112) * 10;
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 2.7 + seed * 104);
        glow(ctx, u, z, 12, "#ffcf5680");
        dot(ctx, "#ffeb99", u, z, 1.6 * growth);
        ctx.globalAlpha = 1;
      }
    }
    cableCar(ctx, map.station, time, night, extra);
  }
  function tick(now: number) {
    frame = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.08) : 0;
    if (dt < 1 / 32 && last) {
      frame = requestAnimationFrame(tick);
      return;
    }
    last = now;
    time += dt;
    draw(dt);
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (!visible) return;
    if (reduced()) previous = undefined;
    draw(0);
    if (!reduced()) frame = requestAnimationFrame(tick);
  }
  function resize() {
    if (!visible) return;
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(devicePixelRatio || 1, 2, 2560 / width);
    const w = Math.round(width * scale),
      h = Math.round(height * scale);
    if (cache && canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    extra = Math.max(0, (W * height) / width - 500);
    previous = undefined;
    cache = bake(cache?.sheet);
    sync();
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    resize();
    sync();
  });
  const size = new ResizeObserver(resize);
  size.observe(canvas);
  observer.observe(canvas);
  motion.addEventListener("change", sync);
  for (const tree of forest) {
    tree.grown = still || tree.initial;
    tree.amount = tree.grown ? 1 : 0;
  }
  return {
    paint(from: number, to: number) {
      const a = Math.min(from, to) * W,
        b = Math.max(from, to) * W;
      for (const tree of forest) {
        const radius = 87 + tree.seed * 34;
        if (tree.x < a - radius || tree.x > b + radius) continue;
        if (!tree.grown)
          tree.start =
            time +
            Math.max(a - tree.x, 0, tree.x - b) * 0.0014 +
            tree.seed * 0.07;
        tree.grown = true;
        if (!reduced()) {
          const distance = Math.max(a - tree.x, tree.x - b, 0);
          const strength = Math.max(0, 1 - distance / 96);
          tree.velocity = Math.max(
            -1.65,
            Math.min(1.65, tree.velocity + (to - from) * 19 * strength),
          );
        }
      }
      if (reduced()) draw(0);
    },
    fill(grow: boolean) {
      for (const tree of forest) {
        tree.grown = grow;
        tree.start = grow ? time + (tree.x / W) * 0.8 + tree.seed * 0.16 : time;
      }
      if (reduced()) draw(0);
    },
    pause(value: boolean) {
      paused = value;
      sync();
    },
    setNight(value: boolean) {
      if (value === night) return;
      night = value;
      if (!cache) return;
      previous = cache;
      fade = 0;
      cache = bake();
      sync();
    },
    destroy() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      size.disconnect();
      motion.removeEventListener("change", sync);
    },
  };
}
