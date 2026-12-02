import * as THREE from "./assets/three.module.min.js";
import { studioRenderer, renderWhileVisible } from "./scenes.js";

const { sin, exp, PI } = Math;
const { lerp, smoothstep, clamp } = THREE.MathUtils;
const contactCount = 4;

const vertexShader = `
  #include <common>
  #include <morphtarget_pars_vertex>
  varying vec2 skin;
  varying vec3 normalView, eye, body;
  uniform float age, current, tail;
  uniform vec2 tailLag;
  uniform vec4 contactPath[${contactCount}];
  uniform vec2 contactPull[${contactCount}];
  void main() {
    #include <begin_vertex>
    #include <morphinstance_vertex>
    #include <morphtarget_vertex>
    skin=vec2(uv.x,1.-uv.y);
    float along=skin.y*skin.y*tail;
    transformed.x+=along*(current*.20 + sin(skin.y*10.-age*2.7+position.z*5.)*.087);
    transformed.z+=along*sin(skin.y*9.-age*1.7+position.x*5.)*.109;
    vec4 mv=modelViewMatrix*vec4(transformed,1.);
    // The tips follow the bell with more delay than the attachment points.
    mv.xy+=tailLag*along*vec2(1.02,.76);
    if(tail>0.){
      vec4 clip=projectionMatrix*mv;
      vec2 aspect=vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.);
      vec2 point=clip.xy/clip.w*aspect;
      vec2 pull=vec2(0.);
      float weight=0.;
      for(int i=0;i<${contactCount};i++){
        vec2 start=contactPath[i].xy*aspect;
        vec2 segment=contactPath[i].zw*aspect-start;
        vec2 offset=point-start;
        float u=clamp(dot(offset,segment)/max(dot(segment,segment),.000001),0.,1.);
        float contact=1.-smoothstep(.007,.045,length(offset-u*segment));
        pull+=contactPull[i]*contact;
        weight+=contact*min(1.,length(contactPull[i])*5.);
      }
      // Bend the strands along the pointer's path while keeping their roots attached.
      mv.xy+=pull/max(1.,weight)*tail*smoothstep(.04,.44,skin.y);
    }
    normalView=normalMatrix*normal;
    eye=-mv.xyz;
    body=position;
    gl_Position=projectionMatrix*mv;
  }`;

const tissueNoise = `
  float rootHash(vec3 p) {
    p=fract(p*.3183099+vec3(.13,.21,.37));
    p*=17.;
    return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
  }
  float grain(vec3 p) {
    vec3 i=floor(p),f=fract(p);
    vec3 d=f*f*(3.-2.*f);
    return mix(mix(mix(rootHash(i),rootHash(i+vec3(1,0,0)),d.x),mix(rootHash(i+vec3(0,1,0)),rootHash(i+vec3(1,1,0)),d.x),d.y),
      mix(mix(rootHash(i+vec3(0,0,1)),rootHash(i+vec3(1,0,1)),d.x),mix(rootHash(i+vec3(0,1,1)),rootHash(i+vec3(1,1,1)),d.x),d.y),d.z);
  }
  float softLine(float offset,float width) {
    float q=offset/width;
    return exp(-q*q);
  }
`;

const bellShader = `
  varying vec2 skin;
  varying vec3 normalView, eye, body;
  uniform float mood, inner;
  uniform sampler2D anatomy;
  uniform vec2 frameSize;
  ${tissueNoise}
  void main() {
    vec3 n=normalize(normalView), v=normalize(eye);
    if(dot(n,v)<0.)n=-n;
    float r=clamp(skin.y,0.,1.), a=skin.x*6.2831853;
    float gel=(1.-smoothstep(.20,.61,r))*(1.-smoothstep(0.,.50,inner));
    float fiber=grain(body*20.);
    float cells=grain(body*63.);
    float facing=clamp(dot(n,v),0.,1.);
    float fresnel=.020+.98*pow(1.-facing,4.4);
    float thickness=(.23+.46*softLine(r-.88,.20)+.13*fiber)
      /max(.34,facing);
    vec3 reflected=reflect(-v,n);
    vec3 overhead=normalize(vec3(-.42,.78,.39));
    float key=softLine(reflected.y-.76+.21*reflected.x,.085)
      *softLine(reflected.x+.32,.53)*smoothstep(-.28,.63,reflected.z);
    float spec=pow(max(0.,dot(reflected,overhead)),37.)*(.84+.16*cells);
    float sideKey=softLine(reflected.x-.87+.22*reflected.y,.084)
      *softLine(reflected.y-.24,.53)*smoothstep(-.53,.39,reflected.z);
    float softReflection=softLine(reflected.y-.68+.21*reflected.x,.19)
      *softLine(reflected.x+.28,.62)*smoothstep(-.45,.64,reflected.z);
    float throughGel=softLine(reflected.y-.49+.17*reflected.x,.25)
      *softLine(reflected.x+.25,.61)*smoothstep(-.55,.47,reflected.z);
    float blueRim=pow(max(0.,dot(reflected,normalize(vec3(.82,.46,-.20)))),16.);
    float backLight=pow(max(0.,dot(-n,normalize(vec3(.32,.54,-.74)))),1.7);

    // Radial canals divide into smaller vessels as they approach the umbrella margin.
    float winding=.17*sin(a*6.+r*8.)+.10*sin(a*11.-r*15.)+.05*(fiber-.5);
    float radial=skin.x*24.+winding;
    float parent=fract(radial+.5)-.5;
    float split=smoothstep(.43,.88,r);
    float separation=split*(.19+.075*sin(a*17.+r*23.));
    float child=min(abs(parent-separation),abs(parent+separation));
    float start=.36+.14*sin(a*9.+.8);
    float vessel=softLine(parent,.031)*(1.-split*.68)*smoothstep(start,start+.18,r);
    vessel+=softLine(child,.022)*split*smoothstep(.48,.75,r);
    float twigs=softLine(abs(child)-.064*smoothstep(.77,1.,r),.017)
      *smoothstep(.69,.90,r)*(.34+.66*fiber);
    float canalHalo=softLine(parent,.13)*smoothstep(.14,.66,r)*(.25+.75*fiber);
    float ring=softLine(r-(.989+.004*sin(a*21.+fiber*2.)),.012);
    float rimFolds=smoothstep(.88,.995,r)*(.43+.57*grain(body*35.));
    float crown=softLine(r-.29,.29)*(.38+.62*softLine(sin(a*2.+r*3.),.46));

    float pink=smoothstep(.38,.99,r)*(.56+.44*softLine(sin(a+.60),.59));
    vec3 color=mix(vec3(.013,.029,.225),vec3(.30,.017,.29),pink)*(.64+.46*thickness);
    color+=crown*vec3(.11,.040,.29);
    color+=canalHalo*mix(vec3(.17,.022,.28),vec3(.35,.029,.21),pink);
    color+=(vessel*.81+twigs*.21)*vec3(.97,.10,.46);
    vec3 rimLight=mix(vec3(.09,.47,1.05),vec3(.87,.19,.64),smoothstep(.10,.77,pink)*(1.-inner*.7));
    color+=(ring*.87+rimFolds*.27)*rimLight;
    color+=backLight*vec3(.035,.22,.62)*thickness;
    color+=fresnel*vec3(.024,.23,1.13)+blueRim*vec3(.05,.24,.76);
    vec3 gloss=(key*.95+spec*.73+sideKey*.77)*vec3(.86,.95,1.15);
    gloss=mix(gloss,gloss*.57+softReflection*vec3(.46,.59,.78),gel);
    color+=gel*throughGel*vec3(.10,.18,.42);
    color+=mood*crown*vec3(.081,.019,.11);

    vec2 uv=gl_FragCoord.xy/frameSize;
    vec2 bend=(refract(-v,n,1./1.34)+v).xy*vec2(frameSize.y/frameSize.x,1.);
    bend*=thickness*(.064+.019*fiber+.043*gel);
    vec4 bent=texture2D(anatomy,clamp(uv+bend,vec2(.001),vec2(.999)));
    vec3 transmission=bent.rgb+vec3(.004,.012,.029)*(1.-bent.a);
    transmission*=exp(-vec3(.48,.53,.19)*thickness);
    color=mix(color,transmission+color*.68,bent.a*.50*(1.-inner));
    float alpha=.078+thickness*.074+vessel*.34+ring*.34+rimFolds*.15
      +fresnel*.48+(spec+sideKey+key)*.35+blueRim*.24+bent.a*.12*(1.-inner);
    alpha+=gel*(.083+throughGel*.12+softReflection*.095-(spec+key)*.11);
    gl_FragColor=vec4(color+gloss,min(.96,alpha*mix(1.,.58,inner)));
    #include <colorspace_fragment>
  }`;

const tissueShader = `
  varying vec2 skin;
  varying vec3 normalView, eye, body;
  uniform float kind;
  ${tissueNoise}
  void main() {
    vec3 n=normalize(normalView), v=normalize(eye);
    if(!gl_FrontFacing)n=-n;
    float incidence=abs(dot(n,v));
    float rim=pow(1.-incidence,2.);
    float key=max(0.,dot(n,normalize(vec3(-.56,.60,.63))));
    float back=max(0.,dot(n,normalize(vec3(.64,.44,-.6))));
    float spec=pow(max(0.,dot(n,normalize(v+vec3(-.38,.73,.57)))),37.);
    float r=skin.y;
    if(kind<1.5){
      float strand=grain(body*12.);
      float beads=grain(body*88.)*grain(body*27.);
      vec3 magenta=mix(vec3(.34,.017,.37),vec3(.70,.078,.52),strand);
      vec3 violet=mix(vec3(.088,.012,.27),vec3(.33,.041,.44),strand);
      vec3 color=mix(magenta,violet,smoothstep(.21,.98,r));
      color=mix(color,vec3(.99,.31,.043),kind*(1.-smoothstep(.08,.34,r))*.69);
      float depth=clamp((length(eye)-5.)*.18,0.,.48);
      color*=.58+.58*key+.30*back;
      color+=spec*vec3(.43,.23,.49)+rim*vec3(.16,.095,.34)*(beads+.21);
      color+=smoothstep(.40,.64,beads)*vec3(.093,.067,.148);
      color=mix(color,vec3(.013,.029,.074),depth);
      gl_FragColor=vec4(color,1.);
    }else{
      float texture=grain(body*18.)*.56+grain(body*48.)*.30+grain(body*108.)*.14;
      float tissueFold=.5+.5*sin(body.y*61.+texture*5.+skin.x*10.);
      float frill=kind>2.5?0.:smoothstep(.38,1.,skin.x);
      float cold=smoothstep(.20,.87,r+.44*frill+(texture-.5)*.64);
      float amber=(1.-smoothstep(.19,.62,r))*(.45+.55*tissueFold)*(1.-frill*.70);
      vec3 flesh=mix(vec3(.25,.099,.20),vec3(.64,.43,.48),texture);
      flesh=mix(flesh,vec3(1.,.36,.027),amber*mix(1.,1.35,step(2.5,kind)));
      vec3 lace=mix(vec3(.025,.16,.28),vec3(.42,.64,.76),texture+frill*.24);
      vec3 color=mix(flesh,lace,cold);
      color*=(.55+.45*tissueFold)*(.66+.63*key+.31*back);
      color+=spec*vec3(.29,.32,.49)*(.42+.58*texture);
      color+=rim*mix(vec3(.23,.072,.16),vec3(.038,.42,.67),cold)*(.50+texture*.54);
      gl_FragColor=vec4(color,1.);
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
      age: { value: 0 }, mood: { value: 0 }, current: { value: 0 },
      inner: { value: mode }, kind: { value: mode }, tail: { value: tail },
      anatomy: { value: null }, frameSize: { value: new THREE.Vector2(1,1) },
      tailLag: { value: new THREE.Vector2() },
      contactPath: { value: null }, contactPull: { value: null },
    }
  });
}

const materialSettings = {
  Exumbrella: { surface: true, mode: 0, tail: 0 },
  Subumbrella: { surface: true, mode: 1, tail: 0, side: THREE.DoubleSide },
  Tentacles: { surface: false, mode: 0, tail: 1 },
  InnerTentacles: { surface: false, mode: 1, tail: .65 },
  OralArms: { surface: false, mode: 2, tail: .55, side: THREE.DoubleSide },
  Gonads: { surface: false, mode: 3, tail: 0, side: THREE.DoubleSide },
};

// Reads the flat, tightly packed mesh primitives exported by artwork/build_medusa.py.
async function loadCreature(creature) {
  const response = await fetch(new URL("./assets/elvora-medusa.glb", import.meta.url).href);
  if (!response.ok) throw new Error(`Modello medusa HTTP ${response.status}`);
  const data = await response.arrayBuffer();
  const header = new DataView(data);
  const manifestLength = header.getUint32(12, true);
  const bufferStart = 28 + manifestLength;
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2 ||
      header.getUint32(16, true) !== 0x4e4f534a || header.getUint32(bufferStart - 4, true) !== 0x004e4942) {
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
    const back = new THREE.Mesh(geometry, createMaterial({ ...settings, mode: .83, side: THREE.BackSide }));
    back.name = "ExumbrellaReverse";
    back.renderOrder = 4;
    back.layers.set(1);
    creature.add(back);
    return [mesh, back];
  });
}
function underwater(texture) {
  const uniforms={ subject:{value:texture}, time:{value:0}, depth:{value:0}, aspect:{value:1} };
  const scene=new THREE.Scene();
  const camera=new THREE.Camera();
  const material=new THREE.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 view;void main(){view=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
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
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
  mesh.frustumCulled=false;
  scene.add(mesh);
  return {scene,camera,uniforms};
}


export function createOcean(container, canvas, reducedMotion) {
  const renderer = studioRenderer(canvas);
  const target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true, samples: 2 });
  const anatomy = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
  const frameSize = new THREE.Vector2(1, 1);
  const world = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 40);
  const creature = new THREE.Group();
  world.add(creature);
  const surface = underwater(target.texture);
  const pointer = new THREE.Vector2();
  const cursor = new THREE.Vector2();
  const tailCursor = new THREE.Vector2();
  const tailLag = new THREE.Vector2();
  const previousPointer = new THREE.Vector2();
  const pointerMotion = new THREE.Vector2();
  const contactPath = Array.from({length: contactCount}, () => new THREE.Vector4());
  const contactPull = Array.from({length: contactCount}, () => new THREE.Vector2());
  let nextContact = 0;
  let pointerInside = false;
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
      mesh.material.uniforms.contactPath.value = contactPath;
      mesh.material.uniforms.contactPull.value = contactPull;
      mesh.material.uniforms.anatomy.value = anatomy.texture;
      mesh.material.uniforms.frameSize.value = frameSize;
    }
  });

  function swim() {
    strokeStarted = performance.now() / 1000;
    direction = cursor.x > .18 ? -1 : 1;
  }
  function point(event) {
    const rect = container.getBoundingClientRect();
    pointer.set(clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1),
      clamp(1 - (event.clientY - rect.top) / rect.height * 2, -1, 1));
    if (!pointerInside) previousPointer.copy(pointer);
    pointerInside = true;
  }
  for (const name of ["pointermove", "pointerdown"]) container.addEventListener(name, point, { passive: true });
  container.addEventListener("click", event => {
    if (!hitMesh) return;
    point(event);
    ray.setFromCamera(pointer, camera);
    center.copy(creature.position);
    center.y += .40;
    if (ray.ray.distanceSqToPoint(center) < 2.5 && ray.intersectObject(hitMesh).length) swim();
  });
  for (const name of ["pointerleave", "pointercancel"]) container.addEventListener(name, () => { pointerInside = false; });
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    container.classList.remove("ready");
  });

  renderWhileVisible(container, renderer, camera, (now, delta) => {
    if (!parts.length || renderer.getContext().isContextLost()) return;
    const still = reducedMotion.matches;
    travel = still ? 0 : lerp(travel, goal, 1 - exp(-5.4 * delta));
    if (still) {
      cursor.set(0, 0);
      tailCursor.set(0, 0);
    } else {
      if (pointerInside) cursor.lerp(pointer, 1 - exp(-6.5 * delta));
      else cursor.multiplyScalar(exp(-3.1 * delta));
      tailCursor.lerp(cursor, 1 - exp(-2.8 * delta));
      time += delta;
    }
    tailLag.subVectors(tailCursor, cursor);
    for (const pull of contactPull) pull.multiplyScalar(still ? 0 : exp(-16 * delta));
    if (pointerInside && !still) {
      pointerMotion.set((pointer.x - previousPointer.x) * camera.aspect, pointer.y - previousPointer.y);
      if (pointerMotion.lengthSq() > .000004) {
        contactPath[nextContact].set(previousPointer.x, previousPointer.y, pointer.x, pointer.y);
        contactPull[nextContact].copy(pointerMotion).multiplyScalar(5).clampLength(0, .24);
        nextContact = (nextContact + 1) % contactCount;
      }
    }
    previousPointer.copy(pointer);
    const strokeAge = Math.max(0, now - strokeStarted);
    const approach = smoothstep(travel, .02, .87);
    const thrust = still ? 0 : smoothstep(strokeAge,.12,.71)*(1-smoothstep(strokeAge,.91,2.85));
    const mobile = camera.aspect < 1;
    camera.position.set(cursor.x*.20, cursor.y*.13,
      (mobile ? Math.max(9.3, 6.05 / camera.aspect) : 7.8) - approach * (mobile ? .80 : 1.27));
    camera.lookAt(0,0,0);
    const halfHeight = Math.tan(PI / 10) * camera.position.z;
    const horizontal = lerp(mobile ? .07 : .24, mobile ? .14 : .19, approach);
    creature.position.set((horizontal + cursor.x * .28) * halfHeight * camera.aspect + direction * thrust * .47,
      (.12 + approach*.066 + cursor.y*.19) * halfHeight + sin(time*1.32)*.105 + thrust*.51, thrust*.32);
    creature.rotation.set(.22+approach*.16+cursor.y*.27,
      -.23+approach*.59+cursor.x*.58+sin(time*.45)*.16,
      (mobile ? -.37 : -.43)+approach*.14-cursor.x*.22+direction*thrust*.25);

    for (const mesh of parts) {
      const uniforms = mesh.material.uniforms;
      const delay = uniforms.tail.value * .19;
      const age = Math.max(0, strokeAge-delay);
      const pulse = smoothstep(age,0,.24)*(1-smoothstep(age,.24,.66));
      const release = smoothstep(age,.42,.82)*(1-smoothstep(age,.83,1.51));
      const drift = still ? 0 : sin(time*1.31-delay*3);
      mesh.morphTargetInfluences[0] = .94*pulse - .32*release + drift*.18 + cursor.y*.12;
      mesh.morphTargetInfluences[1] = drift*.38+cursor.x*.43+direction*thrust*.52;
      uniforms.age.value = time;
      uniforms.current.value = cursor.x - thrust*direction;
      uniforms.mood.value = pulse;
    }

    const width = Math.max(1, canvas.width);
    const height = Math.max(1, canvas.height);
    if (target.width !== width || target.height !== height) {
      target.setSize(width, height);
      anatomy.setSize(Math.ceil(width * .6), Math.ceil(height * .6));
      frameSize.set(width, height);
    }
    surface.uniforms.time.value = time;
    surface.uniforms.aspect.value = camera.aspect;
    surface.uniforms.depth.value = approach;
    // Sample the already animated tissue through the bell, without sampling a target being drawn.
    camera.layers.set(0);
    renderer.setRenderTarget(anatomy);
    renderer.render(world, camera);
    camera.layers.enable(1);
    renderer.setRenderTarget(target);
    renderer.render(world, camera);
    renderer.setRenderTarget(null);
    renderer.render(surface.scene, surface.camera);
    container.classList.add("ready");
  }, { maxPixels: 2200000, minimumVisibility: .24 });
  return { whenReady, setProgress(value) { goal = value; }, swim };
}
