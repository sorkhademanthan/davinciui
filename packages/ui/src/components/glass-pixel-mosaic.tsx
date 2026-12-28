"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

export type GlassMode = "liquid" | "kinetic" | "pulse" | "static";
export interface GlassPixelMosaicProps {
  src?: string;
  mediaType?: "image" | "video";
  poster?: string;
  fit?: "cover" | "contain";
  livePreview?: boolean;
  mode?: GlassMode;
  tileSize?: number;
  grout?: number;
  bevel?: number;
  refraction?: number;
  bloom?: number;
  trailLength?: number;
  trailAngle?: number;
  grain?: number;
  tint?: string;
  background?: string;
  cursorRadius?: number;
  force?: number;
  prism?: number;
  waveSpeed?: number;
  alt?: string;
  className?: string;
  style?: CSSProperties;
}

// A self-contained backlit glass study also works in installed copies without site assets.
const defaultMedia =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="700" viewBox="0 0 900 700"><defs><linearGradient id="l" x2=".7" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#cffff4"/><stop offset=".25" stop-color="#40e7df"/><stop offset=".52" stop-color="#07586d"/><stop offset=".72" stop-color="#f58c7b"/><stop offset="1" stop-color="#ffdca2"/></linearGradient><radialGradient id="g"><stop stop-color="#124b54"/><stop offset="1" stop-color="#080d19"/></radialGradient></defs><rect width="900" height="700" fill="url(#g)"/><g transform="rotate(-32 450 350)" fill="none" stroke="url(#l)"><ellipse cx="450" cy="350" rx="265" ry="140" stroke-width="42"/><ellipse cx="450" cy="350" rx="145" ry="230" stroke-width="31"/><ellipse cx="450" cy="350" rx="221" ry="110" stroke-width="5"/></g></svg>`,
  );

const vertex = `attribute vec2 point;
varying vec2 uv;
void main(){ uv=point*.5+.5; gl_Position=vec4(point,0.,1.); }`;

// Advect last frame's illumination across a low-resolution history texture.
// The distance to the swept segment fills gaps between pointer events.
const wakeShader = `precision highp float;
varying vec2 uv;
uniform sampler2D history;
uniform vec2 size, head, tail, shift;
uniform float radius, energy, retention;
void main(){
  vec2 p=(uv-tail)*size, v=(head-tail)*size;
  float along=clamp(dot(p,v)/max(dot(v,v),.001),0.,1.);
  vec2 d=(p-along*v)/radius;
  float stamp=exp(-3.*dot(d,d))*energy;
  float old=texture2D(history,clamp(uv-shift/size,0.,1.)).r;
  gl_FragColor=vec4(max(stamp,max(0.,old*retention-.002)),0.,0.,1.);
}`;

const glassShader = `precision highp float;
varying vec2 uv;
uniform sampler2D media, wake;
uniform vec2 size, mapScale, velocity, cursor;
uniform vec3 backdrop, glowColor;
uniform float tile, seam, bevel, lens, bloom, grain, tinted, force, prism, clock, mode, radius;
vec3 readMedia(vec2 p){
  vec2 q=(p-.5)*mapScale+.5;
  if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))return backdrop;
  vec4 c=texture2D(media,q);
  return mix(backdrop,c.rgb,c.a);
}
void main(){
  vec2 pixels=(uv-.5)*size;
  vec2 cell=(floor(pixels/tile)+.5)*tile;
  vec2 f=(pixels-cell)/tile*2.;
  vec2 center=cell/size+.5;
  float w=texture2D(wake,center).r;
  float dist=length((center-cursor)*size)/radius;
  float pulse=sin(length(cell/size)*19.-clock*2.8);
  float ripple=mode<.5?w*sin(dist*8.-clock*7.):0.;
  float ambient=mode>1.5 && mode<2.5 ? pulse*.25 : 0.;
  float tilt=mode>.5 && mode<1.5 ? w*min(force,2.)*2.25 : 0.;
  // Inverse-project a hinged tile face; its apparent width contracts at grazing angles.
  f.x/=max(.11,abs(cos(tilt))+.18*sin(tilt)*f.x);
  vec2 corner=abs(f)-vec2(.85);
  float edge=.15-(length(max(corner,0.))+min(max(corner.x,corner.y),0.));
  float mask=smoothstep(seam/tile,seam/tile+1.5/tile,edge);
  vec2 n=sign(f)*pow(min(abs(f),vec2(1.)),vec2(3.4))*bevel;
  n.x+=sin(tilt)*.65;
  vec2 bend=(n*lens + vec2(ripple,-.6*ripple)*force + ambient)*tile/size;
  vec2 sampleAt=center+(uv-center)*.24+bend;
  vec2 chroma=(n+velocity*w)*prism/size;
  vec3 rgb=vec3(readMedia(sampleAt+chroma).r,readMedia(sampleAt).g,readMedia(sampleAt-chroma).b);
  float lum=dot(rgb,vec3(.2126,.7152,.0722));
  vec3 emission=mix(rgb,mix(backdrop,glowColor,smoothstep(.02,.72,lum))+vec3(.33)*pow(lum,3.),tinted);
  vec3 normal=normalize(vec3(n,.8));
  vec3 light=normalize(vec3(-.47,.63,1.)+vec3(velocity*w*.45,0.));
  float spec=pow(max(dot(normal,light),0.),20.)*(.09+lum*.65+w*.4)*bevel;
  vec3 surface=emission*(.91+.17*dot(normal,light)+w*.43+ambient*.25)+spec;
  // Sample neighbouring lamps for light bleeding across the glass and its seams.
  vec2 stepUV=tile*1.7/size;
  vec3 surround=(readMedia(center+vec2(stepUV.x,0.))+readMedia(center-vec2(stepUV.x,0.))+readMedia(center+vec2(0.,stepUV.y))+readMedia(center-vec2(0.,stepUV.y)))*.25;
  surround=mix(surround,glowColor*dot(surround,vec3(.299,.587,.114)),tinted);
  vec3 halo=bloom*(.15*surround*surround+w*.23*mix(emission,vec3(1.),.2));
  float noise=fract(sin(dot(floor(pixels),vec2(12.9898,78.233)))*43758.5453)-.5;
  gl_FragColor=vec4(mix(backdrop,surface,mask)+halo+grain*noise*.14,1.);
}`;

function program(gl: WebGLRenderingContext, fragment: string) {
  const result = gl.createProgram();
  if (!result) throw Error("WebGL program unavailable");
  try {
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(kind);
      if (!shader) throw Error("WebGL shader unavailable");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(result, shader);
      gl.deleteShader(shader);
    }
    gl.bindAttribLocation(result, 0, "point");
    gl.linkProgram(result);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(result) || "Shader linking failed");
    return result;
  } catch (error) {
    gl.deleteProgram(result);
    throw error;
  }
}

function rgb(hex: string): [number, number, number] {
  const channels = /^rgba?\(\s*([\d.]+)[, ]+\s*([\d.]+)[, ]+\s*([\d.]+)/i.exec(
    hex,
  );
  if (channels)
    return [
      Number(channels[1]) / 255,
      Number(channels[2]) / 255,
      Number(channels[3]) / 255,
    ];
  const short = hex.match(/^#([a-f0-9])([a-f0-9])([a-f0-9])$/i);
  const full = short
    ? short
        .slice(1)
        .map((c) => c + c)
        .join("")
    : hex.replace("#", "");
  const n = parseInt(full, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function GlassPixelMosaic({
  src = defaultMedia,
  mediaType = "image",
  poster,
  fit = "cover",
  livePreview = true,
  mode = "liquid",
  tileSize = 17,
  grout = 0.85,
  bevel = 0.82,
  refraction = 0.22,
  bloom = 0.7,
  trailLength = 0.65,
  trailAngle = 15,
  grain = 0.18,
  tint,
  background = "#080c13",
  cursorRadius = 96,
  force = 1,
  prism = 2.5,
  waveSpeed = 1,
  alt = "Glass mosaic",
  style,
  className,
}: GlassPixelMosaicProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mediaRef = useRef<HTMLImageElement | HTMLVideoElement | null>(null);
  const refresh = useRef<() => void>(() => {});
  const options = {
    mode,
    fit,
    tileSize,
    grout,
    bevel,
    refraction,
    bloom,
    trailLength,
    trailAngle,
    grain,
    tint,
    background,
    cursorRadius,
    force,
    prism,
    waveSpeed,
  };
  const settings = useRef(options);
  useEffect(() => {
    settings.current = options;
    refresh.current();
  });
  const [generation, restore] = useState(0);

  useEffect(() => {
    const node = canvas.current,
      source = mediaRef.current;
    if (!node || !source) return;
    const video = source instanceof HTMLVideoElement ? source : null;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false,
      frame = 0,
      last = 0,
      time = 0,
      tailTime = 0,
      dirty = true,
      dead = false;
    let width = 1,
      height = 1,
      rw = 1,
      rh = 1,
      previousVideoTime = -1;
    let targetX = 0.5,
      targetY = 0.5,
      x = 0.5,
      y = 0.5,
      vx = 0,
      vy = 0,
      entered = false;
    const gl = livePreview
      ? node.getContext("webgl", {
          alpha: false,
          antialias: false,
          depth: false,
          preserveDrawingBuffer: false,
        })
      : null;
    const releases: (() => void)[] = [];
    let surface: WebGLProgram, field: WebGLProgram, picture: WebGLTexture;
    const targets: { texture: WebGLTexture; buffer: WebGLFramebuffer }[] = [];
    let front = 0;
    const locs = new Map<
      WebGLProgram,
      Map<string, WebGLUniformLocation | null>
    >();
    function loc(p: WebGLProgram, name: string) {
      let cache = locs.get(p);
      if (!cache) {
        cache = new Map();
        locs.set(p, cache);
      }
      if (!cache.has(name)) cache.set(name, gl!.getUniformLocation(p, name));
      return cache.get(name) ?? null;
    }
    function texture() {
      const t = gl!.createTexture();
      if (!t) throw Error("Texture allocation failed");
      releases.push(() => gl!.deleteTexture(t));
      gl!.bindTexture(gl!.TEXTURE_2D, t);
      for (const k of [gl!.TEXTURE_MIN_FILTER, gl!.TEXTURE_MAG_FILTER])
        gl!.texParameteri(gl!.TEXTURE_2D, k, gl!.LINEAR);
      for (const k of [gl!.TEXTURE_WRAP_S, gl!.TEXTURE_WRAP_T])
        gl!.texParameteri(gl!.TEXTURE_2D, k, gl!.CLAMP_TO_EDGE);
      return t;
    }
    function fallback() {
      dead = true;
      node!.style.opacity = "0";
      while (releases.length) releases.pop()!();
    }
    if (gl)
      try {
        field = program(gl, wakeShader);
        releases.push(() => gl.deleteProgram(field));
        surface = program(gl, glassShader);
        releases.push(() => gl.deleteProgram(surface));
        const quad = gl.createBuffer();
        releases.push(() => gl.deleteBuffer(quad));
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 3, -1, -1, 3]),
          gl.STATIC_DRAW,
        );
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        picture = texture();
        for (let i = 0; i < 2; i++) {
          const buffer = gl.createFramebuffer();
          if (!buffer) throw Error("Framebuffer allocation failed");
          releases.push(() => gl.deleteFramebuffer(buffer));
          targets.push({ buffer, texture: texture() });
        }
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      } catch {
        fallback();
      }
    function schedule() {
      if (visible && !document.hidden && gl && !dead && !frame)
        frame = requestAnimationFrame(draw);
    }
    function resize() {
      width = Math.max(1, node!.clientWidth);
      height = Math.max(1, node!.clientHeight);
      const dpr = Math.min(
        devicePixelRatio,
        1.75,
        2048 / Math.max(width, height),
      );
      node!.width = Math.max(1, Math.round(width * dpr));
      node!.height = Math.max(1, Math.round(height * dpr));
      rw = Math.max(1, Math.round(width / 4));
      rh = Math.max(1, Math.round(height / 4));
      if (gl && !dead)
        for (const t of targets) {
          gl.bindTexture(gl.TEXTURE_2D, t.texture);
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            rw,
            rh,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            null,
          );
          gl.bindFramebuffer(gl.FRAMEBUFFER, t.buffer);
          gl.framebufferTexture2D(
            gl.FRAMEBUFFER,
            gl.COLOR_ATTACHMENT0,
            gl.TEXTURE_2D,
            t.texture,
            0,
          );
          if (
            gl.checkFramebufferStatus(gl.FRAMEBUFFER) !==
            gl.FRAMEBUFFER_COMPLETE
          ) {
            fallback();
            break;
          }
        }
      gl?.bindFramebuffer(gl.FRAMEBUFFER, null);
      schedule();
    }
    function draw(now: number) {
      frame = 0;
      if (!gl || dead || !visible || document.hidden) return;
      const s = settings.current,
        m = reduced.matches ? "static" : s.mode;
      const mw = video
        ? video.videoWidth
        : (source as HTMLImageElement).naturalWidth;
      const mh = video
        ? video.videoHeight
        : (source as HTMLImageElement).naturalHeight;
      if (!mw || !mh || (video && video.readyState < 2)) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      time += dt * s.waveSpeed;
      const px = x,
        py = y;
      const ease = -Math.expm1(-dt * 23);
      x += (targetX - x) * ease;
      y += (targetY - y) * ease;
      vx += (((x - px) * width) / dt - vx) * ease;
      vy += (((y - py) * height) / dt - vy) * ease;
      const speed = Math.hypot(vx, vy);
      const interactive = m === "liquid" || m === "kinetic";
      const energy =
        interactive && entered ? Math.min(1, speed / 650) * s.force : 0;
      const angle = (s.trailAngle * Math.PI) / 180;
      const dx = vx * Math.cos(angle) - vy * Math.sin(angle),
        dy = vx * Math.sin(angle) + vy * Math.cos(angle);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, picture);
      if (dirty || (video && video.currentTime !== previousVideoTime)) {
        try {
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            source!,
          );
        } catch {
          fallback();
          return;
        }
        dirty = false;
        previousVideoTime = video?.currentTime ?? -1;
      }
      const read = targets[front]!,
        write = targets[1 - front]!;
      gl.useProgram(field);
      gl.bindFramebuffer(gl.FRAMEBUFFER, write.buffer);
      gl.viewport(0, 0, rw, rh);
      gl.bindTexture(gl.TEXTURE_2D, read.texture);
      gl.uniform1i(loc(field, "history"), 0);
      gl.uniform2f(loc(field, "size"), width, height);
      gl.uniform2f(loc(field, "head"), x, y);
      gl.uniform2f(loc(field, "tail"), px, py);
      gl.uniform2f(loc(field, "shift"), -dx * dt * 0.12, -dy * dt * 0.12);
      gl.uniform1f(loc(field, "radius"), Math.max(1, s.cursorRadius));
      gl.uniform1f(loc(field, "energy"), energy);
      gl.uniform1f(
        loc(field, "retention"),
        interactive ? Math.exp(-dt / Math.max(0.001, s.trailLength)) : 0,
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      front = 1 - front;
      gl.useProgram(surface);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, node!.width, node!.height);
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.uniform1i(loc(surface, "media"), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, write.texture);
      gl.uniform1i(loc(surface, "wake"), 1);
      const ratio = width / height / (mw / mh),
        fitOp = s.fit === "cover" ? Math.min : Math.max;
      gl.uniform2f(
        loc(surface, "mapScale"),
        fitOp(1, ratio),
        fitOp(1, 1 / ratio),
      );
      gl.uniform2f(loc(surface, "size"), width, height);
      gl.uniform2f(loc(surface, "cursor"), x, y);
      gl.uniform2f(
        loc(surface, "velocity"),
        vx / Math.max(speed, 420),
        vy / Math.max(speed, 420),
      );
      gl.uniform3f(loc(surface, "backdrop"), ...rgb(s.background));
      gl.uniform3f(loc(surface, "glowColor"), ...rgb(s.tint ?? "#ffffff"));
      const uniforms = {
        tile: Math.max(3, s.tileSize),
        seam: Math.max(0, s.grout),
        bevel: s.bevel,
        lens: s.refraction,
        bloom: s.bloom,
        grain: s.grain,
        tinted: s.tint ? 1 : 0,
        force: s.force,
        prism: s.prism,
        clock: time,
        mode: ["liquid", "kinetic", "pulse", "static"].indexOf(m),
        radius: Math.max(1, s.cursorRadius),
      };
      for (const [name, value] of Object.entries(uniforms))
        gl.uniform1f(loc(surface, name), value);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      node!.style.opacity = "1";
      if (energy > 0.003) tailTime = Math.max(0.18, s.trailLength * 5);
      else tailTime = Math.max(0, tailTime - dt);
      if (
        (interactive && tailTime > 0) ||
        m === "pulse" ||
        (video && !video.paused)
      )
        schedule();
      else last = 0;
    }
    function point(e: PointerEvent) {
      if (
        reduced.matches ||
        !["liquid", "kinetic"].includes(settings.current.mode)
      )
        return;
      const rect = node!.getBoundingClientRect();
      targetX = (e.clientX - rect.left) / width;
      targetY = 1 - (e.clientY - rect.top) / height;
      if (!entered) {
        x = targetX;
        y = targetY;
        entered = true;
      }
      tailTime = Math.max(0.2, tailTime);
      schedule();
    }
    function leave() {
      entered = false;
      schedule();
    }
    function sync() {
      if (visible && !document.hidden) {
        if (video && !reduced.matches) void video.play().catch(() => {});
        else video?.pause();
        schedule();
      } else {
        video?.pause();
        cancelAnimationFrame(frame);
        frame = 0;
        last = 0;
      }
    }
    function loaded() {
      dirty = true;
      schedule();
    }
    function lost(e: Event) {
      e.preventDefault();
      fallback();
    }
    const restored = () => restore((n) => n + 1);
    refresh.current = schedule;
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(node);
    resize();
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      sync();
    });
    observer.observe(node);
    source.addEventListener("load", loaded);
    source.addEventListener("loadeddata", loaded);
    source.addEventListener("playing", loaded);
    node.addEventListener("pointermove", point);
    node.addEventListener("pointerdown", point);
    node.addEventListener("pointerleave", leave);
    node.addEventListener("webglcontextlost", lost);
    node.addEventListener("webglcontextrestored", restored);
    reduced.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      refresh.current = () => {};
      cancelAnimationFrame(frame);
      sizeObserver.disconnect();
      observer.disconnect();
      video?.pause();
      source.removeEventListener("load", loaded);
      source.removeEventListener("loadeddata", loaded);
      source.removeEventListener("playing", loaded);
      node.removeEventListener("pointermove", point);
      node.removeEventListener("pointerdown", point);
      node.removeEventListener("pointerleave", leave);
      node.removeEventListener("webglcontextlost", lost);
      node.removeEventListener("webglcontextrestored", restored);
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      fallback();
    };
  }, [src, mediaType, livePreview, generation]);

  const layer: CSSProperties = {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: fit,
  };
  function retry(media: HTMLImageElement | HTMLVideoElement) {
    if (media.crossOrigin === "anonymous") {
      media.removeAttribute("crossorigin");
      media.src = src;
    }
  }
  return (
    <div
      className={className}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        background,
        ...style,
      }}
      role="img"
      aria-label={alt}
    >
      {mediaType === "video" ? (
        <video
          key={src}
          ref={(el) => {
            mediaRef.current = el;
          }}
          style={layer}
          src={src}
          poster={poster}
          playsInline
          muted
          loop
          preload="auto"
          crossOrigin="anonymous"
          onError={(e) => retry(e.currentTarget)}
        />
      ) : (
        <img
          key={src}
          ref={(el) => {
            mediaRef.current = el;
          }}
          style={layer}
          src={src}
          alt=""
          crossOrigin="anonymous"
          onError={(e) => retry(e.currentTarget)}
        />
      )}
      <canvas
        ref={canvas}
        aria-hidden="true"
        style={{ ...layer, opacity: 0 }}
      />
    </div>
  );
}
