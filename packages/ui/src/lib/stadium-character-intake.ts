/**
 * Offline H1/H2 intake for original or appropriately licensed local GLBs.
 * Review budgets are intentionally separate from stadium runtime budgets.
 * A pass does not certify a license, anatomy, or runtime compatibility.
 */
export const CHARACTER_REVIEW_LIMITS = {
  bytes: 32 * 1024 * 1024,
  triangles: 350_000,
  vertices: 500_000,
  nodes: 512,
  joints: 256,
  texturePixels: 32 * 1024 * 1024,
  textureEdge: 4096,
} as const;

type Gltf = {
  asset?: { version?: string };
  buffers?: { uri?: string; byteLength?: number }[];
  bufferViews?: { buffer?: number; byteOffset?: number; byteLength?: number }[];
  images?: { uri?: string; bufferView?: number; mimeType?: string }[];
  accessors?: { count?: number; bufferView?: number; sparse?: unknown }[];
  nodes?: { name?: string }[];
  meshes?: {
    primitives?: {
      indices?: number;
      mode?: number;
      attributes?: Record<string, number>;
    }[];
  }[];
  skins?: { joints?: number[] }[];
  scenes?: unknown[];
  extensionsRequired?: string[];
  extensionsUsed?: string[];
  animations?: unknown[];
};

const requireCheck = (value: unknown, message: string) => {
  if (!value) throw new Error(message);
};

function imageDimensions(bytes: Uint8Array, type: string): [number, number] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (
    type === "image/png" &&
    bytes.length >= 24 &&
    view.getUint32(0) === 0x89504e47 &&
    view.getUint32(4) === 0x0d0a1a0a &&
    view.getUint32(12) === 0x49484452
  )
    return [view.getUint32(16), view.getUint32(20)];
  if (
    type === "image/jpeg" &&
    bytes.length >= 4 &&
    view.getUint16(0) === 0xffd8
  ) {
    let at = 2;
    while (at + 4 <= bytes.length) {
      if (bytes[at++] !== 255) break;
      while (bytes[at] === 255) at++;
      const marker = bytes[at++]!;
      if (marker === 0xda || marker === 0xd9) break;
      if (at + 2 > bytes.length) break;
      const length = view.getUint16(at);
      if (length < 2 || at + length > bytes.length) break;
      if (
        [
          0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd,
          0xce, 0xcf,
        ].includes(marker) &&
        length >= 7
      )
        return [view.getUint16(at + 5), view.getUint16(at + 3)];
      at += length;
    }
  }
  throw new Error(
    "Only valid embedded PNG/JPEG textures are accepted by the review lab.",
  );
}

export function preflightCharacterGlb(buffer: ArrayBuffer) {
  const limits = CHARACTER_REVIEW_LIMITS;
  requireCheck(
    buffer.byteLength >= 28 && buffer.byteLength <= limits.bytes,
    "Expected a complete GLB of at most 32 MiB.",
  );
  const view = new DataView(buffer);
  const jsonBytes = view.getUint32(12, true);
  requireCheck(
    view.getUint32(0, true) === 0x46546c67 &&
      view.getUint32(4, true) === 2 &&
      view.getUint32(8, true) === buffer.byteLength &&
      view.getUint32(16, true) === 0x4e4f534a &&
      jsonBytes % 4 === 0 &&
      jsonBytes <= buffer.byteLength - 28 &&
      jsonBytes <= 2 * 1024 * 1024,
    "Invalid or incomplete glTF 2.0 binary.",
  );
  const binAt = 20 + jsonBytes;
  const binSize = view.getUint32(binAt, true);
  requireCheck(
    view.getUint32(binAt + 4, true) === 0x004e4942 &&
      binAt + 8 + binSize === buffer.byteLength,
    "Expected exactly one embedded binary chunk.",
  );
  const json: Gltf = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 20, jsonBytes)),
  );
  requireCheck(
    json.asset?.version === "2.0" &&
      json.scenes?.length === 1 &&
      json.buffers?.length === 1 &&
      json.buffers[0]?.uri === undefined,
    "Exactly one scene and one embedded buffer are required.",
  );
  requireCheck(
    Number.isSafeInteger(json.buffers?.[0]?.byteLength) &&
      json.buffers![0]!.byteLength! >= 0 &&
      json.buffers![0]!.byteLength! <= binSize,
    "Invalid embedded buffer size.",
  );
  // Do not resolve external URLs or compressed extensions in this intake.
  requireCheck(
    [...(json.extensionsUsed ?? []), ...(json.extensionsRequired ?? [])].every(
      (name) => name === "KHR_materials_specular",
    ),
    "Export an uncompressed GLB with only supported material extensions for the review lab.",
  );
  requireCheck(
    (json.nodes?.length ?? 0) <= limits.nodes &&
      (json.meshes?.length ?? 0) <= 64 &&
      (json.accessors?.length ?? 0) <= 2048 &&
      (json.bufferViews?.length ?? 0) <= 2048 &&
      (json.images?.length ?? 0) <= 32,
    "Character resource count exceeds the review budget.",
  );
  const views = json.bufferViews ?? [];
  for (const b of views) {
    const offset = b.byteOffset ?? 0;
    requireCheck(
      b.buffer === 0 &&
        Number.isSafeInteger(offset) &&
        offset >= 0 &&
        Number.isSafeInteger(b.byteLength) &&
        b.byteLength! > 0 &&
        offset + b.byteLength! <= json.buffers![0]!.byteLength!,
      "Buffer view exceeds the embedded binary.",
    );
  }
  for (const a of json.accessors ?? [])
    requireCheck(
      Number.isSafeInteger(a.count) &&
        a.count! > 0 &&
        a.count! <= limits.vertices * 4 &&
        a.sparse === undefined &&
        Number.isInteger(a.bufferView) &&
        !!views[a.bufferView!],
      "Invalid, sparse or oversized accessor.",
    );
  const skins = json.skins ?? [];
  const joints = new Set<number>();
  for (const skin of skins)
    for (const joint of skin.joints ?? []) {
      requireCheck(
        Number.isInteger(joint) && !!json.nodes?.[joint],
        "Invalid skeleton joint index.",
      );
      joints.add(joint);
    }
  requireCheck(
    skins.length > 0 &&
      skins.length <= 8 &&
      joints.size >= 15 &&
      joints.size <= limits.joints,
    "A rigged human with 15–256 skeletal joints is required.",
  );
  let vertices = 0,
    triangles = 0,
    primitives = 0;
  for (const mesh of json.meshes ?? [])
    for (const primitive of mesh.primitives ?? []) {
      requireCheck(
        (primitive.mode ?? 4) === 4,
        "Only triangle meshes are supported.",
      );
      const position = json.accessors?.[primitive.attributes?.POSITION ?? -1];
      const indices =
        primitive.indices === undefined
          ? position
          : json.accessors?.[primitive.indices];
      requireCheck(
        position && indices && indices.count! % 3 === 0,
        "Invalid triangle or position accessor.",
      );
      vertices += position!.count!;
      triangles += indices!.count! / 3;
      primitives++;
    }
  requireCheck(
    primitives > 0 &&
      primitives <= 128 &&
      vertices <= limits.vertices &&
      triangles <= limits.triangles,
    "Geometry exceeds the review budget.",
  );
  let texturePixels = 0;
  for (const image of json.images ?? []) {
    const b = views[image.bufferView ?? -1];
    requireCheck(
      image.uri === undefined &&
        b &&
        ["image/png", "image/jpeg"].includes(image.mimeType ?? ""),
      "Only embedded PNG/JPEG textures are allowed.",
    );
    const [width, height] = imageDimensions(
      new Uint8Array(buffer, binAt + 8 + (b!.byteOffset ?? 0), b!.byteLength!),
      image.mimeType!,
    );
    texturePixels += width * height;
    requireCheck(
      width > 0 &&
        height > 0 &&
        width <= limits.textureEdge &&
        height <= limits.textureEdge &&
        texturePixels <= limits.texturePixels,
      "Decoded image budget exceeded.",
    );
  }
  return {
    bytes: buffer.byteLength,
    vertices,
    triangles,
    joints: joints.size,
    skins: skins.length,
    textures: json.images?.length ?? 0,
    texturePixels,
    clips: json.animations?.length ?? 0,
    jointNames: Array.from(
      joints,
      (x) => json.nodes?.[x]?.name ?? "Unnamed joint",
    ),
  };
}

export type CharacterIntake = ReturnType<typeof preflightCharacterGlb>;
export function characterizeRig(names: string[]) {
  const canonical = (name: string) =>
    name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const lookup = names.map(canonical);
  const roles = [
    ["Pelvis", "hips", "pelvis"],
    ["Torso", "spine", "spine01", "torso", "chest"],
    ["Head", "head"],
    ["ThighL", "thighl", "leftupleg", "leftthigh", "upperlegl"],
    ["ShinL", "shinl", "leftleg", "leftshin", "calfl", "lowerlegl"],
    ["FootL", "footl", "leftfoot"],
    ["UpperArmL", "upperarml", "leftarm", "leftupperarm"],
    ["ForearmL", "forearml", "leftforearm", "lowerarml"],
    ["HandL", "handl", "lefthand"],
    ["ThighR", "thighr", "rightupleg", "rightthigh", "upperlegr"],
    ["ShinR", "shinr", "rightleg", "rightshin", "calfr", "lowerlegr"],
    ["FootR", "footr", "rightfoot"],
    ["UpperArmR", "upperarmr", "rightarm", "rightupperarm"],
    ["ForearmR", "forearmr", "rightforearm", "lowerarmr"],
    ["HandR", "handr", "righthand"],
  ];
  return roles.map(([role, ...aliases]) => {
    const matching = lookup.flatMap((name, index) =>
      aliases.includes(name.replace(/^mixamorig/, "")) ? [names[index]!] : [],
    );
    return {
      role: role!,
      joint: matching.length === 1 ? matching[0]! : null,
      ambiguous: matching.length > 1,
    };
  });
}
