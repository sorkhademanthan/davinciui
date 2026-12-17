"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

export const orbPresets = [
  "thermal",
  "aurora",
  "ember",
  "glacier",
  "orchid",
  "solar",
] as const;
export type OrbPreset = (typeof orbPresets)[number];

export const orbShapes = [
  "star",
  "circle",
  "clover",
  "triangle",
  "blossom",
  "droplet",
  "squircle",
  "sunburst",
] as const;
export type OrbShape = "classic" | "extended" | (typeof orbShapes)[number];

export type OrbTheme = "light" | "dark" | "system";

export interface MorphingOrbLoaderProps {
  preset?: OrbPreset;
  shape?: OrbShape;
  scale?: number;
  speed?: number;
  /** Follow the surrounding page theme, or force a colour scheme. */
  theme?: OrbTheme;
  /** Any CSS background, including transparent. Defaults to the resolved theme background. */
  background?: string;
  label?: string;
  className?: string;
  style?: CSSProperties;
}

const defaultBackgrounds = { light: "#ffffff", dark: "#050505" } as const;

function resolveOrbTheme(
  theme: OrbTheme,
  stage: HTMLElement | null,
): "light" | "dark" {
  if (theme !== "system") return theme;
  for (let node: HTMLElement | null = stage; node; node = node.parentElement) {
    const scope = node.dataset.previewTheme ?? node.dataset.theme;
    if (scope === "light" || scope === "dark") return scope;
    if (node.classList.contains("light")) return "light";
    if (node.classList.contains("dark")) return "dark";
  }
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

const vertex = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = position;
  gl_Position = vec4(position, 0., 1.);
}`;

const fragment = `
precision highp float;
varying vec2 uv;
uniform float time;
uniform float palette;
uniform float pixel;
uniform float light;
uniform vec3 morph;

vec3 spectrum(float heat) {
  vec3 cold = vec3(.22,.21,.95), hot = vec3(1.,.26,.085);
  vec3 ice = vec3(.97,1.,1.), flare = vec3(1.,.93,.48);
  if (palette > .5 && palette < 1.5) {
    cold = vec3(.29,.10,.77); hot = vec3(.05,.87,.58);
    ice = vec3(.90,.85,1.); flare = vec3(.88,1.,.71);
  } else if (palette > 1.5 && palette < 2.5) {
    cold = vec3(.69,.08,.28); hot = vec3(1.,.42,.04);
    ice = vec3(1.,.84,.83); flare = vec3(1.,.97,.73);
  }
  if (palette > 2.5 && palette < 3.5) {
    cold = vec3(.035,.23,.69); hot = vec3(.06,.81,.94);
    ice = vec3(.78,.93,1.); flare = vec3(.90,1.,1.);
  } else if (palette > 3.5 && palette < 4.5) {
    cold = vec3(.38,.09,.83); hot = vec3(.96,.18,.60);
    ice = vec3(.89,.80,1.); flare = vec3(1.,.84,.93);
  } else if (palette > 4.5) {
    cold = vec3(.87,.16,.025); hot = vec3(.96,.74,.05);
    ice = vec3(1.,.81,.53); flare = vec3(1.,1.,.81);
  }
  vec3 base = mix(vec3(.018,.009,.035),vec3(.82,.84,.97),light);
  float peak = mix(1.,.45,light);
  if (heat < 0.) return mix(mix(base,cold,smoothstep(.015,.53,-heat)),ice,smoothstep(.52,1.05,-heat)*peak);
  return mix(mix(base,hot,smoothstep(.03,.64,heat)),flare,smoothstep(.63,1.08,heat)*peak);
}

float radius(float shape, float a) {
  float petal = .5 + .5*cos(4.*a);
  if (shape < .5) {
    vec2 spokes = vec2(cos(a), sin(a));
    vec2 rounded = pow(spokes*spokes + vec2(.0012),vec2(.38));
    float diamond = .60*pow(rounded.x + rounded.y,-1./.76);
    return mix(diamond, .295+.253*pow(petal,2.15), .48);
  }
  if (shape < 1.5) return .48;
  if (shape < 2.5) return .405 + .135*petal - .032*cos(8.*a);
  if (shape < 3.5) {
    float sector = mod(a + 1.570796,2.094395)-1.047198;
    return min(.57,.348/cos(sector));
  }
  if (shape < 4.5) return .44 + .084*cos(5.*(a-1.570796));
  if (shape < 5.5) {
    float tip = .5+.5*sin(a);
    return .44 - .07*sin(a) + .23*pow(tip,14.);
  }
  if (shape < 6.5) {
    vec2 sides = pow(abs(vec2(cos(a),sin(a))),vec2(4.));
    return .45*pow(sides.x+sides.y,-.25);
  }
  return .40 + .14*pow(.5+.5*cos(10.*a),1.6);
}

void main() {
  float tilt = .17*sin(time*.57) + .26*sin(time*.31);
  float a = atan(uv.y, uv.x + .000001) - tilt;
  float r = mix(radius(morph.x,a),radius(morph.y,a),morph.z);
  r += .043*sin(3.141593*morph.z)*cos(4.*a + 3.141593);
  float d = length(uv)-r;
  vec2 axis = vec2(cos(time*.53+1.32),sin(time*.53+1.32));
  float wave = dot(uv,axis)*1.4 + .63*sin(time*.91-1.12)
             + .23*sin(uv.x*2.8-uv.y*2.1+time*.39);
  float rim = exp(-abs(d)*69.);
  float heat = wave + rim*(.75+.21*sin(a-time*.74));
  heat *= 1.-.64*exp(-abs(d+.022)*48.);
  vec3 body = spectrum(heat);
  float side = .5+.5*sin(a+time*.73+.42*sin(time*.47));
  vec3 glow = mix(spectrum(-.56),spectrum(.67),smoothstep(.19,.86,side));
  float outside = max(0.,d);
  float bloomDistance = mix(outside,max(0.,length(uv)-.44),smoothstep(.0,.33,outside));
  float halo = .68*exp(-outside*15.)+.31*exp(-bloomDistance*6.);
  halo *= 1.-smoothstep(.68,1.,length(uv));
  float coverage = 1.-smoothstep(-pixel,pixel,d);
  vec3 edge = mix(glow,spectrum(.66+.35*side),exp(-outside*105.));
  float alpha = mix(halo,1.,coverage);
  vec3 color = mix(edge*halo,body,coverage);
  gl_FragColor = vec4(color,alpha);
}`;

const fallbackColors = {
  thermal: ["#3530db", "#ed5427"],
  aurora: ["#5129a8", "#17cf95"],
  ember: ["#af2348", "#ff811c"],
  glacier: ["#093bb0", "#0fcfee"],
  orchid: ["#6117d4", "#f52e99"],
  solar: ["#de2906", "#f5bd0d"],
};

export function MorphingOrbLoader({
  preset = "thermal",
  shape = "classic",
  scale = 0.8,
  speed = 1,
  theme = "system",
  background,
  label = "Loading",
  className,
  style,
}: MorphingOrbLoaderProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const settings = useRef({ preset, shape, speed, light: 0 });
  const refresh = useRef<() => void>(() => {});
  const [generation, setGeneration] = useState(0);
  const [ready, setReady] = useState(false);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(
    theme === "light" ? "light" : "dark",
  );

  useEffect(() => {
    if (theme !== "system") {
      setResolvedTheme(theme);
      return;
    }
    const stage = stageRef.current;
    if (!stage) return;
    const resolve = () => setResolvedTheme(resolveOrbTheme(theme, stage));
    const observer = new MutationObserver(resolve);
    for (let node: HTMLElement | null = stage; node; node = node.parentElement) {
      observer.observe(node, {
        attributes: true,
        attributeFilter: ["class", "data-theme", "data-preview-theme"],
      });
    }
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    resolve();
    mediaQuery.addEventListener("change", resolve);
    return () => {
      observer.disconnect();
      mediaQuery.removeEventListener("change", resolve);
    };
  }, [theme]);

  useEffect(() => {
    settings.current = { preset, shape, speed, light: resolvedTheme === "light" ? 1 : 0 };
    refresh.current();
  }, [preset, shape, speed, resolvedTheme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", { antialias: false, depth: false });
    if (!canvas || !gl) return;
    const program = gl.createProgram();
    if (!program) return;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) continue;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const time = gl.getUniformLocation(program, "time");
    const palette = gl.getUniformLocation(program, "palette");
    const morph = gl.getUniformLocation(program, "morph");
    const pixel = gl.getUniformLocation(program, "pixel");
    const light = gl.getUniformLocation(program, "light");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      elapsed = 0,
      last = 0,
      visible = true,
      lost = false;
    function draw(now: number) {
      frame = 0;
      if (!gl || !canvas || lost || !visible || document.hidden) return;
      const rate = Math.max(0, settings.current.speed);
      if (last && !motion.matches)
        elapsed += Math.min((now - last) / 1000, 0.1) * rate;
      last = now;
      const selected = settings.current.shape;
      if (selected === "classic" || selected === "extended") {
        const count = selected === "classic" ? 3 : orbShapes.length;
        const phase = elapsed * 0.32 + 0.065 * Math.sin(elapsed * 0.67);
        const step = Math.floor(phase);
        const t = Math.max(0, Math.min(1, (phase - step - 0.07) / 0.87));
        gl.uniform3f(
          morph,
          step % count,
          (step + 1) % count,
          t * t * (3 - 2 * t),
        );
      } else {
        const index = orbShapes.indexOf(selected);
        gl.uniform3f(morph, index, index, 0);
      }
      gl.uniform1f(time, elapsed);
      gl.uniform1f(palette, orbPresets.indexOf(settings.current.preset));
      gl.uniform1f(pixel, 1 / Math.max(1, canvas.width));
      gl.uniform1f(light, settings.current.light);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!motion.matches && rate > 0) frame = requestAnimationFrame(draw);
    }
    function restart() {
      cancelAnimationFrame(frame);
      last = 0;
      draw(performance.now());
    }
    function resize() {
      if (!canvas || !gl) return;
      const size = Math.max(
        1,
        Math.min(
          1536,
          Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)),
        ),
      );
      canvas.height = canvas.width = size;
      gl.viewport(0, 0, size, size);
      restart();
    }
    function onLoss(event: Event) {
      event.preventDefault();
      lost = true;
      cancelAnimationFrame(frame);
      setReady(false);
    }
    const onRestore = () => setGeneration((value) => value + 1);
    const observer = new ResizeObserver(resize);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      restart();
    });
    observer.observe(canvas);
    visibility.observe(canvas);
    motion.addEventListener("change", restart);
    document.addEventListener("visibilitychange", restart);
    canvas.addEventListener("webglcontextlost", onLoss);
    canvas.addEventListener("webglcontextrestored", onRestore);
    refresh.current = restart;
    resize();
    setReady(true);
    return () => {
      refresh.current = () => {};
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      motion.removeEventListener("change", restart);
      document.removeEventListener("visibilitychange", restart);
      canvas.removeEventListener("webglcontextlost", onLoss);
      canvas.removeEventListener("webglcontextrestored", onRestore);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, [generation]);

  const [cold, hot] = fallbackColors[preset];
  const isDark = resolvedTheme === "dark";
  const resolvedBackground = background ?? defaultBackgrounds[resolvedTheme];
  return (
    <div
      ref={stageRef}
      className={className}
      role={label ? "status" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        display: "grid",
        placeItems: "center",
        overflow: "hidden",
        containerType: "size",
        background: resolvedBackground,
        ...style,
      }}
    >
      <div
        style={{
          position: "relative",
          width: `${100 * Math.max(0.01, scale)}cqmin`,
          aspectRatio: "1",
        }}
      >
        {!ready && (
          <span
            aria-hidden
            style={{
              position: "absolute",
              inset: "26%",
              borderRadius: "37%",
              background: `linear-gradient(145deg,${isDark ? "#101020" : "#e8eaf8"},${cold} 50%,#fff)`,
              boxShadow: `0 0 3px 2px ${hot}, 0 0 24px ${cold}`,
            }}
          />
        )}
        <canvas
          ref={canvasRef}
          aria-hidden
          style={{ display: "block", width: "100%", height: "100%" }}
        />
      </div>
    </div>
  );
}
