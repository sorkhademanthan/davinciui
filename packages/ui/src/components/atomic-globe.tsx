"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import * as THREE from "three";

export type GlobeTheme = "midnight" | "aurora" | "daylight" | "paper" | "atlas";
type Formation = "sweep" | "bloom" | "scatter" | "drift" | "instant";
type CursorEffect = "sonar" | "halo" | "wake";
type RouteStyle = "solid" | "dashed" | "beads" | "pulse" | "comet";
type PinIcon = "needle" | "teardrop" | "ring" | "diamond" | "flag";
export interface GlobePlace {
  id: string;
  name: string;
  lat: number;
  lng: number;
  description?: string;
  image?: string;
  href?: string;
  actionLabel?: string;
}
interface Palette {
  background: string;
  land: string;
  accent: string;
  ink: string;
}
export interface AtomicGlobeProps {
  theme?: GlobeTheme;
  colors?: Partial<Palette>;
  places?: readonly GlobePlace[];
  routes?: readonly (readonly [string, string])[];
  routeStyle?: RouteStyle;
  formation?: Formation;
  cursorEffect?: CursorEffect;
  marker?: "pin" | "beacon";
  pinIcon?: PinIcon;
  density?: number;
  pointSize?: number;
  rotationSpeed?: number;
  verticalTilt?: boolean;
  springBack?: boolean;
  scale?: number;
  maxPixelRatio?: number;
  countryTooltips?: boolean;
  onCountryHover?: (country: { code: string; name: string } | null) => void;
  className?: string;
  style?: CSSProperties;
}
const palettes: Record<GlobeTheme, Palette> = {
  atlas: {
    background: "#211919",
    land: "#edc699",
    accent: "#fc9164",
    ink: "#fff1df",
  },
  midnight: {
    background: "#090e1e",
    land: "#d4dfff",
    accent: "#81a9ff",
    ink: "#eef2ff",
  },
  aurora: {
    background: "#07130f",
    land: "#c3ecdb",
    accent: "#6deab7",
    ink: "#e2fff2",
  },
  daylight: {
    background: "#ffffff",
    land: "#737b97",
    accent: "#4754a0",
    ink: "#182e4d",
  },
  paper: {
    background: "#f3f1eb",
    land: "#484746",
    accent: "#69655d",
    ink: "#332e27",
  },
};
const presets = {
  atlas: {
    formation: "sweep",
    cursor: "halo",
    route: "dashed",
    marker: "pin",
    density: 132000,
  },
  midnight: {
    formation: "bloom",
    cursor: "halo",
    route: "beads",
    marker: "pin",
    density: 155000,
  },
  aurora: {
    formation: "sweep",
    cursor: "sonar",
    route: "dashed",
    marker: "beacon",
    density: 90000,
  },
  daylight: {
    formation: "scatter",
    cursor: "wake",
    route: "pulse",
    marker: "beacon",
    density: 245000,
  },
  paper: {
    formation: "drift",
    cursor: "sonar",
    route: "comet",
    marker: "beacon",
    density: 90000,
  },
} as const;
const locations: GlobePlace[] = [
  {
    id: "new-york",
    name: "New York",
    lat: 40.71,
    lng: -74.01,
    description: "The largest city in the United States, on the Hudson River.",
  },
  {
    id: "brasilia",
    name: "Brasília",
    lat: -15.79,
    lng: -47.88,
    description: "Brazil’s planned capital in the central highlands.",
  },
  {
    id: "london",
    name: "London",
    lat: 51.51,
    lng: -0.13,
    description: "The capital of the United Kingdom on the River Thames.",
  },
  {
    id: "paris",
    name: "Paris",
    lat: 48.86,
    lng: 2.35,
    description: "France’s capital on the River Seine.",
  },
  {
    id: "cairo",
    name: "Cairo",
    lat: 30.04,
    lng: 31.24,
    description: "Egypt’s capital on the banks of the Nile.",
  },
  {
    id: "tokyo",
    name: "Tokyo",
    lat: 35.68,
    lng: 139.65,
    description: "Japan’s capital on Tokyo Bay.",
  },
  {
    id: "sydney",
    name: "Sydney",
    lat: -33.87,
    lng: 151.21,
    description: "Australia’s largest city on its southeastern coast.",
  },
];
const RAD = Math.PI / 180;
const icons: Record<PinIcon, string> = {
  needle: "⚲",
  teardrop: "📍",
  ring: "○",
  diamond: "◇",
  flag: "⚑",
};
function surface(lat: number, lng: number) {
  const c = Math.cos(lat * RAD);
  return new THREE.Vector3(
    c * Math.sin(lng * RAD),
    Math.sin(lat * RAD),
    c * Math.cos(lng * RAD),
  );
}
let grid: Uint8Array | undefined;
function countryAt(lat: number, lng: number) {
  if (!grid) {
    grid = new Uint8Array(720 * 360);
    const runs = atob(WORLD);
    let offset = 0;
    for (let i = 0; i < runs.length; i += 2) {
      const end = offset + runs.charCodeAt(i + 1);
      grid.fill(runs.charCodeAt(i), offset, end);
      offset = end;
    }
  }
  const row = Math.min(359, Math.floor((90 - lat) * 2));
  const col = ((Math.floor((lng + 180) * 2) % 720) + 720) % 720;
  return grid[row * 720 + col] || 0;
}

const vertex = `
attribute float country, seed;
uniform float clock, mode, effect, picked, size, still;
uniform vec3 hit, velocity;
varying float shade, highlight;
void main(){
  vec3 p=position;
  float t=clamp(clock/1.9,0.,1.);
  float phase=mode<0.5 ? (position.y+1.)*.32 : seed*.37;
  float progress=mode>3.5 || still>.5 ? 1. : smoothstep(phase,phase+.58,t);
  if(mode<.5) p*=mix(.89,1.,progress);
  else if(mode<1.5) p*=mix(.05,1.,progress);
  else if(mode<2.5) p+=vec3(sin(seed*637.),1.+seed,cos(seed*429.))*(1.-progress);
  else if(mode<3.5 && still<.5) p+=.014*sin(vec3(2.,3.,5.)*clock+seed*50.);
  float d=length(position-hit);
  float local=exp(-18.*d*d);
  float wave=sin(d*34.-clock*5.)*local;
  if(effect<.5 && still<.5) p+=position*wave*.022;
  if(effect>1.5 && still<.5) p+=velocity*local*.18;
  float front=(mat3(modelViewMatrix)*position).z;
  shade=mix(.055, .44+seed*.56,smoothstep(-.025,.09,front))*progress;
  highlight=max(step(abs(country-picked),.25)*step(.01,front),local*(effect<.5 ? max(0.,wave) : .55));
  gl_PointSize=max(1.,size*(.62+seed*.65+highlight*.28));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const fragment = `
uniform vec3 land,accent;
varying float shade,highlight;
void main(){
  float r=length(gl_PointCoord-.5);
  if(r>.5) discard;
  gl_FragColor=vec4(mix(land,accent,highlight),min(1.,shade+highlight*.34)*(1.-smoothstep(.26,.5,r)));
  #include <colorspace_fragment>
}`;

export function AtomicGlobe({
  theme = "midnight",
  colors,
  places = locations,
  routes,
  routeStyle,
  formation,
  cursorEffect,
  marker,
  pinIcon = theme === "atlas" ? "diamond" : "needle",
  density,
  pointSize = 1.5,
  rotationSpeed = 0.055,
  verticalTilt = theme !== "daylight",
  springBack = true,
  scale = 0.8,
  maxPixelRatio = 2,
  countryTooltips = true,
  onCountryHover,
  className,
  style,
}: AtomicGlobeProps) {
  const host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<(HTMLButtonElement | null)[]>([]),
    tip = useRef<HTMLDivElement>(null);
  const focus = useRef<GlobePlace | null>(null),
    callback = useRef(onCountryHover);
  const markerHover = useRef(false);
  const markerFocus = useRef(false);
  const [selected, setSelected] = useState<GlobePlace | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    callback.current = onCountryHover;
  }, [onCountryHover]);
  const palette = { ...palettes[theme], ...colors };
  const { land, accent, background, ink } = palette;
  const preset = presets[theme],
    mode = formation ?? preset.formation,
    effect = cursorEffect ?? preset.cursor;
  const route = routeStyle ?? preset.route,
    count = density ?? preset.density;
  const open = (place: GlobePlace | null) => {
    focus.current = place;
    setSelected(place);
  };
  const dismiss = () => {
    const index = places.findIndex((place) => place.id === focus.current?.id);
    open(null);
    const button = labels.current[index];
    (button && !button.hidden ? button : canvas.current)?.focus({
      preventScroll: true,
    });
  };
  useEffect(() => {
    const root = host.current!,
      el = canvas.current!,
      tooltip = tip.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: el,
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
      setFailed(false);
    } catch {
      setFailed(true);
      return;
    }
    const low =
      matchMedia("(pointer:coarse)").matches ||
      navigator.hardwareConcurrency <= 4;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const scene = new THREE.Scene(),
      group = new THREE.Group();
    scene.add(group);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
    camera.position.z = 4;
    group.rotation.order = "XYZ";
    let pitch = 0.32,
      yaw = -0.32;
    const total = Math.round(
      THREE.MathUtils.clamp(count, 1800, low ? 66000 : 260000),
    );
    const coords: number[] = [],
      ids: number[] = [],
      seeds: number[] = [];
    let random = 71321;
    function noise() {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
      return random / 4294967296;
    }
    for (let i = 0; i < total; i++) {
      const y = 1 - (2 * (i + noise())) / total;
      const lat = Math.asin(y) / RAD,
        lng = ((i * 137.507764 + noise() * 0.42) % 360) - 180;
      const id = countryAt(lat, lng);
      if (!id) continue;
      coords.push(...surface(lat, lng).toArray());
      ids.push(id);
      seeds.push(noise());
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(coords, 3),
    );
    geometry.setAttribute("country", new THREE.Float32BufferAttribute(ids, 1));
    geometry.setAttribute("seed", new THREE.Float32BufferAttribute(seeds, 1));
    const uniforms = {
      land: { value: new THREE.Color(land) },
      accent: { value: new THREE.Color(accent) },
      clock: { value: 0 },
      picked: { value: -1 },
      size: { value: 1 },
      still: { value: 0 },
      hit: { value: new THREE.Vector3(9, 9, 9) },
      velocity: { value: new THREE.Vector3() },
      mode: {
        value: ["sweep", "bloom", "scatter", "drift", "instant"].indexOf(mode),
      },
      effect: { value: ["sonar", "halo", "wake"].indexOf(effect) },
    };
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
    });
    group.add(new THREE.Points(geometry, material));
    // Use the same country IDs for the translucent surface fill and pointer picking.
    const countries = new THREE.DataTexture(grid!, 720, 360, THREE.RedFormat);
    countries.needsUpdate = true;
    const shellGeometry = new THREE.SphereGeometry(0.998, 96, 64);
    const shellMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        countries: { value: countries },
        atlas: { value: theme === "atlas" ? 1 : 0 },
        picked: uniforms.picked,
        accent: uniforms.accent,
      },
      vertexShader: `varying vec3 local; void main(){local=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D countries;uniform float picked,atlas;uniform vec3 accent;varying vec3 local;
        void main(){vec3 p=normalize(local);vec2 uv=vec2(fract(atan(p.x,p.z)/6.2831853+.5),.5-asin(clamp(p.y,-1.,1.))/3.14159265);
        float selected = 1.-step(.5,abs(texture2D(countries,uv).r*255.-picked));
        // A 30-degree graticule with screen-space antialiasing.
        vec2 cell = uv*vec2(12.,6.);
        vec2 edge = abs(fract(cell+.5)-.5)/max(fwidth(cell),vec2(.0001));
        float line = 1.-smoothstep(.15,1.05,min(edge.x,edge.y));
        float alpha = max(.32*selected,atlas*line*.28);
        if(alpha<.005) discard;
        gl_FragColor=vec4(accent,alpha);
        #include <colorspace_fragment>
        }`,
    });
    const shell = new THREE.Mesh(shellGeometry, shellMaterial);
    shell.renderOrder = -1;
    group.add(shell);
    const anchors = places.map((p) => surface(p.lat, p.lng));
    const arcs =
      routes ??
      places.flatMap((place, index): [string, string][] => {
        if (theme === "daylight")
          return places.slice(index + 1).map((other) => [place.id, other.id]);
        if (theme === "aurora") return index ? [[places[0]!.id, place.id]] : [];
        return [[place.id, places[(index + 1) % places.length]!.id]];
      });
    const routePositions: number[] = [],
      steps: number[] = [];
    for (const [from, to] of arcs) {
      const a = anchors[places.findIndex((p) => p.id === from)],
        b = anchors[places.findIndex((p) => p.id === to)];
      if (!a || !b || a.distanceToSquared(b) < 0.00001) continue;
      const angle = a.angleTo(b),
        axis = new THREE.Vector3().crossVectors(a, b);
      if (axis.lengthSq() < 1e-8)
        axis.crossVectors(
          a,
          Math.abs(a.y) < 0.9
            ? new THREE.Vector3(0, 1, 0)
            : new THREE.Vector3(1, 0, 0),
        );
      axis.normalize();
      for (let j = 0; j < 180; j++)
        for (const k of [j, j + 1]) {
          const t = k / 180,
            v = a
              .clone()
              .applyAxisAngle(axis, t * angle)
              .multiplyScalar(1 + 0.17 * Math.sin(Math.PI * t) * angle);
          routePositions.push(...v.toArray());
          steps.push(t);
        }
    }
    const lines = new THREE.BufferGeometry();
    lines.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(routePositions, 3),
    );
    lines.setAttribute("along", new THREE.Float32BufferAttribute(steps, 1));
    const routeMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        accent: uniforms.accent,
        clock: uniforms.clock,
        pattern: {
          value: ["solid", "dashed", "beads", "pulse", "comet"].indexOf(route),
        },
      },
      vertexShader: `attribute float along; varying float t,front; void main(){t=along;front=(mat3(modelViewMatrix)*position).z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform vec3 accent;uniform float clock,pattern;varying float t,front;
      void main(){float phase=fract(t-clock*.1); float a=.46;
      if(pattern==1.) a*=step(.45,fract(phase*14.));
      if(pattern==2.) a*=step(.72,fract(phase*56.));
      if(pattern==3.) a*=.36+.64*pow(.5+.5*cos(phase*12.566),3.);
      if(pattern==4.) a*=.17+1.9*pow(phase,8.);
      gl_FragColor=vec4(accent,a*smoothstep(-.1,.12,front));
      #include <colorspace_fragment>
      }`,
    });
    group.add(new THREE.LineSegments(lines, routeMaterial));
    let w = 1,
      h = 1,
      radius = 1;
    function resize() {
      w = Math.max(1, root.clientWidth);
      h = Math.max(1, root.clientHeight);
      radius = Math.min(w, h) * THREE.MathUtils.clamp(scale, 0.15, 2) * 0.5;
      camera.left = -w / (2 * radius);
      camera.right = -camera.left;
      camera.top = h / (2 * radius);
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(
        Math.min(devicePixelRatio, low ? 1.5 : 2.5, Math.max(1, maxPixelRatio)),
      );
      renderer.setSize(w, h, false);
      uniforms.size.value =
        renderer.getPixelRatio() *
        pointSize *
        Math.max(0.66, radius / 285) *
        (low ? 1.22 : 1);
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    let active = true,
      frame = 0,
      last = 0,
      clock = 0,
      pointer = false,
      drag: number | null = null,
      moved = false;
    let px = 0,
      py = 0,
      downX = 0,
      downY = 0,
      yawSpeed = 0,
      pitchSpeed = 0,
      lastMove = 0,
      resumeAt = 0,
      previousId = 0;
    const globePoint = new THREE.Vector3(),
      oldHit = new THREE.Vector3(),
      delta = new THREE.Vector3(),
      projected = new THREE.Vector3(),
      inverse = new THREE.Quaternion();
    function pick(id: number) {
      const item = COUNTRIES[id - 1];
      uniforms.picked.value = item && countryTooltips ? id : -1;
      shell.visible = theme === "atlas" || uniforms.picked.value > 0;
      tooltip.hidden = !item || !countryTooltips;
      if (id !== previousId) {
        previousId = id;
        tooltip.textContent = item?.[1] ?? "";
        callback.current?.(item ? { code: item[0], name: item[1] } : null);
      }
      if (!tooltip.hidden) {
        tooltip.style.left =
          Math.max(4, Math.min(w - tooltip.offsetWidth - 4, px + 14)) + "px";
        tooltip.style.top =
          Math.max(
            4,
            Math.min(
              h - tooltip.offsetHeight - 4,
              py - tooltip.offsetHeight - 9,
            ),
          ) + "px";
      }
    }
    function locate(e: PointerEvent) {
      const rect = el.getBoundingClientRect();
      px = e.clientX - rect.left;
      py = e.clientY - rect.top;
      pointer = true;
    }
    function down(e: PointerEvent) {
      if (drag !== null || e.button !== 0) return;
      locate(e);
      drag = e.pointerId;
      downX = px;
      downY = py;
      moved = false;
      yawSpeed = pitchSpeed = 0;
      lastMove = e.timeStamp;
      el.style.cursor = "grabbing";
      el.setPointerCapture(e.pointerId);
      open(null);
    }
    function move(e: PointerEvent) {
      if (drag !== null && drag !== e.pointerId) return;
      const x = px,
        y = py;
      locate(e);
      if (drag !== null) {
        if (!moved && Math.hypot(px - downX, py - downY) < 4) return;
        const dx = (px - (moved ? x : downX)) / radius;
        const dy = verticalTilt ? (py - (moved ? y : downY)) / radius : 0;
        moved = true;
        const elapsed = Math.max(0.004, (e.timeStamp - lastMove) / 1000);
        const blend = 1 - Math.exp(-elapsed * 24);
        yaw += dx;
        pitch = THREE.MathUtils.clamp(pitch + dy, -1.48, 1.48);
        yawSpeed = THREE.MathUtils.lerp(
          yawSpeed,
          THREE.MathUtils.clamp(dx / elapsed, -4, 4),
          blend,
        );
        pitchSpeed = THREE.MathUtils.lerp(
          pitchSpeed,
          THREE.MathUtils.clamp(dy / elapsed, -3, 3),
          blend,
        );
        lastMove = e.timeStamp;
      }
    }
    function release(e: PointerEvent) {
      if (drag !== e.pointerId) return;
      drag = null;
      const cancelled = e.type !== "pointerup";
      el.style.cursor = "grab";
      pointer = !moved && !cancelled;
      const releaseGain =
        cancelled || !moved || motion.matches
          ? 0
          : Math.exp(-Math.max(0, e.timeStamp - lastMove) / 65);
      yawSpeed *= releaseGain;
      pitchSpeed *= releaseGain;
      resumeAt = performance.now() + 700;
      if (el.hasPointerCapture(e.pointerId))
        el.releasePointerCapture(e.pointerId);
    }
    function leave() {
      if (drag === null) pointer = false;
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        open(null);
        pointer = false;
        return;
      }
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
        return;
      e.preventDefault();
      yawSpeed = pitchSpeed = 0;
      resumeAt = performance.now() + 900;
      open(null);
      pointer = false;
      if (e.key === "ArrowLeft") yaw -= 0.16;
      if (e.key === "ArrowRight") yaw += 0.16;
      if (verticalTilt)
        pitch = THREE.MathUtils.clamp(
          pitch +
            (e.key === "ArrowUp" ? -0.13 : e.key === "ArrowDown" ? 0.13 : 0),
          -1.48,
          1.48,
        );
    }
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("lostpointercapture", release);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("keydown", key);
    function draw(now: number) {
      if (!active) return;
      const dt = last ? Math.min(0.06, (now - last) / 1000) : 0;
      last = now;
      clock += dt;
      const still = motion.matches;
      const blend = still ? 1 : 1 - Math.exp(-dt * 6);
      const place = focus.current;
      if (place) {
        yawSpeed = pitchSpeed = 0;
        yaw +=
          Math.atan2(
            Math.sin(-place.lng * RAD - yaw),
            Math.cos(-place.lng * RAD - yaw),
          ) * blend;
        pitch += (place.lat * RAD - pitch) * blend;
      } else if (drag === null) {
        const overGlobe =
          pointer && Math.hypot(px - w / 2, py - h / 2) <= radius;
        if (still || overGlobe || markerHover.current || markerFocus.current) {
          yawSpeed = pitchSpeed = 0;
        } else {
          const damping = Math.exp(-5 * dt);
          yaw += (yawSpeed * (1 - damping)) / 5;
          pitch = THREE.MathUtils.clamp(
            pitch + (pitchSpeed * (1 - damping)) / 5,
            -1.48,
            1.48,
          );
          yawSpeed *= damping;
          pitchSpeed *= damping;
          if (now >= resumeAt) {
            yaw += rotationSpeed * dt;
            if (springBack) pitch += (0.32 - pitch) * (1 - Math.exp(-dt * 1.4));
          }
        }
      }
      group.rotation.set(pitch, yaw, 0);
      group.updateMatrixWorld();
      const x = (px - w / 2) / radius,
        y = (h / 2 - py) / radius,
        z2 = 1 - x * x - y * y;
      uniforms.still.value = +still;
      uniforms.clock.value = still ? 2 : clock;
      if (
        pointer &&
        drag === null &&
        !place &&
        z2 >= 0 &&
        (still || mode === "instant" || clock > 1.55)
      ) {
        inverse.copy(group.quaternion).invert();
        globePoint.set(x, y, Math.sqrt(z2)).applyQuaternion(inverse);
        oldHit.copy(uniforms.hit.value);
        uniforms.hit.value.copy(globePoint);
        if (oldHit.lengthSq() < 2)
          uniforms.velocity.value.lerp(
            delta.copy(globePoint).sub(oldHit).clampLength(0, 0.18),
            0.45,
          );
        pick(
          countryAt(
            Math.asin(THREE.MathUtils.clamp(globePoint.y, -1, 1)) / RAD,
            Math.atan2(globePoint.x, globePoint.z) / RAD,
          ),
        );
      } else {
        uniforms.hit.value.set(9, 9, 9);
        uniforms.velocity.value.set(0, 0, 0);
        pick(0);
      }
      anchors.forEach((v, i) => {
        const label = labels.current[i];
        if (!label) return;
        projected.copy(v).applyQuaternion(group.quaternion);
        label.hidden =
          projected.z < 0.12 || (!still && mode !== "instant" && clock < 1.1);
        label.style.left = w / 2 + projected.x * radius + "px";
        label.style.top = h / 2 - projected.y * radius + "px";
        label.style.opacity = String(Math.min(1, projected.z * 3));
        const dot = label.firstElementChild as HTMLElement | null;
        if (dot && (marker ?? preset.marker) === "beacon")
          dot.style.boxShadow =
            "0 0 0 " +
            (still ? 3 : 2 + 2 * Math.sin(clock * 3 + i)) +
            "px " +
            accent +
            "42";
      });
      renderer.render(scene, camera);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    const visibility = new IntersectionObserver(([entry]) => {
      active = !!entry?.isIntersecting;
      cancelAnimationFrame(frame);
      last = 0;
      if (active) frame = requestAnimationFrame(draw);
    });
    visibility.observe(root);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      pick(0);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", release);
      el.removeEventListener("pointercancel", release);
      el.removeEventListener("lostpointercapture", release);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("keydown", key);
      geometry.dispose();
      material.dispose();
      countries.dispose();
      shellGeometry.dispose();
      shellMaterial.dispose();
      lines.dispose();
      routeMaterial.dispose();
      renderer.dispose();
    };
  }, [
    land,
    accent,
    places,
    routes,
    route,
    mode,
    effect,
    count,
    pointSize,
    rotationSpeed,
    verticalTilt,
    springBack,
    scale,
    maxPixelRatio,
    countryTooltips,
    theme,
    marker,
    preset,
  ]);
  const pill: CSSProperties = {
    background: background + "ee",
    color: ink,
    border: "1px solid " + land + "33",
    borderRadius: 12,
    font: "500 12px/1.4 system-ui",
    padding: "5px 9px",
  };
  return (
    <div
      ref={host}
      className={className}
      style={{
        position: "relative",
        isolation: "isolate",
        overflow: "hidden",
        width: "100%",
        height: "100%",
        minHeight: 180,
        background,
        color: ink,
        ...style,
      }}
    >
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label="Interactive world globe. Drag or use the arrow keys to rotate. Hover over a country to see its name."
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          touchAction: "none",
          cursor: "grab",
        }}
      />
      {failed && (
        <div
          style={{
            position: "absolute",
            inset: "45% 0 auto",
            textAlign: "center",
          }}
        >
          Enable WebGL to explore the globe.
        </div>
      )}
      {places.map((p, i) => (
        <button
          key={p.id}
          ref={(node) => {
            labels.current[i] = node;
          }}
          hidden
          type="button"
          onPointerEnter={() => {
            markerHover.current = true;
          }}
          onPointerLeave={() => {
            markerHover.current = false;
          }}
          onFocus={() => {
            markerFocus.current = true;
          }}
          onBlur={() => {
            markerFocus.current = false;
          }}
          onClick={() => open(p)}
          aria-label={"Explore " + p.name}
          style={{
            ...pill,
            position: "absolute",
            transform: "translate(-8px,-50%)",
            whiteSpace: "nowrap",
            cursor: "pointer",
            fontSize: 10,
            letterSpacing: ".06em",
            textTransform: "uppercase",
          }}
        >
          <span
            aria-hidden
            style={{
              display: "inline-block",
              borderRadius: "50%",
              color: accent,
              background:
                (marker ?? preset.marker) === "beacon" ? accent : "transparent",
              minWidth: 6,
              minHeight: 6,
              marginRight: 6,
            }}
          >
            {(marker ?? preset.marker) === "pin" ? icons[pinIcon] : null}
          </span>
          {p.name}
        </button>
      ))}
      <div
        ref={tip}
        role="tooltip"
        hidden
        style={{
          ...pill,
          position: "absolute",
          pointerEvents: "none",
          fontFamily: "monospace",
          zIndex: 2,
        }}
      />
      {selected && places.includes(selected) && (
        <aside
          aria-label={selected.name}
          onKeyDown={(e) => {
            if (e.key === "Escape") dismiss();
          }}
          style={{
            ...pill,
            position: "absolute",
            left: "50%",
            top: "54%",
            transform: "translateX(-50%)",
            width: "min(240px,90%)",
            maxHeight: "42%",
            overflow: "auto",
            padding: 15,
            boxShadow: "0 8px 28px #0002",
          }}
        >
          <button
            autoFocus
            type="button"
            aria-label="Close place details"
            onClick={dismiss}
            style={{ float: "right", cursor: "pointer" }}
          >
            ×
          </button>
          <strong>{selected.name}</strong>
          {selected.image && (
            <img
              src={selected.image}
              alt=""
              style={{ width: "100%", borderRadius: 6, marginTop: 8 }}
            />
          )}
          {selected.description && (
            <p style={{ margin: "6px 0" }}>{selected.description}</p>
          )}
          {selected.href && (
            <a href={selected.href} style={{ textDecoration: "underline" }}>
              {selected.actionLabel ?? "Learn more"}
            </a>
          )}
        </aside>
      )}
    </div>
  );
}

/* Country grid derived from Natural Earth, via Fabric Kit.
MIT License

Copyright (c) 2026 Aditya Sur

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
const COUNTRIES: [string, string, number, number][] = [
  ["AF", "Afghanistan", 34.16, 66.5],
  ["AX", "Åland", 60.16, 19.87],
  ["AL", "Albania", 40.65, 20.11],
  ["DZ", "Algeria", 27.4, 2.81],
  ["AD", "Andorra", 42.55, 1.54],
  ["AO", "Angola", -12.18, 17.98],
  ["AG", "Antigua and Barbuda", 17.35, -61.79],
  ["AR", "Argentina", -33.5, -64.17],
  ["AM", "Armenia", 40.46, 44.8],
  ["AW", "Aruba", 12.52, -69.97],
  ["AU", "Australia", -24.13, 134.05],
  ["AT", "Austria", 47.52, 14.13],
  ["AZ", "Azerbaijan", 40.4, 47.21],
  ["BS", "Bahamas", 26.4, -77.15],
  ["BH", "Bahrain", 26.06, 50.55],
  ["BD", "Bangladesh", 24.21, 89.68],
  ["BB", "Barbados", 13.16, -59.57],
  ["BY", "Belarus", 53.82, 28.42],
  ["BE", "Belgium", 50.79, 4.8],
  ["BZ", "Belize", 17.2, -88.71],
  ["BJ", "Benin", 10.32, 2.35],
  ["BT", "Bhutan", 27.54, 90.04],
  ["BO", "Bolivia", -16.67, -64.59],
  ["BA", "Bosnia and Herzegovina", 44.09, 18.07],
  ["BW", "Botswana", -22.1, 24.18],
  ["BR", "Brazil", -12.1, -49.56],
  ["BN", "Brunei", 4.45, 114.55],
  ["BG", "Bulgaria", 42.51, 25.16],
  ["BF", "Burkina Faso", 12.67, -1.36],
  ["BI", "Burundi", -3.33, 29.92],
  ["KH", "Cambodia", 12.65, 104.5],
  ["CM", "Cameroon", 4.59, 12.47],
  ["CA", "Canada", 60.32, -101.91],
  ["CV", "Cape Verde", 15.07, -23.64],
  ["CF", "Central African Republic", 6.99, 20.91],
  ["TD", "Chad", 15.14, 18.65],
  ["CL", "Chile", -38.15, -72.32],
  ["CN", "China", 32.5, 106.34],
  ["CO", "Colombia", 3.37, -73.17],
  ["KM", "Comoros", -11.73, 43.32],
  ["CG", "Congo", 0.14, 15.9],
  ["CR", "Costa Rica", 10.07, -84.08],
  ["CI", "Côte d’Ivoire", 7.49, -5.57],
  ["HR", "Croatia", 45.81, 16.37],
  ["CU", "Cuba", 21.33, -77.98],
  ["CW", "Curaçao", 12.15, -68.92],
  ["CY", "Cyprus", 34.91, 33.08],
  ["CZ", "Czechia", 49.88, 15.38],
  ["DK", "Denmark", 55.97, 9.02],
  ["DJ", "Djibouti", 11.98, 42.5],
  ["DM", "Dominica", 15.46, -61.34],
  ["DO", "Dominican Republic", 19.1, -70.65],
  ["CD", "DR Congo", -1.86, 23.46],
  ["EC", "Ecuador", -1.26, -78.19],
  ["EG", "Egypt", 26.19, 29.45],
  ["SV", "El Salvador", 13.69, -88.89],
  ["GQ", "Equatorial Guinea", 2.33, 8.99],
  ["ER", "Eritrea", 15.79, 38.29],
  ["EE", "Estonia", 58.72, 25.87],
  ["SZ", "Eswatini", -26.53, 31.47],
  ["ET", "Ethiopia", 8.03, 39.09],
  ["FK", "Falkland Islands", -51.61, -58.74],
  ["FJ", "Fiji", -17.83, 177.98],
  ["FI", "Finland", 63.25, 27.28],
  ["FR", "France", 46.7, 2.55],
  ["GA", "Gabon", -0.44, 11.84],
  ["GM", "Gambia", 13.64, -15],
  ["GE", "Georgia", 41.87, 43.74],
  ["DE", "Germany", 50.96, 9.68],
  ["GH", "Ghana", 7.72, -1.04],
  ["GR", "Greece", 39.49, 21.73],
  ["GL", "Greenland", 74.32, -39.34],
  ["GD", "Grenada", 12.11, -61.68],
  ["GT", "Guatemala", 14.98, -90.5],
  ["GG", "Guernsey", 49.46, -2.56],
  ["GN", "Guinea", 10.62, -10.02],
  ["GW", "Guinea-Bissau", 12.16, -14.52],
  ["GY", "Guyana", 5.12, -58.94],
  ["HT", "Haiti", 19.26, -72.22],
  ["HN", "Honduras", 14.79, -86.89],
  ["HK", "Hong Kong", 22.45, 114.1],
  ["HU", "Hungary", 47.09, 19.45],
  ["IS", "Iceland", 64.78, -18.67],
  ["IN", "India", 22.69, 79.36],
  ["ID", "Indonesia", -0.95, 101.89],
  ["IR", "Iran", 32.17, 54.93],
  ["IQ", "Iraq", 33.09, 43.26],
  ["IE", "Ireland", 53.08, -7.8],
  ["IM", "Isle of Man", 54.22, -4.53],
  ["IL", "Israel", 30.91, 34.85],
  ["IT", "Italy", 44.73, 11.08],
  ["JM", "Jamaica", 18.14, -77.32],
  ["JP", "Japan", 36.14, 138.44],
  ["JE", "Jersey", 49.22, -2.09],
  ["JO", "Jordan", 30.81, 36.38],
  ["KZ", "Kazakhstan", 49.05, 68.69],
  ["KE", "Kenya", 0.55, 37.91],
  ["KI", "Kiribati", 1.82, -157.38],
  ["XK", "Kosovo", 42.59, 20.86],
  ["KW", "Kuwait", 29.41, 47.31],
  ["KG", "Kyrgyzstan", 41.67, 74.53],
  ["LA", "Laos", 19.43, 102.53],
  ["LV", "Latvia", 57.07, 25.46],
  ["LB", "Lebanon", 34.13, 35.99],
  ["LS", "Lesotho", -29.48, 28.25],
  ["LR", "Liberia", 6.45, -9.46],
  ["LY", "Libya", 26.64, 18.01],
  ["LI", "Liechtenstein", 47.11, 9.56],
  ["LT", "Lithuania", 55.1, 24.09],
  ["LU", "Luxembourg", 49.73, 6.08],
  ["MO", "Macau", 22.13, 113.56],
  ["MG", "Madagascar", -18.63, 46.7],
  ["MW", "Malawi", -13.39, 33.61],
  ["MY", "Malaysia", 2.53, 113.84],
  ["MV", "Maldives", 4.17, 73.51],
  ["ML", "Mali", 18.69, -2.04],
  ["MT", "Malta", 35.89, 14.43],
  ["MH", "Marshall Islands", 7.08, 171.19],
  ["MR", "Mauritania", 19.59, -9.74],
  ["MU", "Mauritius", -20.3, 57.57],
  ["MX", "Mexico", 23.92, -102.29],
  ["FM", "Micronesia", 6.89, 158.23],
  ["MD", "Moldova", 47.43, 28.49],
  ["MC", "Monaco", 43.74, 7.4],
  ["MN", "Mongolia", 46, 104.15],
  ["ME", "Montenegro", 42.8, 19.14],
  ["MA", "Morocco", 31.65, -7.19],
  ["MZ", "Mozambique", -13.94, 37.84],
  ["MM", "Myanmar", 21.57, 95.8],
  ["NA", "Namibia", -20.58, 17.11],
  ["NR", "Nauru", -0.52, 166.93],
  ["NP", "Nepal", 28.3, 83.64],
  ["NL", "Netherlands", 52.42, 5.61],
  ["NZ", "New Zealand", -39.76, 172.79],
  ["NI", "Nicaragua", 12.67, -85.07],
  ["NE", "Niger", 17.45, 9.5],
  ["NG", "Nigeria", 9.44, 7.5],
  ["KP", "North Korea", 39.89, 126.44],
  ["MK", "North Macedonia", 41.56, 21.56],
  ["NO", "Norway", 61.36, 9.68],
  ["OM", "Oman", 22.12, 57.34],
  ["PK", "Pakistan", 29.33, 68.55],
  ["PW", "Palau", 7.52, 134.58],
  ["PS", "Palestine", 32.05, 35.29],
  ["PA", "Panama", 8.72, -80.35],
  ["PG", "Papua New Guinea", -5.7, 143.91],
  ["PY", "Paraguay", -21.67, -60.15],
  ["PE", "Peru", -12.98, -72.9],
  ["PH", "Philippines", 11.2, 122.47],
  ["PL", "Poland", 51.99, 19.49],
  ["PT", "Portugal", 39.61, -8.27],
  ["QA", "Qatar", 25.24, 51.14],
  ["RO", "Romania", 45.73, 24.97],
  ["RU", "Russia", 58.25, 44.69],
  ["RW", "Rwanda", -1.9, 30.1],
  ["LC", "Saint Lucia", 13.89, -60.98],
  ["WS", "Samoa", -13.64, -172.44],
  ["SM", "San Marino", 43.93, 12.44],
  ["ST", "São Tomé and Principe", 0.97, 7.02],
  ["SA", "Saudi Arabia", 23.81, 44.7],
  ["SN", "Senegal", 15.14, -14.78],
  ["RS", "Serbia", 44.19, 20.79],
  ["SC", "Seychelles", -4.68, 55.48],
  ["SL", "Sierra Leone", 8.62, -11.76],
  ["SG", "Singapore", 1.37, 103.82],
  ["SX", "Sint Maarten", 18.04, -63.07],
  ["SK", "Slovakia", 48.73, 19.05],
  ["SI", "Slovenia", 46.06, 14.92],
  ["SB", "Solomon Islands", -8.03, 159.17],
  ["SO", "Somalia", 3.57, 45.19],
  ["ZA", "South Africa", -29.71, 23.67],
  ["KR", "South Korea", 36.38, 128.13],
  ["SS", "South Sudan", 7.23, 30.39],
  ["ES", "Spain", 40.09, -3.46],
  ["LK", "Sri Lanka", 7.58, 80.7],
  ["KN", "St Kitts and Nevis", 17.34, -62.76],
  ["VC", "St Vincent and the Grenadines", 13.09, -61.34],
  ["SD", "Sudan", 16.33, 29.26],
  ["SR", "Suriname", 4.14, -55.91],
  ["SE", "Sweden", 65.86, 19.02],
  ["CH", "Switzerland", 46.72, 7.46],
  ["SY", "Syria", 35.01, 38.28],
  ["TW", "Taiwan", 23.65, 120.87],
  ["TJ", "Tajikistan", 38.2, 72.59],
  ["TZ", "Tanzania", -6.05, 34.96],
  ["TH", "Thailand", 15.46, 101.07],
  ["TL", "Timor-Leste", -8.8, 125.85],
  ["TG", "Togo", 8.81, 1.06],
  ["TO", "Tonga", -21.21, -175.16],
  ["TT", "Trinidad and Tobago", 11, -60.92],
  ["TN", "Tunisia", 33.69, 9.01],
  ["TR", "Turkey", 39.35, 34.51],
  ["TM", "Turkmenistan", 39.86, 58.68],
  ["TV", "Tuvalu", -8.51, 179.21],
  ["UG", "Uganda", 1.97, 32.95],
  ["UA", "Ukraine", 49.72, 32.14],
  ["AE", "United Arab Emirates", 23.47, 54.55],
  ["GB", "United Kingdom", 54.4, -2.12],
  ["US", "United States", 39.54, -97.48],
  ["UY", "Uruguay", -32.96, -55.97],
  ["UZ", "Uzbekistan", 41.69, 64.01],
  ["VU", "Vanuatu", -15.37, 166.91],
  ["VA", "Vatican", 41.9, 12.45],
  ["VE", "Venezuela", 7.18, -64.6],
  ["VN", "Vietnam", 21.72, 105.39],
  ["EH", "Western Sahara", 23.97, -12.63],
  ["YE", "Yemen", 15.33, 45.87],
  ["ZM", "Zambia", -14.66, 26.4],
  ["ZW", "Zimbabwe", -18.91, 29.93],
];

const WORLD =
  "AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8Ax0gBAANIAwACSBkA/wD/AGQhAQACIQUAAiERAAIhBgAkSAUAA0gnAP8A/wBSIQUAAyEpAAxIAwACSAEABEgFAARIAgABSCYA/wD/AE4hNgAHSAUAAUhDAAJIBQAJSAYAj5oCAP8AnyEEAAYhBgACIQ0AASEZAAlITgACSBEAiJoFAEqaAgD/AFMhCAAFIQMAASENAAMhFAAGSGYAepoCAAGaAQABmgUABpoGAASaBQACmgMAOZoKAP8ATSEOAAEhAgACIQUAAiEaAAZIXwABSAUAR4wBAAGMAgADjAEAAowDACuaBAAGmgQAApoBAAGaAgABmgIAQ5oKAP8ATyESAAIhCAACIQ8AASEDAA1IWgACSAIAOYwHAAGMAQACjAQAAowCAAKMCwCDmgIAApoMAP8ANiEFABUhDwABIRIAFEhdADyMAQABjAcAAYwGAAiMAgCNmgkABZoDAP8ANCEHAAMhAwAHIQwAASEZAAlIYgA/jAEAAowTAJ6aCQD/ADQhBAADIQUAByEDAAEhAQABIQEAAiEYAAZIZgAESAEAQIwBAASMBwAEjAMAmpoHAAaaAQD/ABchAQACIQYADyEDAAohBQALIQQAASEPAA9IZgADSAEAQ4wFAAaMBwD/ALAhCAAUIQIAHCEBAAYhCgABIQIAF0hjAAFIAQBCjAYAj5oBABiaCAD/AA0hCQADIQIACCECABchCAAFIRkAEUheAAFIAQBLjAIAYpoGAECaDABUmgEAsCEHAAYhBAABIQEABiEEAAkhAgABIQIAASEGAAkhCAAQIQIAFkgJAAFIAQACSFQAA0gBAJ+aAgACmgoAN5oDAAWaGgABmgEA/yECAAIhCwAFIQcABiEJAAwhBgAKIQYALEhPAJyaDAA4migAAZoCACuaAQADmgYAAZoHAMQhFwACIQMAByEEAAQhBQACIRoAK0hLAAFIAQABSAIAlpoIADeaMgAvmgsAAZoEAAKaBQABmgEAwSEHAB8hAwADIREAASEGAC5ISAABSAIAl5oIADSaAQABmjIANZoCAMAhCQADIQIAekhJAJaaBwA4mi8ABJoCADeaAQC+IRAAFCECAAghCAAEIQkABiEFAAghAQAxSD0AAUgJAJWaBwA2mgEAAZoDAAGaKgACmgIAAZoCAAKaAQA3mgQAuSEQAAIhAwAMIQEAASEBAAEhAwAIIQUABSEIAAUhBgACIQgAASEIACpIOgACSAQAmpoFAByaAwASmgsAAZonAASaFQAKmgoAHJoCALchDQABIQcAAiEEAAMhAgACIQUABiECAAIhBwADIQMAAiECAAUhBgACIQoAMUgCAAFIOAABSAgAlZoGABuaBwAFmgEAB5oBAAKaQQABmh8AGJoCALkhDAADIRMAASEGAAghCQADIQIACCEHAAMhCAACIQQAASEFACdIPwACSAIAlZoGABqaCAAFmgEABZoEAASaXAABmgIAE5oKAAKaCACtIQgAAyEWAAEhBgAKIQUAAyEDAAghCAABIRUAAiEBACRIBAABSD4Ak5oIABqaCAACmgQAAZoLAAKaAQABmlwABpoBAA2aCwACmgYAPpoFACnHAgBBIQMACiEZABAhBwAJIQYAAiEbACJIAQABSDcAAkgGAJSaAQABmgUAFpoLAAKaBQAEmgkAAZpdAAWaCwABmhsAN5oCACjHAQABxw0ARSEcAA8hCAAHISQAASEDAB1IAwADSC8AAUgEAANIBQBZjAEAAowCAAGMAQABjAIAAYwCADKaBgAUmgoAA5oSAAGamABOxxsAKSEBABchBQABIRYACiEKAAohDwABIRIAAiEBABtIAgABSDQAAkgDAF2MAgABjAMAAYwLADeaAgAPmgsAA5oRAAGamgBKxysAEyEDAAEhBwADIQEAAyEDAAkhHQABIQIABSECAAQhBgAOIQMAByECAAUhEgABIQEAGEgGAAFIAQABSDYAVIwCAAGMDEAFjAIAAYwCAAGaAwA1mgYACZoLAAKarQAQmgMAApoMACjHLSEFAAUhBwABIRoACiEOAAEhCQAHIQUAAyEBAAEhBQADIQEAByEIAAUhAQACIQEAAyESAB9INABUjAhAAYwJQAaMAZoKAAGaAQAamgMAFZoJAAaaCQADmr0ABZoRAAGaAgAaxzIhNQACIQkABCEDAAchAQAGIQYABCEGAAEhBAAGIQcACiEBAAMhDAAjSDIAUYwEAAKMBrQCQAKMBUAHmhIAFpoBAAiaAgAImgMAApoNAASaCAADmgUAAZqnAAGaKgAXxzIhNAANIQIAAiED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AP8AESUDCBjIChoBAI2rFACvCxMAEgskAP8AEiUDCBfIChoCAI2rEwCwCxEAFQsGAAELGwD/ABIlBAgXyAoAkKsPALILEQAXCwQAAQscAP8AEiUECBcAAcgJAJGrBgC6CwkAIAsCAAILGwD/ABMlAwgZAAPIBACUqwEAwAsFACILAQADCwEAAQsZAP8AEiUECBoA/wCJCxgALYYCAOMlBAgaAP8AhQsCAAMLFgAvhgIA4SUFCBsA/wCKCxUAMYYBAOAlBAgdAP8AigsUADGGAQABhgEA3SUFCBwA/wCLCxQAMYYDAN0lBQgbAP8AjQsSADOGAwAChgIA2CUFCBoA/wCQCwYAAQsFADaGCADYJQUIFwD/ANWGBwDaJQMIEgD/ANqGBgDbJQQIEwD/ANqGBQDbJQMIEwD/ANyGAwDbJQQIEwD/AJ8LAQA8hgMA2yUECA4A/wCkCwgAL4YCAAGGBQDdJQEAASUBCA4A/wClCwcALoYGAN8lAQABJQIIEQD/AKMLBQAvhgUA4CUBAAElAggOAAIIAQD/AKMLBQAuhgUA4CUCAAElAggOAP8ApwsCAC6GBQAWhgEAziUCCA0A/wDWhggA5CUCCA0A/wDUhgcA5CUBAAElBAgMAP8A04YHAOYlBQgJAP8A1YYIAOclAwgJAP8A1oYHAOUlAgABJQMICQD/ANeGBQDmJQYICgD/AP8AwyUFCAwA/wD/AMElAQABJQIIDQD/AP8AwCUFCAwA/wD/AMElBQgLAP8A/wDCJQQICwD/ABL/AQAB/wEA/wCtJQQICwD/AP8AwyUBAAElAggKAP8A/wDFJQUIBwD/AP8AxiUBAAElAwgHAP8A/wDIJQQIBgASPgQA/wD/ALAlAQABJQkAASUBAP8A/wDIJQEAASUDAAElBAD/AP8AySUCAAElAQABJQQA/wD/AMglAgABJQIAAiUDCAIA/wD/AMolAQADJQIIAwA8/wEA/wD/AI4lAQABJQIIBwABCAEAN/8BAP8A/wCQJQEAASUCAP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AP8A/wD/AED/AQAB/wMA/wD/AMb/AQAC/wMA/wD/AMn/AQAC/wQAAv8BAP8A/wDF/wIAAf8EAP8A/wDL/wQA/wD/AM3/BQD/AP8AyP8BAAL/BgAB/wEA4f8KAFr/CQAK/wcAIf8HAAL/AgD/ADn/AQAC/wUA4f8BAAP/DABE/yQAA/8LAA//CAAF/xcALP8BAP//AgAB/wUA5P8UADL/PAAD/wcAA/8wAP8AKv8DAN3/KgAf/30AAf8EAP8AJv8EANf/NwAS/4gA/wAl/wUAAf8BAAX/AQC7/wIADf86ABH/kgAB/wIAAv8DAP8AC/8EAAb/CAAB/wEAvf8FAAn/PAAP/6MA/P8BAAb/BQAC/wwAnf8BACH/CAAB/wEAA/87AA7/qAD/AAX/AgAC/wsAf/8BAAX/AQAJ/wEAB/8BAAX/AQAE/wEADv8CAAj/SQAK/7EA+P8DAAX/BQAC/wsAcP8BAAT/AgAO/w4AAf8OAAT/AwAC/wIAB/9SAAb/swAB/woA8f8IAAL/DQBl/wMAA/8DAA3/iAAG/8IA6P8GAAH/CAAC/wwAY/+eAAf/yACx/wcAAf8CADD/AQAB/wQAA/8NAGL/ngAC/wEAAv/IAK7/AQAW/wEABP8BACr/DgBc/wEAAv+gAAL/zACu/wwAA/8CAAH/BQAC/wYAA/8BAAr/AwAG/wMAAf8BAAf/EAAC/wIAWP+mAAH/xwCF/wEABf8FACT/BAAB/yQAAv8JAAL/HgBQ/wEACf///20Ajv8EAAz/AwAD/wIAE/9PAFL/AQAL////aQB2/wMADf8IAAX/DwAF/wIAFf9KAAH/AQBY////agAC/wEAcP8/AAX/CQAG/0UAW////2kAbP+fAFL///92AGH/BQAB/5sAUf///34AXf8CAAH/AgAG/4kACv8BAFL///+EAE7/CAAF/wEABP8CAAX/igBX////igAG/wEARf8RAAH/mQBN////jgAF/wEATf+OAAH/CQA6/wsAEP///5IAAf8BAAH/AgA7/wIADf+RAAX/BQAS/wQAIv8KABP///+MAAH/AwBA/wgAEf+NABT/BAAD/wIAIf8PAA3/BQAI////fgBM/wUAFf+RABL/AgAe/xAAFv8BAAH/AQAK////dABj/5UAE/8BAAn/BAAM/xIAHf///3sAaP+TAAf/AwAP/wYAC/8KABz///+JAFX/tAAz////lQBb/7EALv///5sAWP+vAAn/AgAN/xAABf///54AVf+4AAv////AAC3/CwAR/78ABf///8YAMf//////rQAt//////+xAAH/GAAS/////////////////////////////////////////////////////////////////////////////////+Q=";
