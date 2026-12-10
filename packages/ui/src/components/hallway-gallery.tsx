"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import * as THREE from "three";

export type HallwayGalleryItem = {
  src: string;
  alt: string;
  type?: "image" | "video";
  poster?: string;
};

type HallwayOptions = {
  cardWidth: number;
  cardHeight: number;
  corridorWidth: number;
  spacing: number;
  yaw: number;
  fov: number;
  parallax: number;
  scrollSpeed: number;
  dragSpeed: number;
  smoothing: number;
  reflectionOpacity: number;
  reflectionFade: number;
  floorY: number;
  floorColors: readonly [string, string];
  ceilingColors: readonly [string, string];
  dustCount: number;
  dustOpacity: number;
  dustColor: string;
  chromaticAberration: number;
};

export type HallwayGalleryProps = Partial<HallwayOptions> & {
  items: readonly HallwayGalleryItem[];
  clickToOpen?: boolean;
  staticPreview?: boolean;
  theme?: "light" | "dark" | "system";
  className?: string;
  style?: CSSProperties;
};

const themePalettes = {
  dark: {
    floorColors: ["#10111a", "#0d0e16"] as const,
    ceilingColors: ["#171827", "#08090f"] as const,
    dustColor: "#9fd2d5",
  },
  light: {
    floorColors: ["#e7e2d8", "#d3cec3"] as const,
    ceilingColors: ["#f3f1ea", "#dbe1e8"] as const,
    dustColor: "#7c8894",
  },
} as const;

const defaults: HallwayOptions = {
  cardWidth: 4.25,
  cardHeight: 2.65,
  corridorWidth: 7.4,
  spacing: 6.6,
  yaw: 82,
  fov: 56,
  parallax: 0.32,
  scrollSpeed: 0.018,
  dragSpeed: 0.028,
  smoothing: 6.5,
  reflectionOpacity: 0.18,
  reflectionFade: 27,
  floorY: -1.49,
  floorColors: themePalettes.dark.floorColors,
  ceilingColors: themePalettes.dark.ceilingColors,
  dustCount: 160,
  dustOpacity: 0.4,
  dustColor: themePalettes.dark.dustColor,
  chromaticAberration: 0.8,
};

const wrap = (value: number, size: number) =>
  THREE.MathUtils.euclideanModulo(value, size);

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  #ifdef PANEL
    uniform float bend;
  #endif
  void main() {
    vUv = uv;
    vec3 point = position;
    #ifdef PANEL
      point.y += bend * (1. - 4. * point.x * point.x);
    #endif
    vWorld = (modelMatrix * vec4(point, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`;

const floorShader = /* glsl */ `
  uniform sampler2D mirror;
  uniform vec2 resolution;
  uniform vec3 nearColor;
  uniform vec3 farColor;

  uniform float fade;
  uniform float strength;
  uniform float reveal;
  varying vec3 vWorld;
  void main() {
    float depth = max(0., cameraPosition.z - vWorld.z);
    float falloff = exp(-depth / max(fade, .01));
    vec2 uv = gl_FragCoord.xy / resolution;
    uv.y = 1. - uv.y;
    vec2 blur = vec2(1.1, 1.7) / resolution;
    vec3 reflected = texture2D(mirror, uv).rgb * .4;
    reflected += .15 * (texture2D(mirror, uv + blur).rgb + texture2D(mirror, uv - blur).rgb
      + texture2D(mirror, uv + vec2(blur.x, -blur.y)).rgb + texture2D(mirror, uv + vec2(-blur.x, blur.y)).rgb);
    vec3 base = mix(farColor, nearColor, falloff);
    float horizon = 1. - smoothstep(18., 62., depth);
    float mask = smoothstep(0., .24, gl_FragCoord.y / resolution.y);
    gl_FragColor = vec4(base + reflected * strength * falloff * mask, reveal * horizon);
    #include <colorspace_fragment>
  }
`;

const panelShader = /* glsl */ `
  uniform sampler2D media;
  uniform float ready;
  uniform bool isVideo;
  uniform float mediaRatio;
  uniform float cardRatio;
  uniform float offset;
  uniform float opacity;
  uniform bool reflectionPass;
  varying vec2 vUv;
  void main() {
    vec2 uv = (vUv - .5) * vec2(min(1., cardRatio / mediaRatio), min(1., mediaRatio / cardRatio)) + .5;
    vec3 color = vec3(.014, .027, .034);
    if (ready > .5) {
      color = vec3(
        texture2D(media, clamp(uv + vec2(offset, 0.), 0., 1.)).r,
        texture2D(media, uv).g,
        texture2D(media, clamp(uv - vec2(offset, 0.), 0., 1.)).b
      );
      if (isVideo) color = sRGBTransferEOTF(vec4(color, 1.)).rgb;
    }
    float alpha = opacity;
    if (reflectionPass) {
      // The mirrored camera sees the bottom edge first. Fade along each panel.
      alpha *= pow(1. - smoothstep(0., .85, vUv.y), 2.);
    }
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

type GalleryInput = {
  position: number;
  target: number;
  pointer: THREE.Vector2;
  active: number;
  focused: boolean;
  reel: number;
  reelTarget: number;
  stridePixels: number;
  dragging: boolean;
  anchor: number;
  paused: boolean;
};

function mountHallway(
  host: HTMLDivElement,
  items: readonly HallwayGalleryItem[],
  options: { current: HallwayOptions },
  input: GalleryInput,
  onActive: (index: number) => void,
  onLoss: () => void,
) {
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.style.cssText = "width:100%;height:100%;display:block";
  renderer.domElement.addEventListener("webglcontextlost", onLoss);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, 1, 0.1, 125);
  const restingHeight = 0;
  camera.position.set(0, restingHeight, 5.4);
  const mirrorCamera = camera.clone();
  const mirror = new THREE.WebGLRenderTarget(1, 1);
  const sceneSize = new THREE.Vector2();
  const reflectionPass = { value: false };
  let transition = 0;
  const ray = new THREE.Raycaster();
  const cursor = new THREE.Vector2();
  const plane = new THREE.PlaneGeometry(1, 1);
  const panelPlane = new THREE.PlaneGeometry(1, 1, 24, 1);
  const loader = new THREE.TextureLoader();
  let disposed = false;
  let frame = 0;
  let lastTime = 0;
  let inView = true;
  let motion = 0;
  let dustOptions = "";
  let dust:
    | THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>
    | undefined;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const floorMaterial = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: floorShader,
    transparent: true,
    depthWrite: false,
    uniforms: {
      mirror: { value: mirror.texture },
      resolution: { value: sceneSize },
      nearColor: { value: new THREE.Color() },
      farColor: { value: new THREE.Color() },
      fade: { value: 1 },
      strength: { value: 0 },
      reveal: { value: 1 },
    },
  });
  const floor = new THREE.Mesh(plane, floorMaterial);
  floor.renderOrder = -1;
  floor.rotation.x = -Math.PI / 2;
  floor.scale.set(180, 200, 1);
  floor.position.z = -59;
  scene.add(floor);

  const media = items.map((item) => {
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: panelShader,
      defines: { PANEL: 1 },
      side: THREE.DoubleSide,
      transparent: true,
      uniforms: {
        media: { value: null as THREE.Texture | null },
        ready: { value: 0 },
        isVideo: { value: false },
        mediaRatio: { value: 1 },
        cardRatio: { value: 1 },
        offset: { value: 0 },
        opacity: { value: 1 },
        reflectionPass,
        bend: { value: 0 },
      },
    });
    let video: HTMLVideoElement | undefined;
    let videoActive = false;
    let loaded = false;
    let poster: THREE.Texture | undefined;
    let videoTexture: THREE.VideoTexture | undefined;
    let useVideo: (() => void) | undefined;
    const applyTexture = (
      texture: THREE.Texture,
      width: number,
      height: number,
    ) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      material.uniforms.media!.value = texture;
      material.uniforms.ready!.value = 1;
      material.uniforms.isVideo!.value = texture instanceof THREE.VideoTexture;
      material.uniforms.mediaRatio!.value = width / height;
    };

    function load() {
      if (loaded) return;
      loaded = true;
      const still = item.type === "video" ? item.poster : item.src;
      if (still) {
        loader.load(
          still,
          (texture) => {
            if (disposed) {
              texture.dispose();
              return;
            }
            poster = texture;
            if (!videoTexture) {
              applyTexture(texture, texture.image.width, texture.image.height);
            }
          },
          undefined,
          () => {},
        );
      }

      if (item.type === "video") {
        video = document.createElement("video");
        video.crossOrigin = "anonymous";
        video.loop = true;
        video.muted = true;
        video.playsInline = true;
        video.preload = "metadata";
        useVideo = () => {
          if (!video || disposed) return;
          videoTexture = new THREE.VideoTexture(video);
          applyTexture(videoTexture, video.videoWidth, video.videoHeight);
        };
        video.addEventListener("loadeddata", useVideo, { once: true });
        video.src = item.src;
      }
    }

    return {
      material,
      updateMedia(near: boolean, play: boolean) {
        if (near) load();
        if (!video || play === videoActive) return;
        videoActive = play;
        if (play) void video.play().catch(() => {});
        else video.pause();
      },
      dispose() {
        if (video) {
          if (useVideo) video.removeEventListener("loadeddata", useVideo);
          video.pause();
          video.removeAttribute("src");
          video.load();
        }
        poster?.dispose();
        videoTexture?.dispose();
        material.dispose();
      },
    };
  });
  // Repeat short lists on an even cycle so opposite walls stay staggered at the seam.
  const cycle = items.length * (items.length % 2 ? 2 : 1);
  const count = items.length === 1 ? 1 : Math.ceil(10 / cycle) * cycle;
  const meshes = Array.from({ length: count }, (_, slot) => {
    const index = slot % items.length;
    const source = media[index]!.material;
    const material = source.clone();
    for (const key of [
      "media",
      "ready",
      "isVideo",
      "mediaRatio",
      "reflectionPass",
    ]) {
      material.uniforms[key] = source.uniforms[key]!;
    }
    material.depthWrite = false;
    const mesh = new THREE.Mesh(panelPlane, material);
    mesh.userData.index = index;
    scene.add(mesh);
    return mesh;
  });
  const nearby = new Set<number>();
  const playing = new Set<number>();

  function resize() {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, width < 600 ? 1.35 : 1.75),
    );
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(sceneSize);
    mirror.setSize(
      Math.max(1, Math.round(sceneSize.x * 0.65)),
      Math.max(1, Math.round(sceneSize.y * 0.65)),
    );
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function updateDust(count: number, opacity: number, color: string) {
    const key = `${count}:${opacity}:${color}`;
    if (key === dustOptions) return;
    dustOptions = key;
    if (dust) {
      scene.remove(dust);
      dust.geometry.dispose();
      dust.material.dispose();
    }

    const points = new Float32Array(count * 3);
    for (let index = 0; index < points.length; index += 3) {
      points[index] = (Math.random() - 0.5) * 19;
      points[index + 1] = Math.random() * 6;
      points[index + 2] = 9 - Math.random() * 85;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(points, 3));
    dust = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        color,
        size: 0.027,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    );
    scene.add(dust);
  }

  function tick(time: number) {
    frame = requestAnimationFrame(tick);
    const elapsed = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0.016;
    lastTime = time;
    if (!inView || document.hidden) {
      for (const item of media) item.updateMedia(false, false);
      return;
    }

    const settings = options.current;
    const reduced = reducedMotion.matches;
    const gap = Math.max(settings.spacing, 0.75);
    const width = Math.max(settings.cardWidth, 0.25);
    const height = Math.max(settings.cardHeight, 0.25);
    const portrait = THREE.MathUtils.smoothstep(camera.aspect, 0.45, 1.65);
    const corridor =
      Math.max(settings.corridorWidth, 0.5) * (0.43 + portrait * 0.57);
    const floorY = settings.floorY;
    const fov = THREE.MathUtils.clamp(
      settings.fov + (1 - portrait) * 10,
      22,
      105,
    );
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    const smoothing = input.dragging ? 24 : Math.max(settings.smoothing, 0.5);
    const response = reduced ? 1 : 1 - Math.exp(-smoothing * elapsed);
    const destination = input.focused ? 1 : 0;
    transition = reduced
      ? destination
      : THREE.MathUtils.clamp(
          transition + ((input.focused ? 1 : -1) * elapsed) / 0.62,
          0,
          1,
        );
    const blend = THREE.MathUtils.smootherstep(transition, 0, 1);
    const offset = input.focused
      ? input.reelTarget - input.reel
      : input.target - input.position;
    if (input.focused) input.reel += offset * response;
    else input.position += offset * response;
    motion = THREE.MathUtils.damp(
      motion,
      reduced ? 0 : THREE.MathUtils.clamp(offset, -2, 2),
      9,
      elapsed,
    );

    const parallax = reduced ? 0 : settings.parallax * (1 - blend);
    camera.position.x = THREE.MathUtils.damp(
      camera.position.x,
      input.pointer.x * parallax * 0.55,
      5,
      elapsed,
    );
    camera.position.y = THREE.MathUtils.damp(
      camera.position.y,
      restingHeight + input.pointer.y * parallax * 0.22,
      5,
      elapsed,
    );
    const viewHeight =
      2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const reelWidth = Math.min(
      viewHeight * camera.aspect * 0.84,
      (viewHeight * 0.57 * width) / height,
    );
    const reelHeight = (reelWidth * height) / width;
    const stride = reelHeight + viewHeight * 0.055;
    input.stridePixels = Math.max(1, (host.clientHeight * stride) / viewHeight);
    const lead = Math.min(count * 0.4, 8.5 / gap);
    const farDepth = Math.min(54, gap * (count - lead));
    const selectedSlot = Math.round(input.reel);
    const anchor = input.anchor;
    const lerp = THREE.MathUtils.lerp;
    let nearest = 0;
    let nearestDistance = Infinity;
    nearby.clear();
    playing.clear();

    meshes.forEach((mesh, slot) => {
      const index = mesh.userData.index as number;
      const wallOffset =
        count === 1 ? 0.35 : wrap(slot - input.position + lead, count) - lead;
      const reelOffset = wrap(slot - input.reel + count / 2, count) - count / 2;
      const wallSlot = Math.round(input.position + wallOffset);
      const reelSlot = Math.round(input.reel + reelOffset);
      const isAnchor = slot === wrap(anchor, count);
      const side = slot % 2 === 0 ? -1 : 1;
      const depth = wallOffset * gap + 0.7;
      const distance = Math.abs(wallOffset);
      if (distance < nearestDistance) {
        nearest = index;
        nearestDistance = distance;
      }

      // The clicked mesh keeps its texture and perspective while it turns toward the camera.
      // Other panels change layout only while invisible.
      const progress = isAnchor ? blend : transition < 0.43 ? 0 : 1;
      const edge = Math.min(Math.abs(reelOffset), 1);
      const scale = 1 - 0.065 * edge;
      const wallAlpha =
        count === 1
          ? 1
          : (1 -
              THREE.MathUtils.smoothstep(
                depth,
                Math.min(8, farDepth * 0.35),
                farDepth,
              )) *
            THREE.MathUtils.smoothstep(wallOffset, -lead, -lead * 0.62);
      const reelAlpha =
        (1 - 0.32 * edge) *
        (1 -
          THREE.MathUtils.smoothstep(
            Math.abs(reelOffset) * stride,
            viewHeight * 0.55 + reelHeight * 0.5,
            viewHeight + reelHeight,
          ));
      const alpha = isAnchor
        ? lerp(wallAlpha, reelAlpha, blend)
        : progress === 0
          ? wallAlpha * (1 - THREE.MathUtils.smoothstep(transition, 0, 0.43))
          : reelAlpha * THREE.MathUtils.smoothstep(transition, 0.43, 0.93);

      mesh.userData.slot = progress > 0.5 ? reelSlot : wallSlot;
      mesh.visible = alpha > 0.002;
      if (depth < 50 || Math.abs(reelOffset) < 3) nearby.add(index);
      if (!mesh.visible) return;
      nearby.add(index);
      if (
        input.focused
          ? reelSlot === selectedSlot && !input.paused
          : !reduced && depth < 20
      )
        playing.add(index);

      mesh.position.set(
        lerp(side * corridor * 0.5, camera.position.x, progress),
        lerp(0, camera.position.y - reelOffset * stride, progress),
        lerp(-depth, 0, progress),
      );
      mesh.rotation.y =
        -side * THREE.MathUtils.degToRad(settings.yaw) * (1 - progress);
      mesh.rotation.x =
        THREE.MathUtils.clamp(reelOffset, -1, 1) * 0.055 * progress;
      mesh.scale.set(
        lerp(width, reelWidth * scale, progress),
        lerp(height, reelHeight * scale, progress),
        1,
      );
      mesh.renderOrder = progress > 0.5 ? 2 : 1;
      mesh.material.uniforms.bend!.value = reduced
        ? 0
        : progress *
          (0.009 * THREE.MathUtils.clamp(reelOffset, -1, 1) + motion * 0.016);
      mesh.material.uniforms.cardRatio!.value = width / height;
      mesh.material.uniforms.offset!.value =
        motion * settings.chromaticAberration * 0.007;
      mesh.material.uniforms.opacity!.value = alpha;
    });
    media.forEach((item, index) =>
      item.updateMedia(nearby.has(index), playing.has(index)),
    );
    const active = input.focused ? wrap(selectedSlot, items.length) : nearest;
    if (input.active !== active) {
      input.active = active;
      onActive(active);
    }

    updateDust(
      Math.round(THREE.MathUtils.clamp(settings.dustCount, 0, 1500)),
      THREE.MathUtils.clamp(settings.dustOpacity, 0, 1),
      settings.dustColor,
    );
    if (dust) {
      dust.position.y = floorY;
      dust.position.z = reduced ? 0 : Math.sin(time * 0.00023) * 0.65;
      dust.position.x = reduced ? 0 : Math.sin(time * 0.0001) * 0.38;
      dust.rotation.z = reduced ? 0 : Math.sin(time * 0.00012) * 0.035;
    }

    floor.position.y = floorY;
    floorMaterial.uniforms.nearColor!.value.set(settings.floorColors[0]);
    floorMaterial.uniforms.farColor!.value.set(settings.floorColors[1]);
    floorMaterial.uniforms.fade!.value = settings.reflectionFade;
    floorMaterial.uniforms.strength!.value = THREE.MathUtils.clamp(
      settings.reflectionOpacity,
      0,
      1,
    );
    floorMaterial.uniforms.reveal!.value = 1 - blend;
    floor.visible = blend < 1;

    if (settings.reflectionOpacity > 0 && floor.visible) {
      mirrorCamera.copy(camera);
      mirrorCamera.position.y = 2 * floorY - camera.position.y;
      reflectionPass.value = true;
      floor.visible = false;
      if (dust) dust.visible = false;
      renderer.setRenderTarget(mirror);
      renderer.setClearColor(0x000000, 1);
      renderer.render(scene, mirrorCamera);
      reflectionPass.value = false;
      floor.visible = true;
      if (dust) dust.visible = true;
    }
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 0);
    renderer.render(scene, camera);
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry?.isIntersecting ?? true;
  });
  visibility.observe(host);
  resize();
  frame = requestAnimationFrame(tick);

  return {
    pick(x: number, y: number) {
      const bounds = host.getBoundingClientRect();
      cursor.set(
        ((x - bounds.left) / bounds.width) * 2 - 1,
        1 - ((y - bounds.top) / bounds.height) * 2,
      );
      ray.setFromCamera(cursor, camera);
      const hit = ray.intersectObjects(meshes).find(({ object }) => {
        return (
          object.visible &&
          (object as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>)
            .material.uniforms.opacity!.value > 0.12
        );
      });
      return hit ? Number(hit.object.userData.slot) : null;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibility.disconnect();
      for (const mesh of meshes) mesh.material.dispose();
      for (const item of media) item.dispose();
      dust?.geometry.dispose();
      dust?.material.dispose();
      floorMaterial.dispose();
      mirror.dispose();
      plane.dispose();
      panelPlane.dispose();
      renderer.domElement.removeEventListener("webglcontextlost", onLoss);
      renderer.dispose();
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

const navigationButton =
  "grid size-9 shrink-0 place-items-center rounded-full text-lg transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-40";

const navigationButtonDark =
  "border border-white/20 bg-[#091519]/80 text-white hover:bg-white/20 focus-visible:outline-white";
const navigationButtonLight =
  "border border-black/10 bg-white/85 text-slate-900 hover:bg-white focus-visible:outline-slate-900";

function HallwayMedia({
  item,
  interactive = false,
  className,
}: {
  item: HallwayGalleryItem;
  interactive?: boolean;
  className: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (
      video.current &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      void video.current.play().catch(() => {});
    }
  }, [item.src]);

  if (item.type === "video" && interactive) {
    return (
      <video
        ref={video}
        src={item.src}
        poster={item.poster}
        aria-label={item.alt}
        className={className}
        loop
        muted
        playsInline
        controls
      />
    );
  }
  const src = item.type === "video" ? item.poster : item.src;
  return src ? (
    // Consumer media can come from any configured origin.
    <img src={src} alt={item.alt} className={className} draggable={false} />
  ) : (
    <div role="img" aria-label={item.alt} className={className} />
  );
}

export function HallwayGallery({
  items,
  className,
  style,
  staticPreview = false,
  clickToOpen = true,
  theme = "system",
  ...settings
}: HallwayGalleryProps) {
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(
    theme === "light" ? "light" : "dark",
  );

  useEffect(() => {
    if (theme !== "system") {
      setResolvedTheme(theme);
      return;
    }

    const root = document.documentElement;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const resolveTheme = () => {
      setResolvedTheme(
        root.classList.contains("dark") ||
          (!root.classList.contains("light") && mediaQuery.matches)
          ? "dark"
          : "light",
      );
    };
    const observer = new MutationObserver(resolveTheme);

    resolveTheme();
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["class"],
    });
    mediaQuery.addEventListener("change", resolveTheme);

    return () => {
      observer.disconnect();
      mediaQuery.removeEventListener("change", resolveTheme);
    };
  }, [theme]);

  const palette = themePalettes[resolvedTheme];
  const explicitSettings = Object.fromEntries(
    Object.entries(settings).filter(([, value]) => value !== undefined),
  ) as Partial<HallwayOptions>;
  const options: HallwayOptions = {
    ...defaults,
    ...explicitSettings,
    floorColors: explicitSettings.floorColors ?? palette.floorColors,
    ceilingColors: explicitSettings.ceilingColors ?? palette.ceilingColors,
    dustColor: explicitSettings.dustColor ?? palette.dustColor,
  };
  const isDark = resolvedTheme === "dark";
  const stageButtonClass = isDark ? navigationButtonDark : navigationButtonLight;
  const optionsRef = useRef(options);
  const gallery = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [paused, setPaused] = useState(false);
  const focusOrigin = useRef<HTMLElement | null>(null);
  const engine = useRef<ReturnType<typeof mountHallway> | null>(null);
  const input = useRef<GalleryInput | null>(null);
  if (input.current === null) {
    input.current = {
      position: 0,
      target: 0,
      pointer: new THREE.Vector2(),
      active: 0,
      focused: false,
      reel: 0,
      reelTarget: 0,
      stridePixels: 360,
      dragging: false,
      anchor: 0,
      paused: false,
    };
  }
  const motion = input.current;
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    lastX: number;
    lastY: number;
    time: number;
    velocity: number;
    moved: boolean;
  } | null>(null);
  const [active, setActive] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const focusedIndex =
    selected !== null && clickToOpen && selected < items.length
      ? selected
      : null;
  const [renderer, setRenderer] = useState<"static" | "webgl">("static");
  const id = useId();
  const activeIndex = items.length ? wrap(active, items.length) : 0;

  useEffect(() => {
    optionsRef.current = options;
  });

  useEffect(() => {
    const element = host.current;
    if (!element || staticPreview || !items.length) {
      setRenderer("static");
      return;
    }

    let instance: ReturnType<typeof mountHallway>;
    const onLoss = () => {
      instance?.dispose();
      engine.current = null;
      setRenderer("static");
    };
    try {
      instance = mountHallway(
        element,
        items,
        optionsRef,
        motion,
        (index) => {
          setActive(index);
          setSelected((current) => (current === null ? null : index));
        },
        onLoss,
      );
    } catch {
      setRenderer("static");
      return;
    }
    engine.current = instance;
    setRenderer("webgl");
    return () => {
      if (engine.current === instance) {
        instance.dispose();
        engine.current = null;
      }
    };
  }, [items, motion, staticPreview]);

  const expanded = focusedIndex !== null;
  useEffect(() => {
    motion.focused = expanded;
    if (expanded) closeButton.current?.focus({ preventScroll: true });
  }, [expanded, motion]);

  useEffect(() => {
    const element = gallery.current;
    if (!element || staticPreview || renderer !== "webgl" || items.length < 2)
      return;
    function wheel(event: WheelEvent) {
      if (event.ctrlKey || !optionsRef.current.scrollSpeed) return;
      const delta =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY;
      if (!delta) return;
      event.preventDefault();
      const units =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? element!.clientHeight
            : 1;
      const pixels = THREE.MathUtils.clamp(delta * units, -900, 900);
      const settings = optionsRef.current;
      if (motion.focused) {
        motion.reelTarget +=
          (pixels * (settings.scrollSpeed / defaults.scrollSpeed) * 1.55) /
          motion.stridePixels;
      } else {
        motion.target +=
          (pixels * settings.scrollSpeed) / Math.max(settings.spacing, 0.75);
      }
    }
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [items.length, motion, renderer, staticPreview]);

  function navigate(index: number) {
    if (!items.length) return;
    const next = wrap(index, items.length);
    if (renderer === "static") {
      motion.active = next;
      motion.position = motion.target = next;
      setActive(next);
      if (expanded) setSelected(next);
      return;
    }
    const from = expanded ? motion.reel : motion.position;
    const slot = next + Math.round((from - next) / items.length) * items.length;
    if (expanded) motion.reelTarget = slot;
    else motion.target = slot;
  }

  function stepBy(direction: number) {
    if (items.length < 2) return;
    if (renderer === "static")
      navigate((focusedIndex ?? activeIndex) + direction);
    else if (expanded)
      motion.reelTarget = Math.round(motion.reelTarget) + direction;
    else motion.target = Math.round(motion.target) + direction;
  }

  function open(slot: number) {
    if (!clickToOpen || !items.length) return;
    const origin = document.activeElement;
    focusOrigin.current =
      origin instanceof HTMLElement ? origin : gallery.current;
    motion.target = motion.position;
    motion.anchor = motion.reel = motion.reelTarget = slot;
    motion.focused = true;
    motion.paused = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    setPaused(motion.paused);
    const index = wrap(slot, items.length);
    motion.active = index;
    setActive(index);
    setSelected(index);
  }

  function close() {
    if (renderer === "webgl") {
      const slot = Math.round(motion.reel);
      if (slot !== motion.anchor) {
        motion.position = motion.target = slot - 0.36;
      }
      motion.anchor = slot;
      motion.reelTarget = motion.reel;
    }
    motion.focused = false;
    setSelected(null);
    (focusOrigin.current ?? gallery.current)?.focus({ preventScroll: true });
    focusOrigin.current = null;
  }

  // Handle Escape before the surrounding fullscreen preview receives it.
  useEffect(() => {
    const element = gallery.current;
    if (!expanded || !element) return;
    function dismiss(event: globalThis.KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    element.addEventListener("keydown", dismiss, true);
    return () => element.removeEventListener("keydown", dismiss, true);
  });

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented || !items.length) return;
    if (focusedIndex !== null && event.key === "Tab") {
      const controls = [
        ...event.currentTarget.querySelectorAll<HTMLElement>(
          "[role=dialog] button:not(:disabled), [role=dialog] video[controls]",
        ),
      ];
      const first = controls.at(0);
      const last = controls.at(-1);
      const wrapping = event.shiftKey
        ? document.activeElement === first
        : document.activeElement === last;
      if (wrapping) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
      return;
    }
    if (event.target instanceof HTMLVideoElement) return;
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowUp":
        stepBy(-1);
        break;
      case "ArrowRight":
      case "ArrowDown":
        stepBy(1);
        break;
      case "Home":
        navigate(0);
        break;
      case "End":
        navigate(items.length - 1);
        break;
      case "Enter":
        if (
          event.target !== event.currentTarget ||
          focusedIndex !== null ||
          !clickToOpen
        )
          return;
        open(renderer === "static" ? activeIndex : Math.round(motion.position));
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  const fallback = staticPreview || renderer === "static";
  const current = items[activeIndex];
  const focused = focusedIndex === null ? undefined : items[focusedIndex];

  return (
    <div
      ref={gallery}
      className={`relative isolate h-full min-h-[20rem] w-full overflow-hidden ${isDark ? "text-white" : "text-slate-900"} focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-300 ${className ?? ""}`}
      style={{
        ...style,
        background: `radial-gradient(ellipse at 50% 58%, ${options.ceilingColors[0]}, ${options.ceilingColors[1]} 74%)`,
      }}
      role="region"
      aria-label="Hallway gallery"
      aria-describedby={current && !focused ? id : undefined}
      tabIndex={current ? 0 : undefined}
      data-renderer={fallback ? "static" : "webgl"}
      onKeyDown={onKeyDown}
    >
      <div
        ref={host}
        aria-hidden="true"
        className="absolute inset-0"
        style={{ touchAction: fallback ? "auto" : "none", cursor: "grab" }}
        onPointerDown={(event) => {
          if (fallback || !event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          if (focused) event.preventDefault();
          else gallery.current?.focus({ preventScroll: true });
          drag.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            lastX: event.clientX,
            lastY: event.clientY,
            time: event.timeStamp,
            velocity: 0,
            moved: false,
          };
        }}
        onPointerMove={(event) => {
          if (fallback) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          motion.pointer.set(
            ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
            1 - ((event.clientY - bounds.top) / bounds.height) * 2,
          );
          const gesture = drag.current;
          if (!gesture || gesture.id !== event.pointerId) {
            event.currentTarget.style.cursor =
              clickToOpen &&
              engine.current?.pick(event.clientX, event.clientY) != null
                ? "pointer"
                : "grab";
            return;
          }
          const x = gesture.lastX - event.clientX;
          const y = gesture.lastY - event.clientY;
          if (
            !gesture.moved &&
            Math.hypot(gesture.x - event.clientX, gesture.y - event.clientY) < 5
          )
            return;
          gesture.moved = true;
          motion.dragging = true;
          const settings = optionsRef.current;
          const horizontal =
            Math.abs(gesture.x - event.clientX) >
            Math.abs(gesture.y - event.clientY);
          const delta = focused
            ? (((horizontal ? x : y) / motion.stridePixels) *
                settings.dragSpeed) /
              defaults.dragSpeed
            : ((horizontal ? x : y) * settings.dragSpeed) /
              Math.max(settings.spacing, 0.75);
          if (items.length > 1) {
            if (focused) motion.reelTarget += delta;
            else motion.target += delta;
          }
          const velocity = delta / Math.max(event.timeStamp - gesture.time, 8);
          gesture.velocity = THREE.MathUtils.lerp(
            gesture.velocity,
            velocity,
            0.55,
          );
          gesture.lastX = event.clientX;
          gesture.lastY = event.clientY;
          gesture.time = event.timeStamp;
          event.currentTarget.style.cursor = "grabbing";
        }}
        onPointerUp={(event) => {
          const gesture = drag.current;
          if (!gesture || gesture.id !== event.pointerId) return;
          drag.current = null;
          motion.dragging = false;
          event.currentTarget.style.cursor = "grab";
          if (gesture.moved) {
            if (
              items.length > 1 &&
              event.timeStamp - gesture.time < 75 &&
              !window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ) {
              const coast = THREE.MathUtils.clamp(
                gesture.velocity * 145,
                -1.8,
                1.8,
              );
              if (focused) motion.reelTarget += coast;
              else motion.target += coast;
            }
            return;
          }
          const hit = engine.current?.pick(event.clientX, event.clientY);
          if (focused) {
            if (hit == null) close();
            else motion.reelTarget = hit;
          } else if (hit != null) open(hit);
        }}
        onLostPointerCapture={() => {
          drag.current = null;
          motion.dragging = false;
        }}
        onPointerLeave={() => {
          motion.pointer.set(0, 0);
        }}
      />

      {fallback && current && (
        <div
          className="absolute inset-0 grid place-items-center pb-12"
          style={{
            background: `linear-gradient(transparent 50%, ${options.floorColors[0]} 50%, ${options.floorColors[1]})`,
          }}
        >
          <button
            type="button"
            className="relative w-[min(65%,34rem)] outline-offset-4 disabled:cursor-default"
            style={{
              aspectRatio:
                Math.max(options.cardWidth, 0.25) /
                Math.max(options.cardHeight, 0.25),
            }}
            onClick={() => open(activeIndex)}
            disabled={!clickToOpen}
            aria-label={`Open ${current.alt}`}
          >
            <HallwayMedia
              item={current}
              className={`size-full rounded-sm border object-cover ${isDark ? "border-white/15 bg-[#13252a]" : "border-black/10 bg-white"}`}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-full left-0 size-full -scale-y-100"
              style={{
                opacity: options.reflectionOpacity,
                maskImage: "linear-gradient(transparent 35%, black)",
              }}
            >
              <HallwayMedia
                item={current}
                className="size-full rounded-sm object-cover"
              />
            </div>
          </button>
        </div>
      )}

      {!fallback && current && !focused && (
        <>
          <p id={id} className="sr-only">
            Scroll or drag to travel. Use the arrow keys to browse
            {clickToOpen ? " and Enter to open a panel" : ""}.
          </p>
          <span aria-live="polite" className="sr-only">
            {activeIndex + 1} of {items.length}. {current.alt}
          </span>
        </>
      )}

      {fallback && current && (
        <div
          inert={!!focused}
          className={`pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-4 pt-12 pb-4 sm:px-6 ${
            isDark
              ? "bg-gradient-to-t from-black/65 to-transparent"
              : "bg-gradient-to-t from-white/80 to-transparent"
          }`}
        >
          <div className="min-w-0 text-xs">
            <p id={id} className={isDark ? "text-white/65" : "text-slate-500"}>
              Use the arrows to browse
            </p>
            <p aria-live="polite" className="mt-1 truncate text-sm font-medium">
              {current.alt}
            </p>
          </div>
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous panel"
              className={`${navigationButton} ${stageButtonClass}`}
              disabled={items.length < 2}
              onClick={() => stepBy(-1)}
            >
              ‹
            </button>
            <span
              aria-label={`Panel ${activeIndex + 1} of ${items.length}`}
              className={`min-w-9 text-center font-mono text-xs ${isDark ? "text-white/75" : "text-slate-600"}`}
            >
              {activeIndex + 1}/{items.length}
            </span>
            <button
              type="button"
              aria-label="Next panel"
              className={`${navigationButton} ${stageButtonClass}`}
              disabled={items.length < 2}
              onClick={() => stepBy(1)}
            >
              ›
            </button>
          </div>
        </div>
      )}

      {!fallback && focused && focusedIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={focused.alt}
          className="pointer-events-none absolute inset-0 z-10"
        >
          <button
            ref={closeButton}
            type="button"
            aria-label="Close focused panel"
            className={`${navigationButton} ${navigationButtonDark} pointer-events-auto absolute right-4 top-4 sm:right-6 sm:top-6`}
            onClick={close}
          >
            ×
          </button>
          <div className="absolute left-3 top-4 max-w-[42%] rounded-md bg-black/55 px-3 py-2 text-xs text-white/90 sm:left-6 sm:top-6">
            <p aria-live="polite">{focused.alt}</p>
            <span className="font-mono text-[10px] text-white/65">
              {focusedIndex + 1} / {items.length}
            </span>
          </div>
          {focused.type === "video" && (
            <button
              type="button"
              className="pointer-events-auto absolute bottom-5 right-5 rounded-full bg-black/75 px-4 py-2 text-xs"
              onClick={() => {
                motion.paused = !motion.paused;
                setPaused(motion.paused);
              }}
            >
              {paused ? "Play video" : "Pause video"}
            </button>
          )}
        </div>
      )}

      {fallback && focused && focusedIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={focused.alt}
          className="absolute inset-0 z-10 grid place-items-center bg-[#050b11]/85 p-5 backdrop-blur-sm sm:p-12"
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <button
            ref={closeButton}
            type="button"
            aria-label="Close focused panel"
            className={`${navigationButton} ${navigationButtonDark} absolute top-4 right-4 z-10`}
            onClick={close}
          >
            ×
          </button>
          <div className="grid w-full max-w-3xl gap-3">
            <HallwayMedia
              key={focusedIndex}
              item={focused}
              interactive
              className="max-h-[min(55vh,26rem)] w-full rounded-sm border border-[#7cbfc2]/30 bg-[#091519] object-contain shadow-[0_12px_70px_#0009]"
            />
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-white">{focused.alt}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label="Previous focused panel"
                  className={`${navigationButton} ${navigationButtonDark}`}
                  disabled={items.length < 2}
                  onClick={() => navigate(focusedIndex - 1)}
                >
                  ‹
                </button>
                <button
                  type="button"
                  aria-label="Next focused panel"
                  className={`${navigationButton} ${navigationButtonDark}`}
                  disabled={items.length < 2}
                  onClick={() => navigate(focusedIndex + 1)}
                >
                  ›
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
