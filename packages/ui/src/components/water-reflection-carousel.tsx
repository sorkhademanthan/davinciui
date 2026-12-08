"use client";

import { cn } from "@workspace/ui/lib/utils";
import {
  CanvasTexture,
  ClampToEdgeWrapping,
  DoubleSide,
  Group,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NoToneMapping,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  RGBAFormat,
  Raycaster,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  Texture,
  TextureLoader,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
  type Object3D,
} from "three";
import {
  type CSSProperties,
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export interface WaterReflectionCarouselItem {
  /** Still image shown on the panel. */
  src: string;
  /** Accessible description for the media. */
  alt: string;
  /** Display title. Use a slash or newline to split it across two lines. */
  title: string;
  /** Optional smaller line under the title. */
  subtitle?: string;
  /** Optional destination for the panel. */
  href?: string;
  /** Open the destination in a new tab. Defaults to false. */
  newTab?: boolean;
}

export interface WaterReflectionCarouselProps {
  /** Media arranged around the ring, with the first item at the front. */
  items: WaterReflectionCarouselItem[];
  /** Additional classes for the stage. */
  className?: string;
  /** Panel that starts at the front of the ring. */
  initialSlide?: number;
  /** Force a colour scheme, or follow the surrounding page. */
  theme?: "light" | "dark" | "system";
  /** Rotate the ring while idle. */
  autoRotate?: boolean;
  /** Idle rotation speed in panels per second. */
  autoRotateSpeed?: number;
  /** Pause idle rotation while a panel is hovered. */
  pauseOnHover?: boolean;
  /** Allow the ring to be dragged. */
  dragRotation?: boolean;
  /** Allow rotation with the wheel or trackpad. */
  wheelRotation?: boolean;
  /** Allow ArrowLeft / ArrowRight / Home / End navigation. */
  keyboardNavigation?: boolean;
  /** Render the water reflection beneath the ring. */
  reflection?: boolean;
  /** Opacity of the water reflection, between 0 and 1. */
  reflectionStrength?: number;
  /** Show the custom cursor over the stage. */
  lens?: boolean;
  /** Title size as a fraction of the panel height. */
  titleSize?: number;
  /** Panel height in world units. */
  panelHeight?: number;
  /** Camera height above the ring centre. */
  viewOffset?: number;
  /** Backdrop colour behind the transparent canvas. */
  backgroundColor?: string;
  /** Accessible name for the carousel region. */
  ariaLabel?: string;
  /** Enable pointer, wheel, and keyboard interaction. */
  interactive?: boolean;
}

const TAU = Math.PI * 2;
const BASE_RADIUS = 5;
const REFLECTION_GAP = 0.035;
const GALLERY_WIDTH_RATIO = 0.92;
const GALLERY_WIDTH_BY_HEIGHT = 1.65;
const LOOK_AT_Y = -0.34;
const CAMERA_FOV = 60;
const FALLBACK_SIZE = 96;
const WATER_SIZE = 26;
const RIPPLE_SIM_SIZE = 256;
const SIM_STEP = 1 / 60;

export const WATER_REFLECTION_DEFAULT_ITEMS: WaterReflectionCarouselItem[] = [
  {
    src: "/images/water-reflection-carousel/prism-bloom.webp",
    alt: "Portrait lit by a green and pink prism gradient",
    title: "Prism / Bloom",
  },
  {
    src: "/images/water-reflection-carousel/red-echo.webp",
    alt: "Figure lit in saturated red against darkness",
    title: "Red / Echo",
  },
  {
    src: "/images/water-reflection-carousel/blue-hour.webp",
    alt: "Portrait bathed in deep blue light",
    title: "Blue / Hour",
  },
  {
    src: "/images/water-reflection-carousel/silver-frame.webp",
    alt: "Black and white close-up of a camera and hands",
    title: "Silver / Frame",
  },
  {
    src: "/images/water-reflection-carousel/green-veil.webp",
    alt: "Portrait hidden behind a sweeping green veil",
    title: "Green / Veil",
  },
  {
    src: "/images/water-reflection-carousel/orange-haze.webp",
    alt: "Soft orange haze over a blurred portrait",
    title: "Orange / Haze",
  },
];

const panelVertexShader = `
  varying vec2 vUv;
  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;
  varying float vFacing;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
    vFacing = dot(vWorldNormal, viewDirection);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const panelFragmentShader = `
  uniform sampler2D uMedia;
  uniform sampler2D uTitle;
  uniform float uImageAspect;
  uniform float uPanelAspect;
  uniform float uHover;
  uniform vec2 uPointer;

  varying vec2 vUv;
  varying vec3 vWorldPosition;
  varying vec3 vWorldNormal;
  varying float vFacing;

  vec2 coverUv(vec2 uv, float imageAspect, float panelAspect) {
    vec2 scale = vec2(1.0);
    if (imageAspect > panelAspect) {
      scale.x = panelAspect / imageAspect;
    } else {
      scale.y = imageAspect / panelAspect;
    }
    return (uv - 0.5) * scale + 0.5;
  }

  void main() {
    vec2 uv = coverUv(vUv, uImageAspect, uPanelAspect);
    uv += uPointer * vec2(0.006, 0.004) * (1.0 - clamp(abs(vFacing), 0.0, 1.0));

    vec3 color = texture2D(uMedia, uv).rgb;
    float facing = clamp(abs(vFacing), 0.0, 1.0);
    color *= mix(0.58, 1.0, pow(facing, 0.45));

    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    color *= 1.0 + uHover * 0.34;
    color += vec3(0.085) * uHover * smoothstep(0.5, 1.0, luma);

    vec4 title = texture2D(uTitle, vUv);
    color = mix(color, title.rgb, title.a);

    float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float alpha = smoothstep(0.0, 0.0016, edge);
    if (!gl_FrontFacing) {
      color *= 0.055;
    }

    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

const waterVertexShader = `
  varying vec2 vUv;
  varying vec3 vWorldPosition;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const waterFragmentShader = `
  uniform sampler2D uReflection;
  uniform sampler2D uRipple;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uRippleStrength;
  uniform float uDistortion;
  uniform float uEncode;
  uniform float uBias;

  varying vec2 vUv;
  varying vec3 vWorldPosition;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float decodeHeight(vec4 texel) {
    return (texel.r - uBias) / uEncode;
  }

  void main() {
    vec2 screenUv = gl_FragCoord.xy / uResolution;

    float n1 = valueNoise(vWorldPosition.xz * vec2(1.4, 0.8) + vec2(uTime * 0.05, -uTime * 0.035));
    float n2 = valueNoise(vWorldPosition.xz * vec2(3.8, 1.9) - vec2(uTime * 0.07, uTime * 0.05));
    vec2 distortion = (vec2(n1, n2) - 0.5) * uDistortion;
    distortion += vec2(
      sin(vWorldPosition.z * 5.5 + uTime * 0.8),
      cos(vWorldPosition.x * 4.5 - uTime * 0.65)
    ) * uDistortion * 0.22;

    vec2 texel = vec2(1.0 / ${RIPPLE_SIM_SIZE.toFixed(1)});
    float height = decodeHeight(texture2D(uRipple, vUv));
    float heightX = decodeHeight(texture2D(uRipple, vUv + vec2(texel.x, 0.0)));
    float heightY = decodeHeight(texture2D(uRipple, vUv + vec2(0.0, texel.y)));
    distortion += vec2(heightX - height, heightY - height) * uRippleStrength;

    vec3 reflection = texture2D(
      uReflection,
      clamp(screenUv + distortion, vec2(0.001), vec2(0.999))
    ).rgb;

    vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
    float grazing = 1.0 - clamp(viewDirection.y, 0.0, 1.0);
    float fresnel = mix(0.35, 1.0, pow(grazing, 1.6));

    float towardCamera = vWorldPosition.z - ${BASE_RADIUS.toFixed(1)};
    float fadeZ = 1.0 - smoothstep(0.0, 7.0, towardCamera);
    float fadeX = 1.0 - smoothstep(3.5, 9.0, abs(vWorldPosition.x));
    float fade = fadeZ * fadeX;

    vec3 color = reflection * fresnel * fade * uOpacity;
    float alpha = fade * mix(0.4, 1.0, fresnel) * uOpacity;

    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

const simVertexShader = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const simFragmentShader = `
  uniform sampler2D uPrev;
  uniform vec2 uTexel;
  uniform float uDamping;
  uniform float uWaveSpeed;
  uniform vec4 uImpulse;
  uniform float uImpulseStrength;
  uniform float uImpulseRadius;
  uniform float uEncode;
  uniform float uBias;

  varying vec2 vUv;

  float decodeHeight(vec4 texel) {
    return (texel.r - uBias) / uEncode;
  }

  void main() {
    vec4 info = texture2D(uPrev, vUv);
    float current = decodeHeight(info);
    float previous = (info.g - uBias) / uEncode;

    float left = decodeHeight(texture2D(uPrev, vUv - vec2(uTexel.x, 0.0)));
    float right = decodeHeight(texture2D(uPrev, vUv + vec2(uTexel.x, 0.0)));
    float down = decodeHeight(texture2D(uPrev, vUv - vec2(0.0, uTexel.y)));
    float up = decodeHeight(texture2D(uPrev, vUv + vec2(0.0, uTexel.y)));
    float laplacian = left + right + down + up - 4.0 * current;

    float next = (2.0 * current - previous + uWaveSpeed * laplacian) * uDamping;

    vec2 a = uImpulse.xy;
    vec2 b = uImpulse.zw;
    vec2 pa = vUv - a;
    vec2 ba = b - a;
    float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    float d = length(pa - ba * t);
    next += exp(-(d * d) / (2.0 * uImpulseRadius * uImpulseRadius)) * uImpulseStrength;

    gl_FragColor = vec4(
      clamp(next * uEncode + uBias, 0.0, 1.0),
      clamp(current * uEncode + uBias, 0.0, 1.0),
      0.0,
      1.0
    );
  }
`;

interface PanelEntry {
  itemIndex: number;
  panelIndex: number;
  material: ShaderMaterial;
}

interface Runtime {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  ring: Group;
  water: Mesh | null;
  waterMaterial: ShaderMaterial | null;
  mirrorCamera: PerspectiveCamera | null;
  reflectionTarget: WebGLRenderTarget | null;
  simMaterial: ShaderMaterial | null;
  simTargets: [WebGLRenderTarget, WebGLRenderTarget] | null;
  panelMeshes: Object3D[];
  panels: PanelEntry[];
  titleTextures: Texture[];
  imageTextures: Array<Texture | null>;
  fallbackTexture: Texture;
  targetPosition: number;
  displayPosition: number;
  velocity: number;
  momentum: boolean;
  dragging: boolean;
  focused: boolean;
  visible: boolean;
  reducedMotion: boolean;
  hoveredPanel: number | null;
  hoverKind: "panel" | "water" | null;
  pointer: Vector2;
  smoothing: number;
  disposed: boolean;
  setSlide: (index: number) => void;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function panelCount(count: number) {
  if (count <= 0) return 0;
  return count >= 8 ? count : count * Math.ceil(12 / count);
}

function createFallbackTexture(isDark: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = FALLBACK_SIZE;
  canvas.height = FALLBACK_SIZE;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 0, FALLBACK_SIZE);
    gradient.addColorStop(0, isDark ? "#171b1c" : "#eceae4");
    gradient.addColorStop(1, isDark ? "#07090a" : "#f7f6f2");
    context.fillStyle = gradient;
    context.fillRect(0, 0, FALLBACK_SIZE, FALLBACK_SIZE);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function drawSpacedText(
  context: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  spacing: number,
) {
  const characters = Array.from(text);
  const widths = characters.map((character) => context.measureText(character).width);
  const total =
    widths.reduce((sum, width) => sum + width, 0) +
    spacing * Math.max(characters.length - 1, 0);
  const previousAlign = context.textAlign;
  context.textAlign = "left";
  let cursor = centerX - total / 2;
  characters.forEach((character, index) => {
    context.fillText(character, cursor, centerY);
    cursor += (widths[index] ?? 0) + spacing;
  });
  context.textAlign = previousAlign;
}

function createTitleTexture(
  item: WaterReflectionCarouselItem,
  panelAspect: number,
  titleSize: number,
  fontFamily: string,
) {
  const width = 1024;
  const height = Math.max(128, Math.round(width / Math.max(panelAspect, 0.1)));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");

  if (context) {
    const fontSize = Math.max(20, Math.round(height * clamp(titleSize, 0.05, 0.4)));
    const lines = item.title
      .toUpperCase()
      .split(/\s*\/\s*|\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const lineHeight = fontSize * 1.04;
    const blockHeight = lineHeight * Math.max(lines.length, 1);
    const startY = height / 2 - blockHeight / 2 + lineHeight / 2;

    context.clearRect(0, 0, width, height);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = `500 ${fontSize}px ${fontFamily}`;
    context.fillStyle = "#ffffff";
    context.shadowColor = "rgba(0, 0, 0, 0.35)";
    context.shadowBlur = fontSize * 0.35;
    context.shadowOffsetY = fontSize * 0.04;

    lines.forEach((line, index) => {
      drawSpacedText(
        context,
        line,
        width / 2,
        startY + index * lineHeight,
        fontSize * 0.055,
      );
    });

    if (item.subtitle) {
      const subtitleSize = Math.max(12, Math.round(fontSize * 0.34));
      context.font = `400 ${subtitleSize}px ${fontFamily}`;
      context.globalAlpha = 0.7;
      drawSpacedText(
        context,
        item.subtitle.toUpperCase(),
        width / 2,
        startY + lines.length * lineHeight + subtitleSize * 0.4,
        subtitleSize * 0.12,
      );
      context.globalAlpha = 1;
    }
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function applyImageSettings(texture: Texture, renderer: WebGLRenderer) {
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  texture.needsUpdate = true;
}

function imageAspect(texture: Texture) {
  const image = texture.image as
    | {
        naturalWidth?: number;
        naturalHeight?: number;
        videoWidth?: number;
        videoHeight?: number;
        width?: number;
        height?: number;
      }
    | undefined;
  const width = image?.videoWidth ?? image?.naturalWidth ?? image?.width ?? 1;
  const height =
    image?.videoHeight ?? image?.naturalHeight ?? image?.height ?? 1;
  return width / Math.max(height, 1);
}

function createPanelGeometry(radius: number, height: number, arc: number) {
  const geometry = new PlaneGeometry(1, height, 96, 2);
  const positions = geometry.attributes.position;
  if (positions) {
    for (let index = 0; index < positions.count; index += 1) {
      const x = positions.getX(index);
      positions.setXYZ(
        index,
        Math.sin(x * arc) * radius,
        positions.getY(index),
        Math.cos(x * arc) * radius,
      );
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function WaterReflectionCarousel({
  items,
  className,
  initialSlide = 0,
  theme = "system",
  autoRotate = true,
  autoRotateSpeed = 0.14,
  pauseOnHover = true,
  dragRotation = true,
  wheelRotation = true,
  keyboardNavigation = true,
  reflection = true,
  reflectionStrength = 0.92,
  lens = true,
  titleSize = 0.145,
  panelHeight = 1.12,
  viewOffset = 0.28,
  backgroundColor,
  ariaLabel = "Water reflection carousel",
  interactive = true,
}: WaterReflectionCarouselProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const cursorArrowRef = useRef<SVGSVGElement>(null);
  const runtimeRef = useRef<Runtime | null>(null);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(
    theme === "light" ? "light" : "dark",
  );
  const visibleItems = useMemo(() => items.slice(0, 12), [items]);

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

  const isDark = resolvedTheme === "dark";

  const settingsRef = useRef({
    autoRotate,
    autoRotateSpeed,
    pauseOnHover,
    dragRotation,
    wheelRotation,
    interactive,
    reflectionStrength,
    lens,
    titleSize,
    viewOffset,
  });

  settingsRef.current = {
    autoRotate,
    autoRotateSpeed,
    pauseOnHover,
    dragRotation,
    wheelRotation,
    interactive,
    reflectionStrength,
    lens,
    titleSize,
    viewOffset,
  };

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const count = panelCount(visibleItems.length);
    if (count === 0) return;

    const height = Math.max(panelHeight, 0.2);
    const slot = TAU / count;
    const arc = Math.max(slot * 0.65, slot - 0.005);
    const panelArcWidth = arc * BASE_RADIUS;
    const panelAspect = panelArcWidth / height;
    const waterTop = -height / 2 - REFLECTION_GAP;
    const fontFamily =
      window.getComputedStyle(stage).fontFamily ||
      '"Inter Display", "Geist", system-ui, sans-serif';

    const renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = NoToneMapping;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new Scene();
    scene.background = null;
    const camera = new PerspectiveCamera(CAMERA_FOV, 1, 0.05, 80);
    const ring = new Group();
    scene.add(ring);

    const supportsFloat =
      renderer.extensions.has("EXT_color_buffer_float") ||
      renderer.extensions.has("EXT_color_buffer_half_float");
    const simType = supportsFloat ? HalfFloatType : UnsignedByteType;
    const simEncode = supportsFloat ? 1 : 4;
    const simBias = supportsFloat ? 0 : 0.5;

    const fallbackTexture = createFallbackTexture(isDark);
    const geometry = createPanelGeometry(BASE_RADIUS, height, arc);
    const loader = new TextureLoader();
    loader.setCrossOrigin("anonymous");

    const titleTextures = visibleItems.map((item) =>
      createTitleTexture(item, panelAspect, titleSize, fontFamily),
    );
    const imageTextures: Array<Texture | null> = visibleItems.map(() => null);
    const panels: PanelEntry[] = [];
    const panelMeshes: Object3D[] = [];

    const sharedPointer = { value: new Vector2() };
    const sharedTime = { value: 0 };

    const baseUniforms = () => ({
      uMedia: { value: fallbackTexture as Texture },
      uTitle: { value: fallbackTexture as Texture },
      uImageAspect: { value: panelAspect },
      uPanelAspect: { value: panelAspect },
      uHover: { value: 0 },
      uPointer: sharedPointer,
      uTime: sharedTime,
    });

    for (let panelIndex = 0; panelIndex < count; panelIndex += 1) {
      const itemIndex = panelIndex % visibleItems.length;

      const material = new ShaderMaterial({
        uniforms: {
          ...baseUniforms(),
          uTitle: { value: titleTextures[itemIndex]! },
        },
        vertexShader: panelVertexShader,
        fragmentShader: panelFragmentShader,
        side: DoubleSide,
        transparent: true,
        depthTest: true,
        depthWrite: true,
      });

      const mesh = new Mesh(geometry, material);
      mesh.rotation.y = panelIndex * slot;
      mesh.userData.panelIndex = panelIndex;
      mesh.userData.itemIndex = itemIndex;
      mesh.userData.kind = "panel";
      ring.add(mesh);
      panelMeshes.push(mesh);
      panels.push({ itemIndex, panelIndex, material });
    }

    const waterGeometry = reflection
      ? new PlaneGeometry(WATER_SIZE, WATER_SIZE, 1, 1)
      : null;
    const waterMaterial = reflection
      ? new ShaderMaterial({
          uniforms: {
            uReflection: { value: null as Texture | null },
            uRipple: { value: null as Texture | null },
            uResolution: { value: new Vector2(1, 1) },
            uTime: sharedTime,
            uOpacity: { value: reflectionStrength },
            uRippleStrength: { value: 4.2 },
            uDistortion: { value: 0.011 },
            uEncode: { value: simEncode },
            uBias: { value: simBias },
          },
          vertexShader: waterVertexShader,
          fragmentShader: waterFragmentShader,
          transparent: true,
          depthTest: true,
          depthWrite: false,
          side: DoubleSide,
        })
      : null;
    const water =
      reflection && waterGeometry && waterMaterial
        ? new Mesh(waterGeometry, waterMaterial)
        : null;
    if (water) {
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, waterTop, BASE_RADIUS);
      water.userData.kind = "water";
      water.renderOrder = 2;
      scene.add(water);
    }

    const mirrorCamera = reflection
      ? new PerspectiveCamera(CAMERA_FOV, 1, 0.05, 80)
      : null;
    const reflectionTarget = reflection
      ? new WebGLRenderTarget(1, 1, {
          minFilter: LinearFilter,
          magFilter: LinearFilter,
          depthBuffer: true,
          stencilBuffer: false,
        })
      : null;
    if (reflectionTarget) {
      reflectionTarget.texture.colorSpace = SRGBColorSpace;
    }

    let simMaterial: ShaderMaterial | null = null;
    let simScene: Scene | null = null;
    let simCamera: OrthographicCamera | null = null;
    let simTargets: [WebGLRenderTarget, WebGLRenderTarget] | null = null;
    if (reflection) {
      simMaterial = new ShaderMaterial({
        uniforms: {
          uPrev: { value: null as Texture | null },
          uTexel: { value: new Vector2(1 / RIPPLE_SIM_SIZE, 1 / RIPPLE_SIM_SIZE) },
          uDamping: { value: 0.986 },
          uWaveSpeed: { value: 0.26 },
          uImpulse: { value: new Vector4() },
          uImpulseStrength: { value: 0 },
          uImpulseRadius: { value: 0.03 },
          uEncode: { value: simEncode },
          uBias: { value: simBias },
        },
        vertexShader: simVertexShader,
        fragmentShader: simFragmentShader,
        depthTest: false,
        depthWrite: false,
      });
      simScene = new Scene();
      simCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const simQuad = new Mesh(new PlaneGeometry(2, 2), simMaterial);
      simQuad.frustumCulled = false;
      simScene.add(simQuad);
      const createSimTarget = () =>
        new WebGLRenderTarget(RIPPLE_SIM_SIZE, RIPPLE_SIM_SIZE, {
          type: simType,
          format: RGBAFormat,
          minFilter: LinearFilter,
          magFilter: LinearFilter,
          depthBuffer: false,
          stencilBuffer: false,
          wrapS: ClampToEdgeWrapping,
          wrapT: ClampToEdgeWrapping,
        });
      simTargets = [createSimTarget(), createSimTarget()];

      const biasChannel = Math.round(simBias * 255);
      renderer.setClearColor((biasChannel << 16) | (biasChannel << 8) | biasChannel, 1);
      for (const target of simTargets) {
        renderer.setRenderTarget(target);
        renderer.clear();
      }
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 0);

      if (waterMaterial) {
        waterMaterial.uniforms.uRipple!.value = simTargets[0].texture;
      }
    }

    const runtime: Runtime = {
      renderer,
      scene,
      camera,
      ring,
      water,
      waterMaterial,
      mirrorCamera,
      reflectionTarget,
      simMaterial,
      simTargets,
      panelMeshes,
      panels,
      titleTextures,
      imageTextures,
      fallbackTexture,
      targetPosition: initialSlide,
      displayPosition: initialSlide,
      velocity: 0,
      momentum: false,
      dragging: false,
      focused: false,
      visible: true,
      reducedMotion: false,
      hoveredPanel: null,
      hoverKind: null,
      pointer: new Vector2(),
      smoothing: 8.5,
      disposed: false,
      setSlide: () => undefined,
    };

    let imagesRequested = false;

    const ensureImages = () => {
      if (imagesRequested) return;
      imagesRequested = true;
      visibleItems.forEach((item, itemIndex) => {
        loader
          .loadAsync(item.src)
          .then((texture) => {
            if (runtime.disposed) {
              texture.dispose();
              return;
            }
            applyImageSettings(texture, renderer);
            imageTextures[itemIndex] = texture;
            panels.forEach((panel) => {
              if (panel.itemIndex !== itemIndex) return;
              const media = imageTextures[itemIndex]!;
              panel.material.uniforms.uMedia!.value = media;
              panel.material.uniforms.uImageAspect!.value = imageAspect(media);
            });
          })
          .catch(() => undefined);
      });
    };

    ensureImages();

    const resize = () => {
      const width = Math.max(stage.clientWidth, 1);
      const heightPx = Math.max(stage.clientHeight, 1);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, heightPx, false);

      const galleryWidth = Math.min(
        width * GALLERY_WIDTH_RATIO,
        heightPx * GALLERY_WIDTH_BY_HEIGHT,
      );
      const tanHalfFov = Math.tan((CAMERA_FOV * Math.PI) / 360);
      const halfWidth = panelArcWidth / 2;
      const halfHeight = height / 2;
      const projectedPoint = new Vector3();

      const frontExtent = () => {
        let min = Number.POSITIVE_INFINITY;
        let max = Number.NEGATIVE_INFINITY;
        const front = runtime.displayPosition;
        for (let panelIndex = 0; panelIndex < count; panelIndex += 1) {
          let angle = panelIndex * slot - front * slot;
          angle = ((angle + Math.PI) % TAU + TAU) % TAU - Math.PI;
          if (Math.abs(angle) > slot * 1.7) continue;
          const sin = Math.sin(angle);
          const cos = Math.cos(angle);
          for (const side of [-halfWidth, halfWidth]) {
            for (const vertical of [-halfHeight, halfHeight]) {
              projectedPoint
                .set(
                  BASE_RADIUS * sin + cos * side,
                  vertical,
                  BASE_RADIUS * cos - sin * side,
                )
                .project(camera);
              if (projectedPoint.z < -1 || projectedPoint.z > 1) continue;
              min = Math.min(min, projectedPoint.x);
              max = Math.max(max, projectedPoint.x);
            }
          }
        }
        return max > min ? ((max - min) / 2) * width : 0;
      };

      camera.aspect = width / heightPx;
      camera.fov = CAMERA_FOV;
      let distance = clamp(heightPx / (2 * tanHalfFov * 2.2), 1.2, 40);
      for (let iteration = 0; iteration < 4; iteration += 1) {
        camera.position.set(0, viewOffset, BASE_RADIUS + distance);
        camera.lookAt(0, LOOK_AT_Y, BASE_RADIUS);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        const extent = frontExtent();
        if (extent <= 0) break;
        const next = clamp(
          distance * (extent / Math.max(galleryWidth, 1)),
          1.2,
          60,
        );
        if (Math.abs(next - distance) < 0.01) {
          distance = next;
          break;
        }
        distance = next;
      }
      camera.position.set(0, viewOffset, BASE_RADIUS + distance);
      camera.lookAt(0, LOOK_AT_Y, BASE_RADIUS);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      if (mirrorCamera) {
        mirrorCamera.aspect = camera.aspect;
        mirrorCamera.fov = camera.fov;
        mirrorCamera.near = camera.near;
        mirrorCamera.far = camera.far;
        mirrorCamera.updateProjectionMatrix();
      }

      if (reflectionTarget) {
        const targetWidth = Math.max(1, Math.floor(width * dpr * 0.5));
        const targetHeight = Math.max(1, Math.floor(heightPx * dpr * 0.5));
        reflectionTarget.setSize(targetWidth, targetHeight);
      }
      if (waterMaterial) {
        waterMaterial.uniforms.uResolution!.value.set(width * dpr, heightPx * dpr);
      }
    };
    resize();

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(stage);

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      runtime.reducedMotion = motionQuery.matches;
    };
    syncMotion();
    motionQuery.addEventListener("change", syncMotion);

    const cursorQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    let cursorFine = cursorQuery.matches;
    const syncCursorMedia = () => {
      cursorFine = cursorQuery.matches;
    };
    cursorQuery.addEventListener("change", syncCursorMedia);

    runtime.setSlide = (index: number) => {
      runtime.targetPosition = index;
      runtime.momentum = false;
      runtime.velocity = 0;
    };
    runtimeRef.current = runtime;

    const raycaster = new Raycaster();
    const pointerNdc = new Vector2();
    const hoverTargets: Object3D[] = water
      ? [...panelMeshes, water]
      : panelMeshes;

    type StageHit =
      | {
          kind: "panel";
          panelIndex: number;
          item: WaterReflectionCarouselItem;
        }
      | { kind: "water"; uv: Vector2 };

    const intersectAt = (clientX: number, clientY: number): StageHit | null => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointerNdc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hoverTargets, false);
      const hit = hits[0];
      if (!hit) return null;
      const kind = hit.object.userData.kind as "panel" | "water" | undefined;
      if (kind === "water") {
        const uv = hit.uv;
        return {
          kind: "water",
          uv: uv ? new Vector2(uv.x, uv.y) : new Vector2(0.5, 0.5),
        };
      }
      const panelIndex = hit.object.userData.panelIndex as number | undefined;
      const itemIndex = hit.object.userData.itemIndex as number | undefined;
      if (typeof panelIndex !== "number" || typeof itemIndex !== "number") {
        return null;
      }
      return {
        kind: "panel",
        panelIndex,
        item: visibleItems[itemIndex]!,
      };
    };

    const pointerPx = new Vector2();
    const cursorPx = new Vector2();
    let hasPointer = false;
    let cursorOpacity = 0;
    let arrowOpacity = 0;

    const lastWater = new Vector2();
    let hasLastWater = false;
    const impulse = { ax: 0, ay: 0, bx: 0, by: 0, strength: 0, active: false };

    let activePointerId: number | null = null;
    let lastX = 0;
    let lastMoveTime = performance.now();
    let startX = 0;
    let startTime = 0;
    let moved = 0;

    const handlePointerDown = (event: PointerEvent) => {
      if (!settingsRef.current.interactive || event.button !== 0) return;
      if (!settingsRef.current.dragRotation || activePointerId !== null) return;
      event.preventDefault();
      activePointerId = event.pointerId;
      runtime.dragging = true;
      runtime.momentum = false;
      runtime.velocity = 0;
      runtime.hoveredPanel = null;
      runtime.hoverKind = null;
      hasLastWater = false;
      lastX = event.clientX;
      startX = event.clientX;
      startTime = performance.now();
      lastMoveTime = startTime;
      moved = 0;
      canvas.setPointerCapture(event.pointerId);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!settingsRef.current.interactive) return;

      const rect = canvas.getBoundingClientRect();
      pointerPx.set(event.clientX - rect.left, event.clientY - rect.top);
      hasPointer = true;

      if (runtime.dragging && event.pointerId === activePointerId) {
        const now = performance.now();
        const deltaX = event.clientX - lastX;
        const deltaTime = Math.max((now - lastMoveTime) / 1000, 1 / 240);
        lastX = event.clientX;
        lastMoveTime = now;
        moved = Math.max(moved, Math.abs(event.clientX - startX));
        const movedPanels = -(deltaX / Math.max(rect.width, 1)) * 4.5;
        runtime.targetPosition += movedPanels;
        runtime.velocity = clamp(
          runtime.velocity * 0.7 + (movedPanels / deltaTime) * 0.3,
          -16,
          16,
        );
        return;
      }

      const hit = intersectAt(event.clientX, event.clientY);
      runtime.hoveredPanel = hit?.kind === "panel" ? hit.panelIndex : null;
      runtime.hoverKind = hit?.kind ?? null;
      runtime.pointer.set(
        ((event.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1,
        -((event.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1,
      );

      if (hit?.kind === "water" && !runtime.reducedMotion) {
        if (!hasLastWater) {
          lastWater.copy(hit.uv);
          hasLastWater = true;
        } else {
          const distance = Math.hypot(
            hit.uv.x - lastWater.x,
            hit.uv.y - lastWater.y,
          );
          if (distance > 1e-4) {
            if (!impulse.active) {
              impulse.ax = lastWater.x;
              impulse.ay = lastWater.y;
              impulse.active = true;
            }
            impulse.bx = hit.uv.x;
            impulse.by = hit.uv.y;
            impulse.strength = Math.max(
              impulse.strength,
              clamp(0.03 + distance * 3.2, 0.03, 0.2),
            );
          }
          lastWater.copy(hit.uv);
        }
      } else {
        hasLastWater = false;
      }
    };

    const finishPointer = (event: PointerEvent, cancelled: boolean) => {
      if (activePointerId === null || event.pointerId !== activePointerId) return;
      if (canvas.hasPointerCapture(activePointerId)) {
        canvas.releasePointerCapture(activePointerId);
      }
      activePointerId = null;
      runtime.dragging = false;
      const isClick =
        !cancelled && moved < 6 && performance.now() - startTime < 350;
      if (isClick) {
        const hit = intersectAt(event.clientX, event.clientY);
        if (hit?.kind === "panel" && hit.item.href) {
          if (hit.item.newTab) {
            window.open(hit.item.href, "_blank", "noopener,noreferrer");
          } else {
            window.location.href = hit.item.href;
          }
        }
      } else if (Math.abs(runtime.velocity) > 1e-4) {
        runtime.momentum = true;
      } else {
        runtime.velocity = 0;
      }
    };

    const handlePointerUp = (event: PointerEvent) => finishPointer(event, false);
    const handlePointerCancel = (event: PointerEvent) => finishPointer(event, true);

    const handlePointerLeave = () => {
      if (runtime.dragging) return;
      runtime.hoveredPanel = null;
      runtime.hoverKind = null;
      hasLastWater = false;
      hasPointer = false;
      runtime.pointer.set(0, 0);
    };

    const handleWheel = (event: WheelEvent) => {
      if (!settingsRef.current.interactive || !settingsRef.current.wheelRotation) {
        return;
      }
      if (event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      const delta = clamp(event.deltaY, -240, 240);
      runtime.targetPosition += delta * 0.0022;
      runtime.momentum = false;
      runtime.velocity = 0;
    };

    if (settingsRef.current.interactive) {
      canvas.addEventListener("pointerdown", handlePointerDown);
      canvas.addEventListener("pointermove", handlePointerMove);
      canvas.addEventListener("pointerup", handlePointerUp);
      canvas.addEventListener("pointercancel", handlePointerCancel);
      canvas.addEventListener("pointerleave", handlePointerLeave);
      canvas.addEventListener("wheel", handleWheel, { passive: false });
    }

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        runtime.visible = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(stage);

    const handleVisibilityChange = () => {
      if (document.hidden) {
        runtime.visible = false;
      } else {
        const rect = stage.getBoundingClientRect();
        runtime.visible =
          rect.bottom > 0 &&
          rect.right > 0 &&
          rect.top < window.innerHeight &&
          rect.left < window.innerWidth;
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      runtime.visible = false;
    };
    const handleContextRestored = () => {
      runtime.visible = true;
    };
    canvas.addEventListener("webglcontextlost", handleContextLost, false);
    canvas.addEventListener("webglcontextrestored", handleContextRestored, false);

    let frameId = 0;
    let lastTime = performance.now();
    let simCurrent = 0;
    let simAccumulator = 0;

    const stepSimulation = (withImpulse: boolean) => {
      if (!simMaterial || !simScene || !simCamera || !simTargets) return;
      simMaterial.uniforms.uPrev!.value = simTargets[simCurrent]!.texture;
      if (withImpulse && impulse.active) {
        (simMaterial.uniforms.uImpulse!.value as Vector4).set(
          impulse.ax,
          impulse.ay,
          impulse.bx,
          impulse.by,
        );
        simMaterial.uniforms.uImpulseStrength!.value = impulse.strength;
      } else {
        simMaterial.uniforms.uImpulseStrength!.value = 0;
      }
      renderer.setRenderTarget(simTargets[1 - simCurrent]!);
      renderer.render(simScene, simCamera);
      renderer.setRenderTarget(null);
      simCurrent = 1 - simCurrent;
      if (waterMaterial) {
        waterMaterial.uniforms.uRipple!.value = simTargets[simCurrent]!.texture;
      }
    };

    const mirrorTarget = new Vector3();
    const cameraDirection = new Vector3();

    const frame = (now: number) => {
      frameId = requestAnimationFrame(frame);

      if (!runtime.visible || document.hidden) {
        lastTime = now;
        return;
      }

      const delta = clamp((now - lastTime) / 1000, 0, 0.05);
      lastTime = now;
      const settings = settingsRef.current;
      sharedTime.value = now / 1000;

      if (runtime.dragging) {
        runtime.smoothing += (16 - runtime.smoothing) * (1 - Math.exp(-delta * 12));
      } else {
        runtime.smoothing += (8.5 - runtime.smoothing) * (1 - Math.exp(-delta * 12));
      }

      if (!runtime.dragging && runtime.momentum) {
        runtime.targetPosition += runtime.velocity * delta;
        runtime.velocity *= Math.pow(0.94, delta * 60);
        if (Math.abs(runtime.velocity) < 1e-4) {
          runtime.velocity = 0;
          runtime.momentum = false;
        }
      } else if (
        settings.autoRotate &&
        !runtime.reducedMotion &&
        !runtime.focused &&
        !(settings.pauseOnHover && runtime.hoveredPanel !== null)
      ) {
        runtime.targetPosition += settings.autoRotateSpeed * delta;
      }

      const ease = 1 - Math.exp(-delta * runtime.smoothing);
      runtime.displayPosition +=
        (runtime.targetPosition - runtime.displayPosition) * ease;
      ring.rotation.y = -runtime.displayPosition * slot;

      sharedPointer.value.copy(runtime.pointer);

      panels.forEach((panel) => {
        const target = panel.panelIndex === runtime.hoveredPanel ? 1 : 0;
        const current = panel.material.uniforms.uHover!.value as number;
        const tau = target > current ? 0.16 : 0.26;
        panel.material.uniforms.uHover!.value =
          current + (target - current) * (1 - Math.exp(-delta / tau));
      });

      if (simMaterial && simTargets && waterMaterial) {
        const impulsePending = impulse.active;
        simAccumulator += delta;
        let steps = 0;
        while (simAccumulator >= SIM_STEP && steps < 2) {
          stepSimulation(impulsePending && steps === 0);
          if (impulsePending) impulse.active = false;
          simAccumulator -= SIM_STEP;
          steps += 1;
        }
        if (steps === 0 && impulsePending) {
          simAccumulator = Math.min(simAccumulator, SIM_STEP);
        }
        if (steps === 2) simAccumulator = 0;
        if (impulse.active && steps > 0) impulse.active = false;
        if (!impulse.active) impulse.strength = 0;
      }

      if (reflectionTarget && mirrorCamera && water) {
        cameraDirection.set(0, 0, -1).applyQuaternion(camera.quaternion);
        mirrorCamera.position.set(
          camera.position.x,
          2 * waterTop - camera.position.y,
          camera.position.z,
        );
        mirrorCamera.up.set(0, -1, 0);
        mirrorTarget.set(
          mirrorCamera.position.x + cameraDirection.x,
          mirrorCamera.position.y - cameraDirection.y,
          mirrorCamera.position.z + cameraDirection.z,
        );
        mirrorCamera.lookAt(mirrorTarget);

        water.visible = false;
        renderer.setRenderTarget(reflectionTarget);
        renderer.clear();
        renderer.render(scene, mirrorCamera);
        renderer.setRenderTarget(null);
        water.visible = true;
        waterMaterial!.uniforms.uReflection!.value = reflectionTarget.texture;
      }

      if (cursorFine && settings.lens) {
        canvas.style.cursor = runtime.dragging ? "grabbing" : "none";
      } else {
        canvas.style.cursor = runtime.dragging
          ? "grabbing"
          : runtime.hoveredPanel !== null
            ? "grab"
            : "default";
      }

      if (cursorFine && cursorRef.current) {
        const targetOpacity = hasPointer ? (runtime.dragging ? 0.45 : 1) : 0;
        cursorOpacity +=
          (targetOpacity - cursorOpacity) * (1 - Math.exp(-delta * 16));
        cursorPx.x += (pointerPx.x - cursorPx.x) * (1 - Math.exp(-delta * 26));
        cursorPx.y += (pointerPx.y - cursorPx.y) * (1 - Math.exp(-delta * 26));
        cursorRef.current.style.opacity = cursorOpacity.toFixed(3);
        cursorRef.current.style.transform = `translate3d(${cursorPx.x.toFixed(
          1,
        )}px, ${cursorPx.y.toFixed(1)}px, 0)`;
        const arrowTarget = runtime.hoveredPanel !== null ? 1 : 0;
        arrowOpacity +=
          (arrowTarget - arrowOpacity) * (1 - Math.exp(-delta * 18));
        if (cursorArrowRef.current) {
          cursorArrowRef.current.style.opacity = arrowOpacity.toFixed(3);
        }
      }

      renderer.render(scene, camera);
    };
    frameId = requestAnimationFrame(frame);

    return () => {
      runtime.disposed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      motionQuery.removeEventListener("change", syncMotion);
      cursorQuery.removeEventListener("change", syncCursorMedia);
      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerup", handlePointerUp);
      canvas.removeEventListener("pointercancel", handlePointerCancel);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("wheel", handleWheel);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored);

      imageTextures.forEach((texture) => texture?.dispose());
      titleTextures.forEach((texture) => texture.dispose());
      fallbackTexture.dispose();
      geometry.dispose();
      waterGeometry?.dispose();
      waterMaterial?.dispose();
      simMaterial?.dispose();
      panels.forEach((panel) => panel.material.dispose());
      reflectionTarget?.dispose();
      simTargets?.[0]?.dispose();
      simTargets?.[1]?.dispose();
      renderer.dispose();
      runtimeRef.current = null;
    };
  }, [
    visibleItems,
    panelHeight,
    titleSize,
    reflection,
    initialSlide,
    isDark,
    reflectionStrength,
    viewOffset,
    interactive,
  ]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!keyboardNavigation || !interactive) return;
    const runtime = runtimeRef.current;
    if (!runtime) return;
    let direction = 0;
    if (event.key === "ArrowRight") direction = 1;
    else if (event.key === "ArrowLeft") direction = -1;
    else if (event.key === "Home") {
      runtime.setSlide(0);
      event.preventDefault();
      return;
    } else if (event.key === "End") {
      runtime.setSlide(Math.max(visibleItems.length - 1, 0));
      event.preventDefault();
      return;
    } else {
      return;
    }
    event.preventDefault();
    runtime.targetPosition += direction;
    runtime.momentum = false;
    runtime.velocity = 0;
  };

  const hiddenStyle: CSSProperties = {
    position: "absolute",
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: "hidden",
    clip: "rect(0, 0, 0, 0)",
    whiteSpace: "nowrap",
    border: 0,
  };

  return (
    <div
      ref={stageRef}
      className={cn(
        "relative isolate h-full w-full overflow-hidden text-foreground",
        className,
      )}
      style={{ backgroundColor: backgroundColor ?? "var(--background)" }}
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={handleKeyDown}
      onFocus={() => {
        const runtime = runtimeRef.current;
        if (runtime) runtime.focused = true;
      }}
      onBlur={() => {
        const runtime = runtimeRef.current;
        if (runtime) runtime.focused = false;
      }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 z-10 block h-full w-full transition-opacity duration-500"
        style={{
          touchAction: interactive ? "none" : "auto",
          cursor: interactive ? "grab" : "default",
          pointerEvents: interactive ? "auto" : "none",
        }}
      />
      <div
        ref={cursorRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-20"
        style={{ opacity: 0, willChange: "transform, opacity" }}
      >
        <div
          className="flex items-center justify-center rounded-full border"
          style={{
            width: 34,
            height: 34,
            marginLeft: -17,
            marginTop: -17,
            borderColor: "rgba(255, 255, 255, 0.72)",
            backgroundColor: "rgba(255, 255, 255, 0.07)",
          }}
        >
          <svg
            ref={cursorArrowRef}
            width="13"
            height="13"
            viewBox="0 0 12 12"
            fill="none"
            style={{ opacity: 0 }}
          >
            <path
              d="M3 9L9 3M4.2 3H9V7.8"
              stroke="white"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
      <ul style={hiddenStyle}>
        {visibleItems.map((item, index) => (
          <li key={`${item.src}-${index}`}>
            {item.href ? (
              <a
                href={item.href}
                target={item.newTab ? "_blank" : undefined}
                rel={item.newTab ? "noopener noreferrer" : undefined}
              >
                {item.title}
              </a>
            ) : (
              item.title
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
