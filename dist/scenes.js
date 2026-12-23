import * as THREE from "./assets/three.module.min.js";

const { PI, sin, cos } = Math;
const mix = THREE.MathUtils.lerp;
const smooth = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;

export function studioRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setClearColor(0x08080b, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}

// Render only when visible, and only while moving/interacting. No perpetual rAF loop.
export function renderWhileVisible(container, renderer, camera, update, {
  maxPixels = 3000000, minimumVisibility = 0, onSuspend = () => {},
  idleFps = 0, activeFps = 60, settleMs = 1000
} = {}) {
  let visible = false, animation = 0, timer = 0, suspendTimer = 0;
  let previous = 0, released = false, until = 0;
  const lowMemory = (navigator.deviceMemory || 8) <= 4;
  const fps = lowMemory ? Math.min(activeFps,30) : activeFps;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  function cancel() {
    clearTimeout(timer); timer = 0;
    if (animation) cancelAnimationFrame(animation);
    animation = 0;
  }
  function queue() {
    if (!visible || document.hidden || animation || timer) return;
    const now = performance.now();
    const rate = now <= until ? fps : reduce.matches ? 0 : idleFps;
    if (!rate) { previous = 0; return; }
    const delay = previous ? Math.max(0,1000/rate-(now-previous)-8) : 0;
    if (delay <= 0) animation=requestAnimationFrame(tick);
    else timer = setTimeout(() => {
      timer = 0;
      if (visible && !document.hidden) animation=requestAnimationFrame(tick);
    },delay);
  }
  function tick(now) {
    animation = 0;
    if (!visible || document.hidden) { previous=0; return; }
    const rate = now <= until ? fps : reduce.matches ? 0 : idleFps;
    if (!rate) { previous=0; return; }
    if (previous && now-previous < 1000/rate-2) { queue(); return; }
    const delta = previous ? Math.min((now-previous)/1000,.15) : 1/Math.max(1,fps);
    previous=now;
    update(now/1000,delta);
    queue();
  }
  function resize() {
    const {clientWidth:width,clientHeight:height}=container;
    if (!width || !height || !visible || document.hidden) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,lowMemory ? 1 : width < 600 ? 1.45 : 1.8,Math.max(1,Math.sqrt(maxPixels/(width*height)))));
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    released=false;
  }
  function wake(duration=settleMs) {
    until=Math.max(until,performance.now()+duration);
    if (!visible || document.hidden) return;
    clearTimeout(suspendTimer);
    if (released) resize();
    // Interrupt a slow idle timer immediately when the user interacts.
    if (timer) { clearTimeout(timer); timer=0; }
    queue();
  }
  function visibilityChanged() {
    if (visible && !document.hidden) {
      clearTimeout(suspendTimer);
      if (released || renderer.domElement.width <= 1) resize();
      wake();
      return;
    }
    cancel(); previous=0;
    clearTimeout(suspendTimer);
    suspendTimer=setTimeout(()=>{
      if (visible && !document.hidden) return;
      renderer.setPixelRatio(1);
      renderer.setSize(1,1,false);
      released=true;
      onSuspend();
    },900);
  }
  new ResizeObserver(()=>{ resize(); wake(); }).observe(container);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting && entry.intersectionRatio>=minimumVisibility;
    if (visible) resize();
    visibilityChanged();
  },{threshold:minimumVisibility}).observe(container);
  document.addEventListener("visibilitychange",visibilityChanged);
  reduce.addEventListener("change",()=>wake());
  for (const event of ["pointermove","pointerdown","pointerup","pointerleave","touchstart"]) {
    container.addEventListener(event,()=>wake(),{passive:true});
  }
  return wake;
}

function rounded(width, height, radius) {
  const x = width / 2;
  const y = height / 2;
  return new THREE.Shape()
    .moveTo(-x + radius, -y).lineTo(x - radius, -y).quadraticCurveTo(x, -y, x, -y + radius)
    .lineTo(x, y - radius).quadraticCurveTo(x, y, x - radius, y)
    .lineTo(-x + radius, y).quadraticCurveTo(-x, y, -x, y - radius)
    .lineTo(-x, -y + radius).quadraticCurveTo(-x, -y, -x + radius, -y);
}

function shell(width, height, thickness, radius, bevel, material) {
  const geometry = new THREE.ExtrudeGeometry(rounded(width, height, radius), {
    depth: thickness - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel,
    bevelThickness: bevel, bevelSegments: 3, steps: 1, curveSegments: 8
  });
  geometry.translate(0, 0, -thickness / 2 + bevel);
  return new THREE.Mesh(geometry, material);
}

export function studioEnvironment() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const paint = canvas.getContext("2d");
  paint.fillStyle = "#17171D";
  paint.fillRect(0, 0, 512, 256);
  for (const [x, y, radius, color] of [
    [170, 47, 150, "#F5F5F7"], [395, 109, 91, "#B49AF5"], [34, 128, 65, "#8054E9"], [291, 20, 72, "#F5F5F7"]
  ]) {
    const light = paint.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, "transparent");
    paint.fillStyle = light;
    paint.fillRect(0, 0, 512, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function deviceShadow() {
  const geometry = new THREE.PlaneGeometry(10.2, 7.3);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 point; void main(){point=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec2 point;
      void main(){
        float d=length(point*vec2(2.15,3.8));
        float glow=exp(-d*d*5.)*(1.-smoothstep(.53,1.05,d));
        float core=exp(-d*d*17.);
        gl_FragColor=vec4(mix(vec3(.29,.17,.53),vec3(.025,.025,.039),core),glow*.52);
      }`
  });
  const shadow = new THREE.Mesh(geometry, material);
  shadow.rotation.x = -PI / 2;
  shadow.position.y = -.78;
  return shadow;
}

function flowingBackdrop() {
  const uniforms={ travel:{value:0}, time:{value:0}, aspect:{value:1} };
  const material=new THREE.ShaderMaterial({
    uniforms, depthWrite:false,
    vertexShader:`varying vec2 view;void main(){view=uv;gl_Position=vec4(position.xy,.99999,1.);}`,
    fragmentShader:`
      varying vec2 view;
      uniform float travel,time,aspect;
      void main(){
        vec2 p=view-.5;
        p.x*=mix(.9,1.13,smoothstep(.55,1.6,aspect));
        float shift=travel*1.65+time*.20;
        float fold=.29*sin(p.x*3.65+shift)-.24*p.x;
        float spread=.29+.072*cos(p.x*4.4-shift);
        float q=(p.y-fold)/spread;
        float outer=1.-smoothstep(.76,1.14,abs(q));
        float bend=q+.23*sin(p.x*6.9+shift+q*1.1);
        float ridge=exp(-pow((bend+.30)*8.0,2.));
        float seam=exp(-pow((bend-.30)*20.,2.));
        float broad=exp(-pow((bend-.65)*2.9,2.));
        float lobe=exp(-pow((bend+.67)*5.2,2.));
        float falloff=.32+.68*exp(-pow((p.x-.13)*1.7,2.));
        vec3 violet=vec3(.17,.057,.42);
        vec3 silver=vec3(.68,.57,.88);
        vec3 silk=violet*(broad*.56+lobe*.37)+silver*(ridge*.38+seam*.36+broad*.083);
        float reveal=smoothstep(.12,.87,travel);
        float key=exp(-length(vec2(p.x*1.3,(p.y+.13)*1.9))*4.3);
        vec3 color=vec3(.003,.002,.006)+vec3(.095,.052,.17)*key*(.45+reveal*.52);
        color+=silk*outer*falloff*reveal*.85;
        color*=1.-smoothstep(.51,1.63,length(p)*1.3);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
  mesh.frustumCulled=false;
  mesh.renderOrder=-10;
  return {mesh,uniforms};
}

export function createLaptop(container, canvas, logo, reducedMotion) {
  const renderer = studioRenderer(canvas);
  const scene = new THREE.Scene();
  scene.environment = studioEnvironment();
  scene.environmentIntensity = .67;
  const camera = new THREE.PerspectiveCamera(33, 1, .1, 50);
  const computer = new THREE.Group();
  const flow=flowingBackdrop();
  scene.add(flow.mesh, computer, deviceShadow(), new THREE.HemisphereLight(0xf5f5f7, 0x17171d, 1.55));
  const keyLight = new THREE.DirectionalLight(0xf5f5f7, 2.4);
  keyLight.position.set(-2, 5, 3);
  const rimLight = new THREE.DirectionalLight(0xb49af5, 2.25);
  rimLight.position.set(1, 2, -4);
  const screenLight = new THREE.PointLight(0xad4eff, 0, 7.5, 2);
  screenLight.position.set(.5,.82,-.1);
  scene.add(keyLight, rimLight, screenLight);

  const metal = new THREE.MeshPhysicalMaterial({
    color: 0x17171d, roughness: .29, metalness: .79, clearcoat: .28, clearcoatRoughness: .25
  });
  const edge = new THREE.MeshStandardMaterial({ color: 0x555361, roughness: .26, metalness: .87, envMapIntensity: .85 });
  const inset = new THREE.MeshStandardMaterial({ color: 0x08080b, roughness: .58, metalness: .12 });
  const keyMaterial = new THREE.MeshStandardMaterial({ color: 0x17171d, roughness: .7 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x08080b, roughness: .26, metalness: .47, clearcoat: .48, envMapIntensity: .3
  });
  const base = shell(5.58, 3.58, .132, .19, .028, metal);
  base.rotation.x = -PI / 2;
  computer.add(base);

  const seam = shell(5.594, 3.594, .012, .19, .004, edge);
  seam.rotation.x = -PI / 2;
  seam.position.y = .036;
  computer.add(seam);

  function placeOnDeck(mesh, x, z, y) {
    mesh.rotation.x = -PI / 2;
    mesh.position.set(x, y, z);
    computer.add(mesh);
  }

  placeOnDeck(shell(4.64, 1.56, .010, .077, .003, inset), 0, -.54, .065);
  const keys = new THREE.InstancedMesh(
    shell(.255, .190, .025, .025, .004, keyMaterial).geometry, keyMaterial, 90
  );
  const key = new THREE.Object3D();
  key.rotation.x = -PI / 2;
  const keyAtlas = document.createElement("canvas");
  keyAtlas.width = 1024;
  keyAtlas.height = 384;
  const ink = keyAtlas.getContext("2d");
  ink.font = "16px sans-serif";
  ink.fillStyle = "#F5F5F7";
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  const rows = [
    ["esc", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "◎"],
    ["§", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "–", "=", "⌫"],
    ["⇥", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]"],
    ["⇪", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'", "↵"],
    ["⇧", "Z", "X", "C", "V", "B", "N", "M", ",", ".", "/", "⇧"],
    ["fn", "ctrl", "⌥", "⌘", "", "⌘", "⌥", "←", "↓", "→"]
  ];
  const rowWidths = [
    [1.35, ...Array(12).fill(1), 1.1],
    [1, ...Array(12).fill(1), 1.5],
    [1.45, ...Array(11).fill(1), 1.65],
    [1.65, ...Array(11).fill(1), 1.75],
    [2, ...Array(10).fill(1), 2.25],
    [1, 1, 1, 1.3, 5.1, 1.3, 1, .9, .9, .9]
  ];
  let index = 0;
  for (const [row, symbols] of rows.entries()) {
    const sizes = rowWidths[row];
    const pitch = 4.49 / sizes.reduce((total, width) => total + width, 0);
    let left = -2.245;
    for (const [column, symbol] of symbols.entries()) {
      const width = sizes[column] * pitch;
      const x = left + width / 2;
      const z = -1.16 + row * .245;
      key.scale.set((width - .034) / .255, row === 0 ? .70 : 1, 1);
      key.position.set(x, .078, z);
      key.updateMatrix();
      keys.setMatrixAt(index++, key.matrix);
      ink.fillText(symbol, (x / 4.64 + .5) * 1024, ((z + .54) / 1.56 + .5) * 384);
      left += width;
    }
  }
  keys.count = index;
  computer.add(keys);
  const legends = new THREE.CanvasTexture(keyAtlas);
  legends.colorSpace = THREE.SRGBColorSpace;
  placeOnDeck(new THREE.Mesh(new THREE.PlaneGeometry(4.64, 1.56), new THREE.MeshBasicMaterial({
    map: legends, transparent: true, opacity: .46, depthWrite: false
  })), 0, -.54, .093);
  placeOnDeck(shell(2.45, 1.15, .013, .085, .004, inset), 0, .99, .066);
  placeOnDeck(shell(2.41, 1.11, .012, .081, .004, metal), 0, .99, .073);

  const grillePositions = [];
  for (const side of [-1, 1]) {
    for (let row = 0; row < 24; row++) {
      for (let column = 0; column < 3; column++) {
        grillePositions.push(side * (2.43 + column * .052), .069, -1.16 + row * .051);
      }
    }
    for (const z of [-1.19, -.79]) {
      const port = shell(.24, .053, .013, .023, .003, inset);
      port.position.set(side * 2.802, -.018, z);
      port.rotation.y = side * PI / 2;
      computer.add(port);
    }
  }
  const grille = new THREE.BufferGeometry();
  grille.setAttribute("position", new THREE.Float32BufferAttribute(grillePositions, 3));
  computer.add(new THREE.Points(grille, new THREE.PointsMaterial({ size: .016, color: 0x08080b })));

  const hinge = new THREE.Group();
  hinge.position.set(0, .137, -1.74);
  computer.add(hinge);
  const hingeBar = new THREE.Mesh(new THREE.CylinderGeometry(.065, .065, 4.93, 12), inset);
  hingeBar.rotation.z = PI / 2;
  hingeBar.position.copy(hinge.position);
  computer.add(hingeBar);
  const lid = shell(5.55, 3.50, .077, .19, .020, metal);
  lid.position.y = 1.75;
  hinge.add(lid);
  const surround = shell(5.46, 3.42, .015, .15, .005, inset);
  surround.position.set(0, 1.75, .041);
  hinge.add(surround);
  const screen = shell(5.24, 3.21, .012, .105, .004, glass);
  screen.position.set(0, 1.754, .05);
  hinge.add(screen);
  const surfaceMaterial = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{ brightness:{value:0} },
    vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 tex;uniform float brightness;
      void main(){
        vec2 q=tex-.5;
        float band=(q.y+q.x*.42+.17)*4.;
        float sheen=exp(-band*band);
        float halo=exp(-length(q*vec2(1.7,2.4))*2.2);
        vec3 color=vec3(.006,.0028,.014)+sheen*vec3(.008,.002,.015)+halo*vec3(.019,.006,.035);
        gl_FragColor=vec4(color,brightness);
        #include <colorspace_fragment>
      }`
  });
  const glowPanel = new THREE.Mesh(new THREE.ShapeGeometry(rounded(5.21,3.18,.106)),surfaceMaterial);
  const glowPoints=glowPanel.geometry.attributes.position;
  const glowUv=glowPanel.geometry.attributes.uv;
  for(let i=0;i<glowUv.count;i++)glowUv.setXY(i,glowPoints.getX(i)/5.21+.5,glowPoints.getY(i)/3.18+.5);
  glowPanel.position.set(0,1.754,.057);
  glowPanel.renderOrder=1;
  hinge.add(glowPanel);
  const notch = shell(.62, .137, .013, .049, .004, inset);
  notch.position.set(0, 3.299, .057);
  const webcam = new THREE.Mesh(new THREE.CircleGeometry(.019, 16), edge);
  webcam.position.set(0, 3.302, .065);
  hinge.add(notch, webcam);
  let displayLogo;

  function addLogo() {
    const texture = new THREE.Texture(logo);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    texture.needsUpdate = true;
    const ratio = logo.naturalWidth / logo.naturalHeight;
    function decal(width, depth, outside) {
      const material = new THREE.MeshBasicMaterial({
        map: texture, transparent: true, toneMapped: false, depthWrite: false
      });
      if (outside) {
        material.blending = THREE.CustomBlending;
        material.blendSrc = THREE.OneFactor;
        material.blendDst = THREE.OneMinusSrcColorFactor;
      } else {
        material.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
            #include <map_fragment>
            float logoLight = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
            diffuseColor.a *= smoothstep(.0012, .010, logoLight);
          `);
        };
      }
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width / ratio), material);
      mesh.position.set(0, 1.75, depth);
      if (outside) {
        mesh.rotation.y = PI;
        mesh.rotation.z = PI;
      }
      hinge.add(mesh);
      return mesh;
    }
    decal(3.91, -.041, true);
    displayLogo = decal(5.07, .059, false);
    displayLogo.renderOrder=2;
  }

  if (logo.complete && logo.naturalWidth) addLogo();
  else logo.addEventListener("load", addLogo, { once: true });

  let progress = -1;
  let travel = 0;
  const target = new THREE.Vector2();
  const pointer = new THREE.Vector2();
  const hero = container.closest(".hero");
  hero.addEventListener("pointermove", event => {
    wake();
    const rect = container.getBoundingClientRect();
    target.set(clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1),
      clamp((event.clientY - rect.top) / rect.height * 2 - 1, -1, 1));
  });
  hero.addEventListener("pointerleave", () => { target.set(0, 0); wake(); });

  const wake = renderWhileVisible(container, renderer, camera, (time, delta) => {
    if (progress < 0 || renderer.getContext().isContextLost() || !logo.complete) return;
    const still = reducedMotion.matches;
    travel = still ? progress : mix(travel, progress, 1 - Math.exp(-14 * delta));
    pointer.lerp(target, 1 - Math.exp(-6 * delta));
    const reveal = smooth(travel, .045, .65);
    const focus = smooth(travel, .57, .98);
    const mobile = matchMedia("(max-width: 740px)").matches;
    const offsetX = still ? 0 : pointer.x;
    const offsetY = still ? 0 : pointer.y;
    hinge.rotation.x = mix(PI / 2 - .006, -.19, reveal);
    computer.rotation.y = mix(-.37, -.27, reveal) + focus * .16 + offsetX * .09;
    computer.rotation.z = mix(-.086, -.045, reveal);
    computer.rotation.x = .02 + offsetY * .035;
    computer.position.y = (still ? 0 : sin(time * 1.15) * .045) - reveal * .16;
    const widthCompensation = Math.max(1, 1.27 / camera.aspect);
    camera.position.set(mix(4.15, 2.4, reveal) - focus * .83 + offsetX * .45,
      mix(6.85, 3.85, reveal) - focus * .39 - offsetY * .24, (mix(10.3, mobile ? 12.35 : 13.45, reveal) - focus * .70) * widthCompensation);
    camera.lookAt(0, mobile ? mix(.02,-.64,reveal) : mix(.02,.90,reveal),0);
    camera.setViewOffset(canvas.width,canvas.height,-canvas.width*reveal*(mobile?0:.226),mobile?canvas.height*reveal*.13:0,canvas.width,canvas.height);
    rimLight.intensity = 1.6 + reveal * .7 + focus * .36;
    screenLight.intensity=2.7*smooth(travel,.16,.68);
    surfaceMaterial.uniforms.brightness.value=smooth(travel,.12,.43)*.97;
    flow.uniforms.travel.value=travel;
    flow.uniforms.time.value=still?0:time;
    flow.uniforms.aspect.value=camera.aspect;
    if (displayLogo) displayLogo.material.opacity = smooth(travel, .23, .53);
    renderer.render(scene, camera);
    container.classList.remove("unavailable");
    container.classList.add("ready");
  });
  logo.addEventListener("load",()=>wake(),{once:true});
  return { setProgress(value) { if (Math.abs(value-progress) > .0001) { progress = value; wake(); } } };
}
