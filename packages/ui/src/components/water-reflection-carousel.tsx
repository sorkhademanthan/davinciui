"use client";

import { cn } from "@workspace/ui/lib/utils";
import {
  CanvasTexture,
  DoubleSide,
  Group,
  LinearFilter,
  Mesh,
  NoToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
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
  /** Show the glass lens over the hovered panel. */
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
const GALLERY_WIDTH_RATIO = 0.86;
const GALLERY_WIDTH_BY_HEIGHT = 1.65;
const LOOK_AT_Y = -0.34;
const CAMERA_FOV = 60;
const FALLBACK_SIZE = 96;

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

const vertexShader = `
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

const fragmentShader = `
  uniform sampler2D uMedia;
  uniform sampler2D uTitle;
  uniform float uImageAspect;
  uniform float uPanelAspect;
  uniform float uIsReflection;
  uniform float uReflectionStrength;
  uniform float uTitleOpacity;
  uniform float uTime;
  uniform vec2 uPointer;
  uniform vec3 uReflectionTint;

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

    if (uIsReflection < 0.5) {
      uv += uPointer * vec2(0.006, 0.004) * (1.0 - clamp(abs(vFacing), 0.0, 1.0));
    }

    vec4 texel;
    if (uIsReflection > 0.5) {
      float depth = vUv.y;
      uv.x += sin(vUv.y * 17.0 + uTime * 1.3 + vUv.y * 7.0) * 0.0055 * (0.25 + depth);
      uv.y += sin(vUv.x * 11.0 + uTime * 0.8) * 0.0022 * depth;
      vec2 blur = vec2(0.0, 0.006 + depth * 0.006);
      texel = texture2D(uMedia, uv) * 0.42;
      texel += texture2D(uMedia, uv + blur) * 0.29;
      texel += texture2D(uMedia, uv - blur) * 0.29;
    } else {
      texel = texture2D(uMedia, uv);
    }

    vec3 color = texel.rgb;
    float facing = clamp(abs(vFacing), 0.0, 1.0);
    color *= mix(0.58, 1.0, pow(facing, 0.45));

    vec4 title = texture2D(uTitle, vUv);
    color = mix(color, title.rgb, title.a * uTitleOpacity);

    if (uIsReflection > 0.5) {
      color = mix(uReflectionTint, color, 0.76);
    }

    float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float alpha = smoothstep(0.0, 0.0016, edge);
    if (uIsReflection > 0.5) {
      alpha *= uReflectionStrength * pow(1.0 - vUv.y, 2.6);
    }
    if (!gl_FrontFacing && uIsReflection < 0.5) {
      color *= 0.055;
    }

    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

const lensVertexShader = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const lensFragmentShader = `
  uniform sampler2D uScene;
  uniform vec2 uResolution;
  uniform float uOpacity;

  varying vec2 vUv;

  void main() {
    vec2 point = vUv * 2.0 - 1.0;
    float radiusSquared = dot(point, point);
    if (radiusSquared > 1.0) discard;

    float depth = sqrt(max(0.0, 1.0 - radiusSquared));
    vec2 screenUv = gl_FragCoord.xy / uResolution;
    vec2 offset = point * (0.014 + 0.018 * (1.0 - radiusSquared));

    vec3 color;
    color.r = texture2D(uScene, screenUv + offset * 1.06).r;
    color.g = texture2D(uScene, screenUv + offset).g;
    color.b = texture2D(uScene, screenUv + offset * 0.94).b;

    float fresnel = pow(1.0 - depth, 2.2);
    color = mix(color, vec3(0.92), fresnel * 0.32);
    color = mix(color, vec3(1.0), smoothstep(0.94, 1.0, radiusSquared) * 0.28);

    gl_FragColor = vec4(color, uOpacity);
    #include <colorspace_fragment>
  }
`;

interface PanelEntry {
  itemIndex: number;
  panelIndex: number;
  material: ShaderMaterial;
  reflectionMaterial: ShaderMaterial | null;
}

interface Runtime {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  ring: Group;
  reflection: Group | null;
  lens: Mesh;
  lensMaterial: ShaderMaterial;
  renderTarget: WebGLRenderTarget;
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
  hoverPoint: Vector3 | null;
  hoverNormal: Vector3 | null;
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
    const reflectionGroup = reflection ? new Group() : null;
    scene.add(ring);
    if (reflectionGroup) {
      reflectionGroup.scale.y = -1;
      reflectionGroup.position.y = -height - REFLECTION_GAP;
      scene.add(reflectionGroup);
    }

    const fallbackTexture = createFallbackTexture(isDark);
    const geometry = createPanelGeometry(BASE_RADIUS, height, arc);
    const reflectionGeometry = reflection ? createPanelGeometry(BASE_RADIUS, height, arc) : null;
    const loader = new TextureLoader();
    loader.setCrossOrigin("anonymous");

    const titleTextures = visibleItems.map((item) =>
      createTitleTexture(item, panelAspect, titleSize, fontFamily),
    );
    const imageTextures: Array<Texture | null> = visibleItems.map(() => null);
    const panels: PanelEntry[] = [];
    const panelMeshes: Object3D[] = [];

    const baseUniforms = (reflectionMaterial: boolean) => ({
      uMedia: { value: fallbackTexture as Texture },
      uTitle: { value: fallbackTexture as Texture },
      uImageAspect: { value: panelAspect },
      uPanelAspect: { value: panelAspect },
      uIsReflection: { value: reflectionMaterial ? 1 : 0 },
      uReflectionStrength: { value: reflectionStrength },
      uTitleOpacity: { value: 1 },
      uTime: { value: 0 },
      uPointer: { value: new Vector2() },
      uReflectionTint: {
        value: isDark
          ? new Vector3(0.039, 0.039, 0.039)
          : new Vector3(1, 1, 1),
      },
    });

    for (let panelIndex = 0; panelIndex < count; panelIndex += 1) {
      const itemIndex = panelIndex % visibleItems.length;

      const material = new ShaderMaterial({
        uniforms: {
          ...baseUniforms(false),
          uTitle: { value: titleTextures[itemIndex]! },
        },
        vertexShader,
        fragmentShader,
        side: DoubleSide,
        transparent: true,
        depthTest: true,
        depthWrite: true,
      });

      const mesh = new Mesh(geometry, material);
      mesh.rotation.y = panelIndex * slot;
      mesh.userData.panelIndex = panelIndex;
      mesh.userData.itemIndex = itemIndex;
      ring.add(mesh);
      panelMeshes.push(mesh);

      let reflectionMaterial: ShaderMaterial | null = null;
      if (reflectionGroup && reflectionGeometry) {
        reflectionMaterial = new ShaderMaterial({
          uniforms: {
            ...baseUniforms(true),
            uTitle: { value: titleTextures[itemIndex]! },
          },
          vertexShader,
          fragmentShader,
          side: DoubleSide,
          transparent: true,
          depthTest: true,
          depthWrite: false,
        });
        const reflectionMesh = new Mesh(reflectionGeometry, reflectionMaterial);
        reflectionMesh.rotation.y = panelIndex * slot;
        reflectionGroup.add(reflectionMesh);
      }

      panels.push({ itemIndex, panelIndex, material, reflectionMaterial });
    }

    const lensMaterial = new ShaderMaterial({
      uniforms: {
        uScene: { value: null as Texture | null },
        uResolution: { value: new Vector2(1, 1) },
        uOpacity: { value: 0 },
      },
      vertexShader: lensVertexShader,
      fragmentShader: lensFragmentShader,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
    });
    const lens = new Mesh(new PlaneGeometry(1, 1), lensMaterial);
    lens.visible = false;
    lens.renderOrder = 20;
    scene.add(lens);

    const renderTarget = new WebGLRenderTarget(1, 1, {
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });
    lensMaterial.uniforms.uScene!.value = renderTarget.texture;

    const applyMedia = () => {
      panels.forEach((panel) => {
        const image = imageTextures[panel.itemIndex];
        const media = image ?? fallbackTexture;
        const aspect =
          media === fallbackTexture ? panelAspect : imageAspect(media);
        panel.material.uniforms.uMedia!.value = media;
        panel.material.uniforms.uImageAspect!.value = aspect;
        if (panel.reflectionMaterial) {
          panel.reflectionMaterial.uniforms.uMedia!.value = media;
          panel.reflectionMaterial.uniforms.uImageAspect!.value = aspect;
        }
      });
    };

    const runtime: Runtime = {
      renderer,
      scene,
      camera,
      ring,
      reflection: reflectionGroup,
      lens,
      lensMaterial,
      renderTarget,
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
      hoverPoint: null,
      hoverNormal: null,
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
            applyMedia();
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

      const targetWidth = Math.max(1, Math.floor(width * dpr * 0.5));
      const targetHeight = Math.max(1, Math.floor(heightPx * dpr * 0.5));
      renderTarget.setSize(targetWidth, targetHeight);
      lensMaterial.uniforms.uResolution!.value.set(width * dpr, heightPx * dpr);
      panels.forEach((panel) => {
        panel.material.uniforms.uTitleOpacity!.value = 1;
        if (panel.reflectionMaterial) {
          panel.reflectionMaterial.uniforms.uTitleOpacity!.value = 1;
        }
      });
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

    runtime.setSlide = (index: number) => {
      runtime.targetPosition = index;
      runtime.momentum = false;
      runtime.velocity = 0;
    };
    runtimeRef.current = runtime;

    const raycaster = new Raycaster();
    const pointerNdc = new Vector2();
    const intersectAt = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointerNdc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(panelMeshes, false);
      const hit = hits[0];
      if (!hit) return null;
      const panelIndex = hit.object.userData.panelIndex as number | undefined;
      const itemIndex = hit.object.userData.itemIndex as number | undefined;
      if (typeof panelIndex !== "number" || typeof itemIndex !== "number") {
        return null;
      }
      return {
        panelIndex,
        item: visibleItems[itemIndex]!,
        point: hit.point.clone(),
        normal: hit.face
          ? hit.face.normal
              .clone()
              .transformDirection(hit.object.matrixWorld)
              .normalize()
          : new Vector3(0, 0, 1),
      };
    };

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
      lastX = event.clientX;
      startX = event.clientX;
      startTime = performance.now();
      lastMoveTime = startTime;
      moved = 0;
      canvas.style.cursor = "grabbing";
      canvas.setPointerCapture(event.pointerId);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!settingsRef.current.interactive) return;

      if (runtime.dragging && event.pointerId === activePointerId) {
        const now = performance.now();
        const deltaX = event.clientX - lastX;
        const deltaTime = Math.max((now - lastMoveTime) / 1000, 1 / 240);
        lastX = event.clientX;
        lastMoveTime = now;
        moved = Math.max(moved, Math.abs(event.clientX - startX));
        const rect = canvas.getBoundingClientRect();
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
      runtime.hoveredPanel = hit ? hit.panelIndex : null;
      runtime.hoverPoint = hit ? hit.point : null;
      runtime.hoverNormal = hit ? hit.normal : null;
      const rect = canvas.getBoundingClientRect();
      runtime.pointer.set(
        ((event.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1,
        -((event.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1,
      );
      canvas.style.cursor = hit?.item.href ? "pointer" : hit ? "grab" : "default";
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
        if (hit?.item.href) {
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
      canvas.style.cursor = "grab";
    };

    const handlePointerUp = (event: PointerEvent) => finishPointer(event, false);
    const handlePointerCancel = (event: PointerEvent) => finishPointer(event, true);

    const handlePointerLeave = () => {
      if (runtime.dragging) return;
      runtime.hoveredPanel = null;
      runtime.hoverPoint = null;
      runtime.hoverNormal = null;
      runtime.pointer.set(0, 0);
      canvas.style.cursor = "grab";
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

    let frameId = 0;
    let lastTime = performance.now();
    let titleHover = -1;

    const frame = (now: number) => {
      frameId = requestAnimationFrame(frame);

      if (!runtime.visible || document.hidden) {
        lastTime = now;
        return;
      }

      const delta = clamp((now - lastTime) / 1000, 0, 0.05);
      lastTime = now;
      const settings = settingsRef.current;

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
      if (reflectionGroup) reflectionGroup.rotation.y = -runtime.displayPosition * slot;

      const hovered =
        settings.lens && !runtime.dragging ? runtime.hoveredPanel : null;
      if (hovered !== titleHover) {
        titleHover = hovered ?? -1;
      }
      panels.forEach((panel) => {
        const target = panel.panelIndex === hovered ? 0.12 : 1;
        const current = panel.material.uniforms.uTitleOpacity!.value as number;
        const next = current + (target - current) * (1 - Math.exp(-delta * 12));
        panel.material.uniforms.uTitleOpacity!.value = next;
        if (panel.reflectionMaterial) {
          panel.reflectionMaterial.uniforms.uTitleOpacity!.value = next;
        }
        panel.material.uniforms.uTime!.value = now / 1000;
        panel.material.uniforms.uPointer!.value.copy(runtime.pointer);
        if (panel.reflectionMaterial) {
          panel.reflectionMaterial.uniforms.uTime!.value = now / 1000;
          panel.reflectionMaterial.uniforms.uPointer!.value.copy(runtime.pointer);
        }
      });

      const lensActive =
        settings.lens &&
        hovered !== null &&
        runtime.hoverPoint !== null &&
        runtime.hoverNormal !== null;
      lens.visible = lensActive;
      if (lensActive && runtime.hoverPoint && runtime.hoverNormal) {
        lens.position.copy(runtime.hoverPoint).addScaledVector(runtime.hoverNormal, 0.02);
        lens.quaternion.copy(camera.quaternion);
        const lensSize = 0.34;
        lens.scale.set(lensSize, lensSize, lensSize);
        canvas.style.cursor = "none";
      } else if (!runtime.dragging) {
        canvas.style.cursor = runtime.hoveredPanel !== null ? "grab" : "default";
      }

      if (lensActive) {
        lens.visible = false;
        renderer.setRenderTarget(renderTarget);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        lens.visible = true;
      }
      lensMaterial.uniforms.uOpacity!.value = lensActive ? 1 : 0;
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
      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerup", handlePointerUp);
      canvas.removeEventListener("pointercancel", handlePointerCancel);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("wheel", handleWheel);

      imageTextures.forEach((texture) => texture?.dispose());
      titleTextures.forEach((texture) => texture.dispose());
      fallbackTexture.dispose();
      geometry.dispose();
      reflectionGeometry?.dispose();
      lens.geometry.dispose();
      lensMaterial.dispose();
      panels.forEach((panel) => {
        panel.material.dispose();
        panel.reflectionMaterial?.dispose();
      });
      renderTarget.dispose();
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
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background: isDark
            ? "radial-gradient(120% 85% at 50% 54%, rgba(30, 39, 41, 0.18) 0%, rgba(2, 3, 3, 0) 48%, rgba(0, 0, 0, 0.55) 100%)"
            : "radial-gradient(120% 85% at 50% 54%, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 52%, rgba(0, 0, 0, 0.12) 100%)",
        }}
      />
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
