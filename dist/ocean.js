import * as THREE from "./assets/three.module.min.js";
import { studioRenderer, renderWhileVisible } from "./scenes.js?v=quality-e8391c0";

const { sin, cos, exp, PI, hypot } = Math;
const { lerp, smoothstep, clamp } = THREE.MathUtils;
const contactCount = 10;

const vertexShader = `
  #include <common>
  #include <morphtarget_pars_vertex>
  varying vec2 skin;
  varying vec3 normalView, eye, body;
  varying float touchGlow;
  uniform float age, current, tail, pointerActive, touchRadius;
  uniform vec2 tailLag, livePointer, liveVelocity;
  uniform vec4 contactPath[${contactCount}];
  uniform vec2 contactPull[${contactCount}];

  void main() {
    #include <begin_vertex>
    #include <morphinstance_vertex>
    #include <morphtarget_vertex>
    skin = vec2(uv.x, 1. - uv.y);
    float along = skin.y * skin.y * tail;

    // Onda organica multi-frequenza sui tentacoli e filamenti
    float waveA = sin(skin.y * 9.5 - age * 2.5 + position.z * 5.2 + position.x * 2.1);
    float waveB = cos(skin.y * 14.0 - age * 3.4 + position.x * 6.0 - position.z * 3.5) * 0.38;
    transformed.x += along * (current * 0.22 + (waveA + waveB) * 0.082);
    transformed.z += along * (sin(skin.y * 8.5 - age * 1.8 + position.x * 5.0) * 0.105 + waveB * 0.05);

    vec4 mv = modelViewMatrix * vec4(transformed, 1.);
    // Ritardo fluido delle punte rispetto alla campana
    mv.xy += tailLag * along * vec2(1.08, 0.82);

    touchGlow = 0.0;

    if (tail > 0.0) {
      vec4 clip = projectionMatrix * mv;
      vec2 aspect = vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0);
      vec2 point = (clip.xy / clip.w) * aspect;
      vec2 pull = vec2(0.0);
      float weight = 0.0;

      // 1. Scia dinamica dei movimenti recenti del cursore / dito
      for (int i = 0; i < ${contactCount}; i++) {
        vec2 start = contactPath[i].xy * aspect;
        vec2 segment = contactPath[i].zw * aspect - start;
        vec2 offset = point - start;
        float u = clamp(dot(offset, segment) / max(dot(segment, segment), 0.000001), 0.0, 1.0);
        float dist = length(offset - u * segment);
        float contact = 1.0 - smoothstep(touchRadius * 0.25, touchRadius * 1.45, dist);
        pull += contactPull[i] * contact;
        weight += contact * min(1.0, length(contactPull[i]) * 4.5);
        touchGlow += contact * length(contactPull[i]) * 1.6;
      }

      // 2. Repulsione fisica persistente: se tieni il dito o il cursore fermo tra i filamenti,
      // i tentacoli si aprono attorno al punto di contatto senza attraversarlo.
      if (pointerActive > 0.01) {
        vec2 pLive = livePointer * aspect;
        vec2 diff = point - pLive;
        float d = length(diff);
        float field = 1.0 - smoothstep(0.0, touchRadius * 1.65, d);
        if (field > 0.001) {
          vec2 away = d > 0.0001 ? (diff / d) : vec2(1.0, 0.0);
          // Sposta lateralmente i filamenti e li spinge leggermente nella direzione del movimento
          vec2 displace = away * (field * 0.36) + liveVelocity * (field * 0.28);
          pull += displace * pointerActive;
          weight += field * pointerActive;
          touchGlow += field * pointerActive * 0.75;
        }
      }

      // Applica lo spostamento solo nella zona dei filamenti mantenendo salde le radici sotto l'ombrella
      float strandMask = tail * smoothstep(0.03, 0.38, skin.y);
      mv.xy += (pull / max(1.0, weight * 0.85)) * strandMask;
      touchGlow = clamp(touchGlow * strandMask, 0.0, 1.0);
    }

    normalView = normalMatrix * normal;
    eye = -mv.xyz;
    body = position;
    gl_Position = projectionMatrix * mv;
  }`;

const tissueNoise = `
  float rootHash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.13, 0.21, 0.37));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float grain(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    vec3 d = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(rootHash(i), rootHash(i + vec3(1,0,0)), d.x), mix(rootHash(i + vec3(0,1,0)), rootHash(i + vec3(1,1,0)), d.x), d.y),
      mix(mix(rootHash(i + vec3(0,0,1)), rootHash(i + vec3(1,0,1)), d.x), mix(rootHash(i + vec3(0,1,1)), rootHash(i + vec3(1,1,1)), d.x), d.y),
      d.z
    );
  }
  float softLine(float offset, float width) {
    float q = offset / width;
    return exp(-q * q);
  }
`;

const bellShader = `
  varying vec2 skin;
  varying vec3 normalView, eye, body;
  varying float touchGlow;
  uniform float mood, inner, age;
  uniform sampler2D anatomy;
  uniform vec2 frameSize;
  ${tissueNoise}
  void main() {
    vec3 n = normalize(normalView), v = normalize(eye);
    if (dot(n, v) < 0.0) n = -n;
    float r = clamp(skin.y, 0.0, 1.0), a = skin.x * 6.2831853;
    float gel = (1.0 - smoothstep(0.20, 0.61, r)) * (1.0 - smoothstep(0.0, 0.50, inner));
    float fiber = grain(body * 20.0);
    float cells = grain(body * 63.0);
    float facing = clamp(dot(n, v), 0.0, 1.0);
    float fresnel = 0.022 + 0.98 * pow(1.0 - facing, 4.1);
    float thickness = (0.24 + 0.48 * softLine(r - 0.88, 0.20) + 0.14 * fiber) / max(0.32, facing);

    vec3 reflected = reflect(-v, n);
    vec3 overhead = normalize(vec3(-0.42, 0.78, 0.39));
    float key = softLine(reflected.y - 0.76 + 0.21 * reflected.x, 0.085)
      * softLine(reflected.x + 0.32, 0.53) * smoothstep(-0.28, 0.63, reflected.z);
    float spec = pow(max(0.0, dot(reflected, overhead)), 38.0) * (0.84 + 0.16 * cells);
    float sideKey = softLine(reflected.x - 0.87 + 0.22 * reflected.y, 0.084)
      * softLine(reflected.y - 0.24, 0.53) * smoothstep(-0.53, 0.39, reflected.z);
    float softReflection = softLine(reflected.y - 0.68 + 0.21 * reflected.x, 0.19)
      * softLine(reflected.x + 0.28, 0.62) * smoothstep(-0.45, 0.64, reflected.z);
    float throughGel = softLine(reflected.y - 0.49 + 0.17 * reflected.x, 0.25)
      * softLine(reflected.x + 0.25, 0.61) * smoothstep(-0.55, 0.47, reflected.z);
    float blueRim = pow(max(0.0, dot(reflected, normalize(vec3(0.82, 0.46, -0.20)))), 15.0);
    float backLight = pow(max(0.0, dot(-n, normalize(vec3(0.32, 0.54, -0.74)))), 1.65);

    // Canali radiali con pulsazione bioluminescente sottile
    float bioPulse = 0.86 + 0.14 * sin(age * 2.1 - r * 7.0);
    float winding = 0.17 * sin(a * 6.0 + r * 8.0) + 0.10 * sin(a * 11.0 - r * 15.0) + 0.05 * (fiber - 0.5);
    float radial = skin.x * 24.0 + winding;
    float parent = fract(radial + 0.5) - 0.5;
    float split = smoothstep(0.43, 0.88, r);
    float separation = split * (0.19 + 0.075 * sin(a * 17.0 + r * 23.0));
    float child = min(abs(parent - separation), abs(parent + separation));
    float start = 0.36 + 0.14 * sin(a * 9.0 + 0.8);
    float vessel = softLine(parent, 0.031) * (1.0 - split * 0.68) * smoothstep(start, start + 0.18, r);
    vessel += softLine(child, 0.022) * split * smoothstep(0.48, 0.75, r);
    float twigs = softLine(abs(child) - 0.064 * smoothstep(0.77, 1.0, r), 0.017)
      * smoothstep(0.69, 0.90, r) * (0.34 + 0.66 * fiber);
    float canalHalo = softLine(parent, 0.13) * smoothstep(0.14, 0.66, r) * (0.25 + 0.75 * fiber);
    float ring = softLine(r - (0.989 + 0.004 * sin(a * 21.0 + fiber * 2.0)), 0.012);
    float rimFolds = smoothstep(0.88, 0.995, r) * (0.43 + 0.57 * grain(body * 35.0));
    float crown = softLine(r - 0.29, 0.29) * (0.38 + 0.62 * softLine(sin(a * 2.0 + r * 3.0), 0.46));

    float pink = smoothstep(0.38, 0.99, r) * (0.56 + 0.44 * softLine(sin(a + 0.60), 0.59));
    vec3 color = mix(vec3(0.014, 0.032, 0.245), vec3(0.32, 0.019, 0.31), pink) * (0.66 + 0.46 * thickness);
    color += crown * vec3(0.12, 0.045, 0.32);
    color += canalHalo * mix(vec3(0.18, 0.025, 0.30), vec3(0.38, 0.032, 0.23), pink) * bioPulse;
    color += (vessel * 0.86 + twigs * 0.24) * vec3(1.0, 0.12, 0.50) * bioPulse;
    vec3 rimLight = mix(vec3(0.10, 0.52, 1.12), vec3(0.92, 0.21, 0.68), smoothstep(0.10, 0.77, pink) * (1.0 - inner * 0.7));
    color += (ring * 0.92 + rimFolds * 0.29) * rimLight;
    color += backLight * vec3(0.04, 0.25, 0.68) * thickness;
    color += fresnel * vec3(0.028, 0.27, 1.22) + blueRim * vec3(0.06, 0.28, 0.84);

    vec3 gloss = (key * 0.96 + spec * 0.76 + sideKey * 0.78) * vec3(0.88, 0.96, 1.18);
    gloss = mix(gloss, gloss * 0.57 + softReflection * vec3(0.48, 0.62, 0.82), gel);
    color += gel * throughGel * vec3(0.11, 0.20, 0.46);
    color += mood * crown * vec3(0.095, 0.024, 0.14);

    vec2 uv = gl_FragCoord.xy / frameSize;
    vec2 bend = (refract(-v, n, 1.0 / 1.34) + v).xy * vec2(frameSize.y / frameSize.x, 1.0);
    bend *= thickness * (0.066 + 0.020 * fiber + 0.045 * gel);
    vec4 bent = texture2D(anatomy, clamp(uv + bend, vec2(0.001), vec2(0.999)));
    vec3 transmission = bent.rgb + vec3(0.004, 0.013, 0.032) * (1.0 - bent.a);
    transmission *= exp(-vec3(0.46, 0.51, 0.18) * thickness);
    color = mix(color, transmission + color * 0.68, bent.a * 0.52 * (1.0 - inner));

    float alpha = 0.082 + thickness * 0.076 + vessel * 0.35 + ring * 0.35 + rimFolds * 0.15
      + fresnel * 0.49 + (spec + sideKey + key) * 0.35 + blueRim * 0.25 + bent.a * 0.12 * (1.0 - inner);
    alpha += gel * (0.085 + throughGel * 0.12 + softReflection * 0.095 - (spec + key) * 0.11);
    gl_FragColor = vec4(color + gloss, min(0.96, alpha * mix(1.0, 0.58, inner)));
    #include <colorspace_fragment>
  }`;

const tissueShader = `
  varying vec2 skin;
  varying vec3 normalView, eye, body;
  varying float touchGlow;
  uniform float kind, age;
  ${tissueNoise}
  void main() {
    vec3 n = normalize(normalView), v = normalize(eye);
    if (!gl_FrontFacing) n = -n;
    float incidence = abs(dot(n, v));
    float rim = pow(1.0 - incidence, 2.0);
    float key = max(0.0, dot(n, normalize(vec3(-0.56, 0.60, 0.63))));
    float back = max(0.0, dot(n, normalize(vec3(0.64, 0.44, -0.6))));
    float spec = pow(max(0.0, dot(n, normalize(v + vec3(-0.38, 0.73, 0.57)))), 37.0);
    float r = skin.y;

    // Impulso luminoso che scorre lungo i filamenti quando vengono sfiorati
    float pulseWave = 0.75 + 0.25 * sin(r * 16.0 - age * 5.0);
    vec3 bioTouch = mix(vec3(0.18, 0.68, 1.15), vec3(1.0, 0.28, 0.68), smoothstep(0.15, 0.85, r)) * touchGlow * pulseWave;

    if (kind < 1.5) {
      float strand = grain(body * 12.0);
      float beads = grain(body * 88.0) * grain(body * 27.0);
      vec3 magenta = mix(vec3(0.36, 0.019, 0.39), vec3(0.74, 0.085, 0.56), strand);
      vec3 violet = mix(vec3(0.095, 0.015, 0.29), vec3(0.36, 0.046, 0.48), strand);
      vec3 color = mix(magenta, violet, smoothstep(0.21, 0.98, r));
      color = mix(color, vec3(1.0, 0.34, 0.05), kind * (1.0 - smoothstep(0.08, 0.34, r)) * 0.70);
      float depth = clamp((length(eye) - 5.0) * 0.18, 0.0, 0.48);
      color *= 0.60 + 0.58 * key + 0.30 * back;
      color += spec * vec3(0.45, 0.25, 0.52) + rim * vec3(0.18, 0.11, 0.38) * (beads + 0.24);
      color += smoothstep(0.40, 0.64, beads) * vec3(0.11, 0.078, 0.17);
      color += bioTouch * 0.85;
      color = mix(color, vec3(0.013, 0.029, 0.074), depth);
      gl_FragColor = vec4(color, 1.0);
    } else {
      float texture = grain(body * 18.0) * 0.56 + grain(body * 48.0) * 0.30 + grain(body * 108.0) * 0.14;
      float tissueFold = 0.5 + 0.5 * sin(body.y * 61.0 + texture * 5.0 + skin.x * 10.0);
      float frill = kind > 2.5 ? 0.0 : smoothstep(0.38, 1.0, skin.x);
      float cold = smoothstep(0.20, 0.87, r + 0.44 * frill + (texture - 0.5) * 0.64);
      float amber = (1.0 - smoothstep(0.19, 0.62, r)) * (0.45 + 0.55 * tissueFold) * (1.0 - frill * 0.70);
      vec3 flesh = mix(vec3(0.26, 0.105, 0.21), vec3(0.66, 0.45, 0.50), texture);
      flesh = mix(flesh, vec3(1.0, 0.38, 0.032), amber * mix(1.0, 1.35, step(2.5, kind)));
      vec3 lace = mix(vec3(0.028, 0.18, 0.31), vec3(0.45, 0.68, 0.80), texture + frill * 0.24);
      vec3 color = mix(flesh, lace, cold);
      color *= (0.56 + 0.45 * tissueFold) * (0.68 + 0.63 * key + 0.31 * back);
      color += spec * vec3(0.31, 0.34, 0.52) * (0.42 + 0.58 * texture);
      color += rim * mix(vec3(0.25, 0.08, 0.18), vec3(0.045, 0.46, 0.72), cold) * (0.52 + texture * 0.54);
      color += bioTouch * 0.65;
      gl_FragColor = vec4(color, 1.0);
    }
    #include <colorspace_fragment>
  }`;

function createMaterial(settings) {
  const { surface, mode, tail, side = THREE.FrontSide } = settings;
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: surface ? bellShader : tissueShader,
    side,
    transparent: surface,
    depthWrite: !surface,
    uniforms: {
      age: { value: 0 },
      mood: { value: 0 },
      current: { value: 0 },
      inner: { value: mode },
      kind: { value: mode },
      tail: { value: tail },
      pointerActive: { value: 0 },
      touchRadius: { value: 0.075 },
      anatomy: { value: null },
      frameSize: { value: new THREE.Vector2(1, 1) },
      tailLag: { value: new THREE.Vector2() },
      livePointer: { value: new THREE.Vector2() },
      liveVelocity: { value: new THREE.Vector2() },
      contactPath: { value: null },
      contactPull: { value: null },
    }
  });
}

const materialSettings = {
  Exumbrella: { surface: true, mode: 0, tail: 0 },
  Subumbrella: { surface: true, mode: 1, tail: 0, side: THREE.DoubleSide },
  Tentacles: { surface: false, mode: 0, tail: 1 },
  InnerTentacles: { surface: false, mode: 1, tail: 0.72 },
  OralArms: { surface: false, mode: 2, tail: 0.64, side: THREE.DoubleSide },
  Gonads: { surface: false, mode: 3, tail: 0, side: THREE.DoubleSide },
};

async function loadCreature(creature) {
  const response = await fetch(new URL("./assets/elvora-medusa.glb", import.meta.url).href);
  if (!response.ok) throw new Error(`Modello medusa HTTP ${response.status}`);
  const data = await response.arrayBuffer();
  const header = new DataView(data);
  const manifestLength = header.getUint32(12, true);
  const bufferStart = 28 + manifestLength;
  if (
    header.getUint32(0, true) !== 0x46546c67 ||
    header.getUint32(4, true) !== 2 ||
    header.getUint32(16, true) !== 0x4e4f534a ||
    header.getUint32(bufferStart - 4, true) !== 0x004e4942
  ) {
    throw new Error("Formato del modello medusa non valido");
  }
  const manifest = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, manifestLength)));
  const dimensions = { SCALAR: 1, VEC2: 2, VEC3: 3 };
  const encodings = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array };

  function readAttribute(index) {
    const accessor = manifest.accessors[index];
    const view = manifest.bufferViews[accessor.bufferView];
    const size = dimensions[accessor.type];
    const ArrayType = encodings[accessor.componentType];
    if (!ArrayType || !size || view.byteStride || accessor.sparse || view.buffer !== 0) {
      throw new Error("Attributo del modello medusa non supportato");
    }
    const offset = bufferStart + (view.byteOffset || 0) + (accessor.byteOffset || 0);
    return new THREE.BufferAttribute(new ArrayType(data, offset, accessor.count * size), size);
  }

  return manifest.meshes.flatMap(({ name, primitives }) => {
    const settings = materialSettings[name];
    const [primitive] = primitives;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", readAttribute(primitive.attributes.POSITION));
    geometry.setAttribute("normal", readAttribute(primitive.attributes.NORMAL));
    geometry.setAttribute("uv", readAttribute(primitive.attributes.TEXCOORD_0));
    geometry.setIndex(readAttribute(primitive.indices));
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = primitive.targets.map(target => readAttribute(target.POSITION));

    const mesh = new THREE.Mesh(geometry, createMaterial(settings));
    mesh.name = name;
    mesh.renderOrder = name === "Exumbrella" ? 6 : 5;
    if (settings.surface) mesh.layers.set(1);
    creature.add(mesh);
    if (name !== "Exumbrella") return [mesh];
    const back = new THREE.Mesh(geometry, createMaterial({ ...settings, mode: 0.83, side: THREE.BackSide }));
    back.name = "ExumbrellaReverse";
    back.renderOrder = 4;
    back.layers.set(1);
    creature.add(back);
    return [mesh, back];
  });
}

function underwater(texture) {
  const uniforms = { subject: { value: texture }, time: { value: 0 }, depth: { value: 0 }, aspect: { value: 1 } };
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 view;void main(){view=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      varying vec2 view;
      uniform sampler2D subject;
      uniform float time,depth,aspect;
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float speck(vec2 p,float size){
        vec2 cell=floor(p);
        vec2 point=vec2(hash(cell),hash(cell+7.61))*.7+.15;
        return exp(-length(fract(p)-point)*size)*smoothstep(.72,.99,hash(cell+9.2));
      }
      void main(){
        vec2 uv=view;
        float x=(uv.x-.52)*max(1.,aspect);
        float shaft=pow(.5+.5*sin(x*14.+(1.-uv.y)*(x*6.6-2.6)+time*.14),9.)
          +pow(.5+.5*cos(x*8.6+uv.y*5.1-time*.19),12.)*.65;
        float halo=exp(-length(vec2(x*.85,(uv.y-.70)*1.25))*2.9);
        vec3 color=vec3(.001,.003,.009)+vec3(.011,.026,.067)*halo*(1.-depth*.18)
          +vec3(.024,.043,.125)*shaft*pow(uv.y,3.7)*(.43-depth*.21);
        vec2 field=uv*vec2(max(1.,aspect),1.);
        float dust=speck(field*21.+vec2(time*.31,depth*8.-time*.23),19.)
          +speck(field*13.+vec2(-time*.12,depth*3.-time*.39),11.)*.56;
        float fine=speck(field*104.+vec2(-time*.15,depth*8.-time*.23),22.);
        color+=vec3(.10,.16,.29)*dust*.29+vec3(.09,.19,.38)*fine*.44;
        vec4 animal=texture2D(subject,uv);
        gl_FragColor=vec4(color*(1.-animal.a)+animal.rgb,1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { scene, camera, uniforms };
}

export function createOcean(container, canvas, reducedMotion) {
  const renderer = studioRenderer(canvas);
  const target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true, samples: 2 });
  const anatomy = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
  const frameSize = new THREE.Vector2(1, 1);
  const world = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
  const creature = new THREE.Group();
  world.add(creature);
  const surface = underwater(target.texture);

  const pointer = new THREE.Vector2();
  const cursor = new THREE.Vector2();
  const tailCursor = new THREE.Vector2();
  const tailLag = new THREE.Vector2();
  const previousPointer = new THREE.Vector2();
  const pointerMotion = new THREE.Vector2();
  const livePointer = new THREE.Vector2();
  const liveVelocity = new THREE.Vector2();
  const contactPath = Array.from({ length: contactCount }, () => new THREE.Vector4());
  const contactPull = Array.from({ length: contactCount }, () => new THREE.Vector2());

  let nextContact = 0;
  let pointerInside = false;
  let isTouching = false;
  let activePointerId = null;
  let pointerActive = 0;
  let touchRadius = 0.075;

  const ray = new THREE.Raycaster();
  ray.layers.enable(1);
  const center = new THREE.Vector3();
  let time = 0;
  let strokeStarted = -Infinity;
  let direction = 1;
  let travel = 0;
  let goal = 0;
  let parts = [];
  let hitMesh;

  const whenReady = loadCreature(creature).then(loaded => {
    parts = loaded;
    hitMesh = parts.find(part => part.name === "Exumbrella");
    for (const mesh of parts) {
      mesh.material.uniforms.tailLag.value = tailLag;
      mesh.material.uniforms.livePointer.value = livePointer;
      mesh.material.uniforms.liveVelocity.value = liveVelocity;
      mesh.material.uniforms.contactPath.value = contactPath;
      mesh.material.uniforms.contactPull.value = contactPull;
      mesh.material.uniforms.anatomy.value = anatomy.texture;
      mesh.material.uniforms.frameSize.value = frameSize;
    }
  });

  function swim() {
    strokeStarted = performance.now() / 1000;
    direction = cursor.x > 0.18 ? -1 : 1;
    wake(3200);
  }

  function updatePointerCoords(clientX, clientY) {
    const rect = container.getBoundingClientRect();
    pointer.set(
      clamp(((clientX - rect.left) / rect.width) * 2 - 1, -1, 1),
      clamp(1 - ((clientY - rect.top) / rect.height) * 2, -1, 1)
    );
  }

  function isPointNearTentacles(ndcPoint) {
    // Verifica se il tocco avviene nella metà inferiore o attorno alla medusa,
    // così l'utente può trascinare i tentacoli senza far scorrere la pagina per sbaglio.
    const creatureScreen = creature.position.clone().project(camera);
    const dx = Math.abs(ndcPoint.x - creatureScreen.x);
    const dy = creatureScreen.y - ndcPoint.y;
    return dx < 0.75 && dy > -0.25 && dy < 1.15;
  }

  container.addEventListener("pointerdown", event => {
    updatePointerCoords(event.clientX, event.clientY);
    if (!pointerInside) previousPointer.copy(pointer);
    pointerInside = true;
    isTouching = event.pointerType === "touch" || event.pointerType === "pen";
    if (isTouching) {
      activePointerId = event.pointerId;
      // Raggio più ampio per il dito su schermi touch
      touchRadius = 0.135;
      if (isPointNearTentacles(pointer)) {
        container.style.touchAction = "none";
      }
    } else {
      touchRadius = 0.085;
    }
  }, { passive: true });

  container.addEventListener("pointermove", event => {
    if (activePointerId !== null && event.pointerId !== activePointerId) return;
    updatePointerCoords(event.clientX, event.clientY);
    if (!pointerInside) previousPointer.copy(pointer);
    pointerInside = true;
    isTouching = event.pointerType === "touch" || event.pointerType === "pen";
    touchRadius = isTouching ? 0.135 : 0.085;
  }, { passive: true });

  // Supporto esplicito touchmove per prevenire lo scroll mentre si pettinano i tentacoli su iOS/Android
  container.addEventListener("touchmove", event => {
    if (!event.touches.length) return;
    const touch = event.touches[0];
    updatePointerCoords(touch.clientX, touch.clientY);
    if (isPointNearTentacles(pointer) && event.cancelable) {
      event.preventDefault();
    }
  }, { passive: false });

  function releasePointer(event) {
    if (activePointerId !== null && event.pointerId !== activePointerId) return;
    activePointerId = null;
    isTouching = false;
    pointerInside = false;
    container.style.touchAction = "pan-y";
  }

  for (const name of ["pointerup", "pointerleave", "pointercancel"]) {
    container.addEventListener(name, releasePointer, { passive: true });
  }

  container.addEventListener("click", event => {
    if (!hitMesh) return;
    updatePointerCoords(event.clientX, event.clientY);
    ray.setFromCamera(pointer, camera);
    center.copy(creature.position);
    center.y += 0.40;
    if (ray.ray.distanceSqToPoint(center) < 2.5 && ray.intersectObject(hitMesh).length) swim();
  });

  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    container.classList.remove("ready");
  });

  const wake = renderWhileVisible(container, renderer, camera, (now, delta) => {
    if (!parts.length || renderer.getContext().isContextLost()) return;
    const still = reducedMotion.matches;
    travel = still ? 0 : lerp(travel, goal, 1 - exp(-5.4 * delta));

    if (still) {
      cursor.set(0, 0);
      tailCursor.set(0, 0);
      pointerActive = 0;
    } else {
      if (pointerInside) {
        cursor.lerp(pointer, 1 - exp(-6.5 * delta));
        pointerActive = lerp(pointerActive, 1, 1 - exp(-12 * delta));
      } else {
        cursor.multiplyScalar(exp(-3.1 * delta));
        pointerActive = lerp(pointerActive, 0, 1 - exp(-5.5 * delta));
      }
      tailCursor.lerp(cursor, 1 - exp(-2.8 * delta));
      time += delta;
    }

    tailLag.subVectors(tailCursor, cursor);
    livePointer.lerp(pointer, 1 - exp(-18 * delta));

    // Decadimento morbido (6.5 invece di 16) per lasciare i filamenti pettinati più a lungo
    for (const pull of contactPull) {
      pull.multiplyScalar(still ? 0 : exp(-6.5 * delta));
    }

    if (pointerInside && !still) {
      pointerMotion.set(
        (pointer.x - previousPointer.x) * camera.aspect,
        pointer.y - previousPointer.y
      );
      liveVelocity.lerp(pointerMotion.clone().multiplyScalar(8), 1 - exp(-14 * delta));

      if (pointerMotion.lengthSq() > 0.000002) {
        contactPath[nextContact].set(previousPointer.x, previousPointer.y, pointer.x, pointer.y);
        // Ampiezza di spostamento aumentata per pettinare liberamente i filamenti
        const strength = isTouching ? 8.5 : 7.0;
        const maxDisp = isTouching ? 0.46 : 0.38;
        contactPull[nextContact].copy(pointerMotion).multiplyScalar(strength).clampLength(0, maxDisp);
        nextContact = (nextContact + 1) % contactCount;
      }
    } else {
      liveVelocity.multiplyScalar(exp(-10 * delta));
    }
    previousPointer.copy(pointer);

    const strokeAge = Math.max(0, now - strokeStarted);
    const approach = smoothstep(travel, 0.02, 0.87);
    const thrust = still ? 0 : smoothstep(strokeAge, 0.12, 0.71) * (1 - smoothstep(strokeAge, 0.91, 2.85));
    const mobile = camera.aspect < 1;

    camera.position.set(
      cursor.x * 0.20,
      cursor.y * 0.13,
      (mobile ? Math.max(9.3, 6.05 / camera.aspect) : 7.8) - approach * (mobile ? 0.80 : 1.27)
    );
    camera.lookAt(0, 0, 0);

    const halfHeight = Math.tan(PI / 10) * camera.position.z;
    const horizontal = lerp(mobile ? 0.07 : 0.24, mobile ? 0.14 : 0.19, approach);
    creature.position.set(
      (horizontal + cursor.x * 0.28) * halfHeight * camera.aspect + direction * thrust * 0.47,
      (0.12 + approach * 0.066 + cursor.y * 0.19) * halfHeight + sin(time * 1.32) * 0.105 + thrust * 0.51,
      thrust * 0.32
    );
    creature.rotation.set(
      0.22 + approach * 0.16 + cursor.y * 0.27,
      -0.23 + approach * 0.59 + cursor.x * 0.58 + sin(time * 0.45) * 0.16,
      (mobile ? -0.37 : -0.43) + approach * 0.14 - cursor.x * 0.22 + direction * thrust * 0.25
    );

    for (const mesh of parts) {
      const uniforms = mesh.material.uniforms;
      const delay = uniforms.tail.value * 0.19;
      const age = Math.max(0, strokeAge - delay);
      const pulse = smoothstep(age, 0, 0.24) * (1 - smoothstep(age, 0.24, 0.66));
      const release = smoothstep(age, 0.42, 0.82) * (1 - smoothstep(age, 0.83, 1.51));
      const drift = still ? 0 : sin(time * 1.31 - delay * 3);

      mesh.morphTargetInfluences[0] = 0.94 * pulse - 0.32 * release + drift * 0.18 + cursor.y * 0.12;
      mesh.morphTargetInfluences[1] = drift * 0.38 + cursor.x * 0.43 + direction * thrust * 0.52;
      uniforms.age.value = time;
      uniforms.current.value = cursor.x - thrust * direction;
      uniforms.mood.value = pulse;
      uniforms.pointerActive.value = pointerActive;
      uniforms.touchRadius.value = touchRadius;
    }

    const width = Math.max(1, canvas.width);
    const height = Math.max(1, canvas.height);
    if (target.width !== width || target.height !== height) {
      target.setSize(width, height);
      anatomy.setSize(Math.ceil(width * 0.6), Math.ceil(height * 0.6));
      frameSize.set(width, height);
    }

    surface.uniforms.time.value = time;
    surface.uniforms.aspect.value = camera.aspect;
    surface.uniforms.depth.value = approach;

    camera.layers.set(0);
    renderer.setRenderTarget(anatomy);
    renderer.render(world, camera);
    camera.layers.enable(1);
    renderer.setRenderTarget(target);
    renderer.render(world, camera);
    renderer.setRenderTarget(null);
    renderer.render(surface.scene, surface.camera);
    container.classList.add("ready");
  }, { maxPixels: 2400000, minimumVisibility: 0.24, idleFps: 24, activeFps: 60, settleMs: 1200, onSuspend() { target.setSize(1,1); anatomy.setSize(1,1); } });

  whenReady.then(()=>wake(1600),()=>{});
  return { whenReady, setProgress(value) { if (Math.abs(value-goal) > .0001) { goal = value; wake(); } }, swim };
}