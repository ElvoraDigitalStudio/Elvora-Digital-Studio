import { bindText, t } from "./language.js?v=lamp-8e33354";
import * as THREE from "./assets/three.module.min.js";
import { studioEnvironment, studioRenderer } from "./scenes.js?v=lamp-8e33354";

const { sin, cos, PI } = Math;
const { clamp, lerp } = THREE.MathUtils;
const violet = 0x8054e9;
const lilac = 0xb49af5;
const white = 0xf5f5f7;

const lacquer = new THREE.MeshPhysicalMaterial({
  color: violet, metalness: .34, roughness: .28, clearcoat: .64, clearcoatRoughness: .16
});
const graphite = new THREE.MeshStandardMaterial({ color: 0x17171d, metalness: .18, roughness: .37 });
const pale = new THREE.MeshStandardMaterial({ color: lilac, roughness: .31, metalness: .24, emissive: violet, emissiveIntensity: .16 });
const filigree = new THREE.LineBasicMaterial({ color: lilac, transparent: true, opacity: .43 });
const glass = new THREE.MeshPhysicalMaterial({
  color: lilac, roughness: .16, metalness: .35, clearcoat: 1, transparent: true, opacity: .31, depthWrite: false
});
const titanium = new THREE.MeshPhysicalMaterial({
  color: 0x30303a, metalness: .88, roughness: .24, clearcoat: .69, clearcoatRoughness: .18
});
const satin = new THREE.MeshPhysicalMaterial({
  color: 0x191820, metalness: .56, roughness: .35, clearcoat: .64
});

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  return object;
}

function roundedPlate(width, height, thickness, radius, material) {
  const x = width / 2;
  const y = height / 2;
  const r = radius;
  const shape = new THREE.Shape();
  shape.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r)
    .lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y).lineTo(-x + r, y)
    .quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  const bevel = Math.min(.035, thickness / 4);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 3, steps: 1, curveSegments: 8
  });
  geometry.translate(0, 0, -thickness / 2 + bevel);
  return mesh(geometry, material);
}

function thread(points, material = filigree) {
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(point => new THREE.Vector3(...point))), material);
}

const sampleScreens = new Map();
function sampleScreen(kind, refresh = false) {
  const previous = sampleScreens.get(kind);
  if (previous && !refresh) return previous;
  const canvas = document.createElement("canvas");
  canvas.width = kind === "mobile" ? 1024 : 2048;
  canvas.height = kind === "mobile" ? 1740 : 1280;
  const ink = canvas.getContext("2d");
  ink.scale(2, 2);
  function finish() {
    const texture = previous ?? new THREE.CanvasTexture(canvas);
    texture.image = canvas;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    sampleScreens.set(kind, texture);
    return texture;
  }
  const type = (value, x, y, size, color = "#F5F5F7", font = "sans-serif") => {
    ink.fillStyle = color;
    ink.font = size + "px " + font;
    const availableWidth = x < 75 ? (kind === "mobile" ? 415 : 480) : canvas.width / 2 - x - 30;
    ink.fillText(t(value), x, y, availableWidth);
  };
  ink.fillStyle = "#0D0C12";
  ink.fillRect(0, 0, canvas.width/2, canvas.height/2);
  ink.strokeStyle = "#34303E";
  ink.beginPath(); ink.moveTo(48, 105); ink.lineTo(canvas.width/2-48, 105); ink.stroke();
  if (/^(agenda|app|site-preview)/.test(kind)) {
    const agenda = kind.startsWith("agenda");
    const app = kind.startsWith("app");
    const active = kind.endsWith("-active");
    const box = (x,y,w,h,fill) => {
      ink.fillStyle=fill;
      ink.beginPath();
      ink.roundRect(x,y,w,h,14);
      ink.fill();
    };
    type(agenda?"APPUNTAMENTI":app?"GESTIONE ORDINI":"STUDIO / SITO WEB",52,69,27,"#B49AF5");
    if(agenda || app){
      type(agenda?(active?"Orario selezionato":"Agenda settimanale"):(active?"Ordine di prova":"Pannello ordini"),52,203,62);
      const entries=agenda?["09:30    Consulenza","11:00    Primo incontro","16:00    Disponibile"]:
        active?["Prodotto dimostrativo","Stato","Spedizione"]:["Nuovi ordini","Pronti per la spedizione","Completati"];
      entries.forEach((value,i)=>{
        box(52,246+i*104,920,82,active&&i===1?"#382759":"#1E182A");
        type(value,80,298+i*104,32);
        const detail=agenda?(i===1&&active?"Scelto":""):active?["€48","In corso","Da preparare"][i]:["03","05","18"][i];
        type(detail,active&&!agenda?735:821,298+i*104,28,"#D5C4F8");
      });
    }else{
      const glow=ink.createRadialGradient(785,310,25,785,310,300);
      glow.addColorStop(0,"#573F88");glow.addColorStop(1,"#1C152B");
      box(535,139,435,418,glow);
      for(let j=0;j<57;j++){
        ink.beginPath();
        ink.strokeStyle="rgba(215,195,255,.25)";
        for(let i=0;i<54;i++){
          const x=550+i*7.6,y=212+j*4.77+sin(i*.093+j*.048)*50+cos(i*.18)*16;
          if(i)ink.lineTo(x,y);else ink.moveTo(x,y);
        }
        ink.stroke();
      }
      type(active?"Servizi":"Forme",52,294,104,"#F5F5F7","Georgia");
      type(active?"su misura.":"digitali.",52,402,90,"#D5C4F8","Georgia");
      box(54,486,254,62,"#8A61D5");
      type(active?"Design · Sviluppo":"Esplora i servizi",71,526,26);
    }
    return finish();
  }
  if (kind === "mobile") {
      type("F O R M E   D I G I T A L I", 48, 70, 18, "#B49AF5");
      type("Design che", 47, 237, 68, "#F5F5F7", "Georgia");
      type("prende", 47, 316, 68, "#D5C4F8", "Georgia");
      type("forma.", 47, 395, 68, "#D5C4F8", "Georgia");
      type("Concept per il web", 49, 472, 25, "#BDB2CE");
      ink.strokeStyle = "#8B72BB";
      ink.strokeRect(50, 537, 234, 58);
      type("Scopri il progetto", 68, 575, 22, "#F5F5F7");
      const gradient=ink.createRadialGradient(420,820,5,414,808,240);
      gradient.addColorStop(0,"#655090");
      gradient.addColorStop(1,"#0D0C12");
      ink.fillStyle=gradient;
      ink.fillRect(0,625,512,245);
    return finish();
  }
  type("S T U D I O  /  C O N C E P T", 49, 70, 21, "#B49AF5");
  type(kind === "brand" ? "IDENTITÀ VISIVA" : kind === "store" ? "CATALOGO" : "WEB EXPERIENCE", 773, 70, 16, "#C9BEDB");
  const art = ink.createRadialGradient(785, 342, 16, 765, 345, 337);
  art.addColorStop(0, "#413175");
  art.addColorStop(.56, "#211834");
  art.addColorStop(1, "#0D0C12");
  ink.fillStyle = art;
  ink.fillRect(515, 125, 475, 468);
  for (let j = 0; j < 80; j++) {
    const level = j / 79;
    ink.beginPath();
    for (let i = 0; i <= 88; i++) {
      const u = i/88;
      const x = 515 + u*450 + 12*sin(u*8+level*5);
      const y = 174 + level*305 + 49*sin(u*5.5+level*5.1) + 32*sin(u*8.9-level*3.1);
      if (i) ink.lineTo(x,y); else ink.moveTo(x,y);
    }
    ink.strokeStyle = `rgba(180,154,245,${.11 + .16*sin(level*PI) ** 2})`;
    ink.stroke();
  }
  if (kind === "brand") {
    type("Aa", 49, 400, 244, "#F5F5F7", "Georgia");
    type("Carattere, ritmo, materia.", 55, 472, 25, "#B49AF5");
    ["#F5F5F7","#B49AF5","#8054E9","#332644"].forEach((color, i) => {
      ink.fillStyle = color; ink.fillRect(55+i*93, 512, 78, 42);
    });
  } else {
    type(kind === "store" ? "Studi di" : "Forme", 52, 285, 111, "#F5F5F7", "Georgia");
    type(kind === "store" ? "materia." : "digitali.", 52, 390, 111, "#D5C4F8", "Georgia");
    type(kind === "store" ? "Collezione dimostrativa" : "Prototipo di una homepage", 55, 465, 23, "#BDB2CE");
    ink.strokeStyle = "#8B72BB";
    ink.strokeRect(56, 511, 171, 45);
    type(kind === "store" ? "Vedi collezione" : "Esplora il sito", 74, 540, 20, "#F5F5F7");
  }
  return finish();
}

function panelArt(kind, width, height) {
  const texture = sampleScreen(kind);
  return mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
}

function browserModel() {
  const group = new THREE.Group();
  const chrome = roundedPlate(3.00, 1.91, .104, .10, titanium);
  chrome.position.z = -.087;
  const browser = new THREE.Group();
  const housing = roundedPlate(2.95, 1.86, .115, .085, graphite);
  const image = panelArt("web", 2.80, 1.75);
  image.position.z = .061;
  browser.add(housing, image);
  const mobile = new THREE.Group();
  mobile.position.set(1.35, -.34, .43);
  mobile.rotation.y = -.12;
  const phone = roundedPlate(.70, 1.39, .083, .10, titanium);
  const screen = roundedPlate(.654, 1.344, .086, .08, graphite);
  screen.position.z = .010;
  const view = panelArt("mobile", .583, .99);
  view.position.set(0, .005, .058);
  mobile.add(phone, screen, view);
  const cameraSlot = roundedPlate(.18,.022,.005,.01,satin);
  cameraSlot.position.set(0,.592,.056);
  mobile.add(cameraSlot);
  group.add(chrome,browser,mobile);
  return group;
}

function storeModel() {
  const group = new THREE.Group();
  const tablet = new THREE.Group();
  const base = roundedPlate(2.78,1.77,.12,.064,graphite);
  const image = panelArt("store",2.65,1.65);
  image.position.z=.071;
  tablet.add(base,image);
  group.add(tablet);
  for (let i=0; i<2; i++) {
    const card = new THREE.Group();
    card.position.set(.78+i*.49,-.49+i*.26,.48-i*.20);
    const face=roundedPlate(.69,.91,.08,.08,i?glass:graphite);
    const product=mesh(new THREE.DodecahedronGeometry(.21,0),i?pale:lacquer,0,.098,.09);
    const line=roundedPlate(.35,.023,.009,.009,pale);
    line.position.set(-.067,-.23,.052);
    card.add(face,product,line);
    group.add(card);
  }
  return group;
}

function identityModel() {
  const group = new THREE.Group();
  const casing=roundedPlate(2.68,1.72,.091,.065,graphite);
  const specimen=panelArt("brand",2.57,1.60);
  specimen.position.z=.056;
  const swatch = new THREE.Group();
  for(const [i, material] of [graphite,lacquer,pale].entries()){
    const color=roundedPlate(.80,.25,.083,.045,material);
    color.position.set(1.01+i*.20,-.63+i*.18,.24+i*.16);
    color.rotation.z=-.23+i*.18;
    swatch.add(color);
  }
  group.add(casing,specimen,swatch);
  return group;
}

function automationModel() {
  const group = new THREE.Group();
  const stages = [[-1.10,-.42,.24],[0,.13,.01],[1.10,.64,-.23]];
  stages.forEach(([x,y,z],i) => {
    const node=new THREE.Group();
    const base=roundedPlate(.92,.62,.12,.075,titanium);
    const inset=roundedPlate(.84,.54,.055,.06,satin);
    inset.position.z=.068;
    node.add(base,inset);
    for(let j=0;j<3;j++){
      const rule=roundedPlate(.44-j*.11,.027,.014,.009,j===0?pale:lacquer);
      rule.position.set(-j*.058,.114-j*.11,.11);
      node.add(rule);
    }
    node.position.set(x,y,z);
    group.add(node);
    if(i>0){
      const [px,py,pz]=stages[i-1];
      group.add(thread([[px+.46,py,pz],[x-.58,py,pz],[x-.58,y,z],[x-.46,y,z]]));
    }
  });
  return group;
}

function serviceScene(root) {
  const models = [browserModel(), storeModel(), identityModel(), automationModel()];
  root.add(...models);
  models.forEach((model, index) => {
    model.scale.setScalar(index ? .001 : 1);
    model.visible = index === 0;
  });
  let separation = 0;
  return ({ selected, time, delta, still, expanded }) => {
    separation = still ? Number(expanded) : lerp(separation, Number(expanded), 1-Math.exp(-7*delta));
    for (const [index, model] of models.entries()) {
      const active = selected === index;
      const size = still ? Number(active) : lerp(model.scale.x, active ? 1 : .001, 1 - Math.exp(-14*delta));
      model.scale.setScalar(size);
      model.visible = size > .025;
      model.rotation.y = -.29 + sin(time*.64)*.27 + (1-size)*.9 - separation*.37;
      model.rotation.x = -.17 + sin(time*.71)*.075 + separation*.15;
      model.position.y = .11*sin(time*1.14) - (1-size)*.47;
      model.children.forEach((part, i) => {
        part.userData.rest ??= part.position.clone();
        part.position.copy(part.userData.rest);
        const layer = i/(model.children.length-1)-.5;
        part.position.x += separation*layer*.60;
        part.position.y -= separation*layer*.37;
        part.position.z += separation*layer*1.35;
      });
    }
  };
}

function atmosphere() {
  const uniforms = {
    time: { value: 0 }, shot: { value: 0 }, aspect: { value: 1 },
    focus: { value: new THREE.Vector2(.68,.53) }, theme: { value: 0 },
    soft: { value: new THREE.Color("#B49AF5") }, violet: { value: new THREE.Color("#8054E9") }
  };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 view;void main(){view=uv;gl_Position=vec4(position.xy,.99,1.);}`,
    fragmentShader: `
      varying vec2 view;
      uniform float time, shot, aspect, theme;
      uniform vec2 focus;
      uniform vec3 soft, violet;
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){
        vec2 p=(view-focus)*vec2(aspect,1.);
        float shear=.12*sin(time*.31+theme*.83);
        vec2 curve=vec2(p.x,p.y+p.x*shear);
        float mist=exp(-dot(curve*vec2(.94,1.68),curve*vec2(.94,1.68))*6.4);
        float swell=exp(-abs(curve.y-.14*sin(curve.x*4.+time*.27))*13.)*exp(-abs(curve.x)*3.1);
        float ribbon=exp(-abs(curve.y-.22*sin(curve.x*3.4+theme+time*.15))*31.)*mist;
        vec2 starfield=(view-.01*vec2(time*.23,shot))*vec2(aspect,1.)*33.;
        vec2 cell=floor(starfield);
        vec2 star=vec2(hash(cell),hash(cell+7.61))*.72+.14;
        float dotLight=exp(-length(fract(starfield)-star)*24.)*smoothstep(.59,.99,hash(cell+9.2));
        float wash=exp(-abs(curve.y+.25+curve.x*.11)*14.)*mist;
        vec3 color=mix(violet,soft,.39+shot*.21);
        float alpha=mist*.15+swell*.10+ribbon*.036+dotLight*.24+wash*.046;
        gl_FragColor=vec4(color,min(.46,alpha));
        #include <colorspace_fragment>
      }`
  });
  const veil = mesh(new THREE.PlaneGeometry(2, 2), material);
  veil.frustumCulled = false;
  veil.renderOrder = -10;
  return veil;
}

function sculptureSheet() {
  const positions=[], texture=[], faces=[];
  const rows=96, columns=38;
  for(let row=0; row<=rows; row++){
    const height=row/rows;
    for(let column=0; column<=columns; column++){
      const span=column/columns;
      const length=height-.5;
      const fold=span-.5;
      const pinch=Math.exp(-((height-.53)**2)*25);
      const width=2.28*(.83-.48*pinch+.13*cos(length*PI));
      const twist=.30+1.1*Math.tanh(length*4.8);
      const crest=.35*sin(height*PI*1.7)-.98*length;
      const pleat=.25*cos(fold*PI*2.1)+.20*sin(fold*PI*4.0+.45)+.072*sin(fold*PI*8.0);
      positions.push(length*4.65+fold*.31,
        crest+fold*width*cos(twist)-pleat*sin(twist),
        fold*width*sin(twist)+pleat*cos(twist)+.20*sin(height*PI*2.0));
      texture.push(span,height);
      if(row<rows && column<columns){
        const k=row*(columns+1)+column;
        faces.push(k,k+1,k+columns+1,k+1,k+columns+2,k+columns+1);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(texture,2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

function projectScene(root, view, ambient = false) {
  const uniforms={
    time:{value:0}, backlight:{value:0}, trail:{value:0}, wave:{value:0},
    pointer:{value:new THREE.Vector2()},
    tint:{value:new THREE.Color("#7945F2")}, pearl:{value:new THREE.Color("#DCD0FF")}
  };
  const material=new THREE.ShaderMaterial({
    uniforms, side:THREE.DoubleSide, transparent:true, forceSinglePass:true,
    vertexShader:`
      varying vec2 grain; varying vec3 positionView, smoothNormal;
      uniform float time, trail, wave;
      uniform vec2 pointer;
      void main(){
        grain=uv;
        vec3 p=position;
        float grip=exp(-pow((p.x-pointer.x*2.6)*1.12,2.));
        float recoil=sin(uv.y*16.-time*6.)*wave*.32;
        p+=normal*(.058*sin(uv.y*8.+uv.x*3.+time*.9)+recoil+pointer.y*grip*.40);
        p.y+=trail*sin(uv.y*6.+uv.x*3.)*.23;
        p.x+=trail*p.x*.18;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        positionView=mv.xyz;
        smoothNormal=normalMatrix*normal;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 grain; varying vec3 positionView, smoothNormal;
      uniform float time, backlight, trail, wave;
      uniform vec3 tint, pearl;
      uniform vec2 pointer;
      void main(){
        vec3 v=normalize(-positionView);
        vec3 normal=normalize(smoothNormal);
        if(dot(normal,v)<0.) normal=-normal;
        vec3 flex=normalize(cross(dFdx(positionView),dFdy(positionView)));
        vec3 n=normalize(mix(normal,flex,.12));
        vec3 reflected=reflect(-v,n);
        float rim=pow(1.-abs(dot(n,v)),3.2);
        float key=exp(-pow((reflected.y-.38+pointer.y*.28+reflected.x*.22)*3.1,2.));
        key*=smoothstep(-.53,.39,reflected.z);
        float silver=exp(-pow((reflected.y-.52+pointer.y*.35-reflected.x*.31)*5.5,2.));
        silver*=smoothstep(-.25,.55,reflected.z);
        float flank=exp(-pow((reflected.x-.62+pointer.x*.40)*3.8,2.));
        float edge=pow(abs(grain.x*2.-1.),18.);
        float pulse=pow(.5+.5*sin(grain.y*16.-time*6.),5.)*wave;
        vec3 color=vec3(.004,.001,.012)+tint*(.065+key*.84+flank*.24+rim*.28);
        vec3 reflection=mix(pearl,tint,.31);
        color+=reflection*(silver*(.50+backlight*.56)+rim*edge*(.16+backlight*.40));
        color+=tint*(pulse*.68+trail*edge*.28);
        float fadeEnds=smoothstep(0.,.09,grain.y)*smoothstep(0.,.12,1.-grain.y);
        if(fadeEnds<.01) discard;
        gl_FragColor=vec4(color,fadeEnds);
        #include <colorspace_fragment>
      }`
  });
  const sculpture = new THREE.Group();
  sculpture.scale.setScalar(ambient ? 1.48 : .86);
  sculpture.add(mesh(sculptureSheet(), material));
  if (ambient) {
    sculpture.position.set(.66,-.20,0);
    root.add(sculpture);
    return ({ time }) => {
      view.camera.position.set(0,.35,8.4);
      sculpture.rotation.set(.16+sin(time*.24)*.12, -.16+sin(time*.30)*.22, -.28);
      uniforms.time.value = time*.66;
      uniforms.backlight.value = .45;
    };
  }
  const count=630;
  const particles = new Float32Array(count*3);
  const original = new Float32Array(particles.length);
  for (let i = 0; i < count; i++) {
    const phi = i * 2.399963;
    const y = 1 - 2*(i + .5)/count;
    const width = Math.sqrt(1-y*y);
    original.set([cos(phi)*width*(.72+.28*sin(i*3.94)**2), y, sin(phi)*width], i*3);
  }
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(particles, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", positions);
  const dust = new THREE.PointsMaterial({ color: lilac, size: .017, transparent: true, opacity: .78, depthWrite:false });
  const cloud = new THREE.Points(geometry, dust);
  cloud.frustumCulled = false;
  root.add(sculpture,cloud);
  let spread = 0;
  let focus = 0;
  const selectedColor = new THREE.Color();
  return ({ selected, time, delta, still, pointer, pulse, color }) => {
    const fade = still ? 1 : 1 - Math.exp(-5.3*delta);
    spread = lerp(spread, selected === 2 ? 1 : 0, fade);
    focus = lerp(focus, selected === 1 ? 1 : 0, fade);
    view.camera.position.z = lerp(view.camera.position.z, selected === 0 ? 6.8 : 7.45, fade);
    sculpture.rotation.set(.15+spread*.28+pointer.y*.16, -.20+sin(time*.53)*.21+focus*.56+pointer.x*.23, -.28+spread*.28);
    uniforms.time.value=time;
    uniforms.backlight.value=clamp(focus+pointer.x*.18,0,1);
    uniforms.trail.value=spread;
    uniforms.wave.value=pulse;
    uniforms.pointer.value.copy(pointer);
    selectedColor.set(color);
    uniforms.tint.value.lerp(selectedColor, fade);
    dust.color.copy(uniforms.tint.value).lerp(white, .30);
    dust.opacity=spread*.59+pulse*.35;
    for (let i = 0; i < particles.length; i+=3) {
      const x=original[i], y=original[i+1], z=original[i+2];
      const flow=1.95*y;
      const coil=sin(flow*1.65-time*1.9)+cos(i*2.4)*.68;
      const wake=.35+spread*.68+pulse*.85;
      particles[i]=flow+x*wake*.66;
      particles[i+1]=-.41*flow+coil*wake*.4+pointer.y*z*.42;
      particles[i+2]=z*wake*.82+sin(flow*2+time)*.39;
    }
    positions.needsUpdate = true;
  };
}


/* ELVORA crystal helix: faceted, refractive jewelry-like geometry matching reference video. */
function crystalHelixScene(root, view) {
  const sculpture = new THREE.Group();
  root.add(sculpture);

  const makeCrystalMaterial = (isRung = false) => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    forceSinglePass: true,
    side: THREE.DoubleSide,
    uniforms: {
      tint: { value: new THREE.Color("#7945f2") },
      clock: { value: 0 },
      lightMode: { value: 0 },
      trailMode: { value: 0 },
      pulse: { value: 0 },
      wavePhase: { value: -10 },
      isRung: { value: isRung ? 1.0 : 0.0 }
    },
    vertexShader: `
      varying vec3 viewPoint;
      varying vec3 localPoint;
      varying vec3 gemColor;
      varying float facetSeed;
      varying float alongT;
      attribute float aSeed;
      attribute float aAlong;
      void main() {
        vec4 p = vec4(position, 1.0);
        gemColor = vec3(1.0);
        facetSeed = aSeed;
        alongT = aAlong;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          facetSeed = float(gl_InstanceID) * 1.6180339;
          alongT = (p.x + 2.8) / 5.6;
        #endif
        #ifdef USE_INSTANCING_COLOR
          gemColor = instanceColor;
        #endif
        localPoint = p.xyz;
        vec4 mv = modelViewMatrix * p;
        viewPoint = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 viewPoint;
      varying vec3 localPoint;
      varying vec3 gemColor;
      varying float facetSeed;
      varying float alongT;
      uniform vec3 tint;
      uniform float clock, lightMode, trailMode, pulse, wavePhase, isRung;

      float band(float v, float p, float w) {
        float x = (v - p) * w;
        return exp(-x * x);
      }

      vec3 studioEnv(vec3 d) {
        d = normalize(d);
        // Sharp studio softboxes & diamond light caustics
        float key = band(d.y + 0.32 * d.x, 0.52, 16.0) * smoothstep(-0.25, 0.72, d.z);
        float stripL = band(d.x - 0.18 * d.y, -0.68, 26.0) * smoothstep(-0.7, 0.5, d.y);
        float stripR = band(d.x + 0.24 * d.y, 0.64, 22.0) * smoothstep(-0.6, 0.6, d.y);
        float topRim = band(d.y - 0.35 * d.z, 0.76, 18.0);
        float botRim = band(d.y + 0.42 * d.z, -0.58, 15.0) * smoothstep(-0.5, 0.8, d.x);
        float soft = band(d.y + 0.15 * d.z, 0.12, 3.4) * smoothstep(-0.6, 0.85, d.x);
        float glint1 = pow(max(0.0, dot(d, normalize(vec3(-0.58, 0.68, 0.45)))), 64.0);
        float glint2 = pow(max(0.0, dot(d, normalize(vec3(0.64, -0.45, 0.62)))), 48.0);

        vec3 col = vec3(0.015, 0.012, 0.032) + soft * mix(vec3(0.08, 0.10, 0.18), tint, 0.45);
        col += vec3(1.0, 0.99, 1.0) * (key * 1.65 + stripL * 1.25 + stripR * 0.95 + topRim * 1.1 + glint1 * 2.4 + glint2 * 1.5);
        col += vec3(0.62, 0.84, 1.0) * (stripR * 0.65 + glint2 * 0.9);
        col += mix(vec3(0.66, 0.42, 0.98), tint, 0.55) * (botRim * 1.05 + soft * 0.35);
        return col;
      }

      void main() {
        vec3 v = normalize(-viewPoint);
        // Flat faceted normal via screen-space derivatives
        vec3 n = normalize(cross(dFdx(viewPoint), dFdy(viewPoint)));
        if (dot(n, v) < 0.0) n = -n;

        float facing = clamp(dot(n, v), 0.0, 1.0);
        float fresnel = pow(1.0 - facing, 2.35);

        // Diamond-like dispersion (high IOR ~ 1.75 - 1.88)
        vec3 r = reflect(-v, n);
        vec3 tR = refract(-v, n, 1.0 / 1.72);
        vec3 tG = refract(-v, n, 1.0 / 1.78);
        vec3 tB = refract(-v, n, 1.0 / 1.85);

        // Internal facet bounce
        vec3 facetTilt = normalize(vec3(
          sin(facetSeed * 12.9898 + n.x * 7.0),
          cos(facetSeed * 78.233 + n.y * 9.0),
          sin(facetSeed * 39.425 + n.z * 8.0)
        ));
        vec3 internalDir = normalize(refract(-v, normalize(n + facetTilt * 0.22), 1.0 / 1.76));

        vec3 ref = studioEnv(r);
        vec3 refr = vec3(studioEnv(tR).r, studioEnv(tG).g, studioEnv(tB).b);
        vec3 internal = studioEnv(internalDir);

        // Prismatic rainbow fire inside facets
        float fireAngle = dot(n, vec3(0.577)) * 9.0 + facetSeed * 3.1 + clock * 0.35;
        vec3 prismFire = 0.5 + 0.5 * cos(fireAngle + vec3(0.0, 2.1, 4.2));
        float fireMask = pow(max(0.0, sin(fireAngle * 1.7 + facing * 5.0)), 6.0);

        // Crisp facet edge highlight
        float edgeGlow = smoothstep(0.58, 0.98, 1.0 - facing);

        // Base crystal tint: translucent ice-lavender/amethyst for strands, clear quartz-ice for rungs
        vec3 baseTint = mix(vec3(0.78, 0.84, 0.98), tint, isRung > 0.5 ? 0.32 : 0.52);
        baseTint = mix(baseTint, gemColor, 0.38);

        vec3 color = vec3(0.012, 0.010, 0.024);
        // Deep internal refraction
        color += refr * baseTint * (0.58 + lightMode * 0.22);
        // Internal facet reflections (gives the crushed-diamond sparkle inside the strands)
        color += internal * mix(vec3(0.88, 0.92, 1.0), baseTint, 0.45) * (0.48 + 0.28 * fireMask);
        // Iridescent dispersion fire
        color += prismFire * fireMask * mix(vec3(0.85, 0.92, 1.0), tint, 0.35) * (0.34 + lightMode * 0.32);
        // Sharp exterior specular reflection
        color += ref * (0.55 + fresnel * 1.15 + lightMode * 0.35);
        // Bright crystal edge rim
        color += mix(vec3(0.86, 0.90, 1.0), tint, 0.25) * edgeGlow * (0.34 + lightMode * 0.22);

        // Traveling wave luminescence when "Genera un'onda" is clicked
        float waveDist = abs(alongT - wavePhase);
        float waveBand = exp(-waveDist * waveDist * 28.0) * pulse;
        color += mix(vec3(0.95, 0.97, 1.0), tint, 0.35) * waveBand * 1.35;
        color += tint * pulse * 0.14;

        float lum = dot(color, vec3(0.2126, 0.7152, 0.0722));
        float opacity = clamp(0.54 + lum * 0.52 + fresnel * 0.32 + edgeGlow * 0.16, 0.52, 0.99);
        gl_FragColor = vec4(color, opacity);
        #include <colorspace_fragment>
      }
    `
  });

  const material = makeCrystalMaterial(false);
  const crossMaterial = makeCrystalMaterial(true);

  // Build faceted crystal double-helix strands with sculpted diamond-cut segments
  const rungs = 20;
  const spineSteps = 128;
  const radialSteps = 8; // Octagonal faceted cross-section for sharp light catch

  // Baguette / emerald-cut crystal prism geometry for the rungs
  const baguetteProfile = [
    new THREE.Vector2(0.0, -0.50),
    new THREE.Vector2(0.58, -0.50),
    new THREE.Vector2(0.96, -0.38),
    new THREE.Vector2(1.00, -0.10),
    new THREE.Vector2(1.00, 0.10),
    new THREE.Vector2(0.96, 0.38),
    new THREE.Vector2(0.58, 0.50),
    new THREE.Vector2(0.0, 0.50)
  ];
  const gemGeometry = new THREE.LatheGeometry(baguetteProfile, 6);
  gemGeometry.computeVertexNormals();

  // Central connector collar for each rung pair (like the video's joined crystal rods)
  const collarGeometry = new THREE.CylinderGeometry(1.05, 1.05, 1.0, 6);
  const bridges = new THREE.InstancedMesh(gemGeometry, crossMaterial, rungs * 2);
  bridges.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bridges.frustumCulled = false;
  sculpture.add(bridges);

  const collars = new THREE.InstancedMesh(collarGeometry, crossMaterial, rungs);
  collars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  collars.frustumCulled = false;
  sculpture.add(collars);

  // Build faceted crystal spine meshes with per-vertex facet seed for genuine gem brilliance
  const spines = [];
  for (let s = 0; s < 2; s++) {
    const geometry = new THREE.BufferGeometry();
    const vertCount = (spineSteps + 1) * radialSteps;
    const data = new Float32Array(vertCount * 3);
    const seeds = new Float32Array(vertCount);
    const alongs = new Float32Array(vertCount);
    const indices = [];

    for (let i = 0; i <= spineSteps; i++) {
      const t = i / spineSteps;
      for (let j = 0; j < radialSteps; j++) {
        const idx = i * radialSteps + j;
        seeds[idx] = ((i * 7 + j * 13 + s * 29) % 37) / 37.0;
        alongs[idx] = t;
      }
    }

    for (let i = 0; i < spineSteps; i++) {
      for (let j = 0; j < radialSteps; j++) {
        const a = i * radialSteps + j;
        const b = i * radialSteps + (j + 1) % radialSteps;
        const c = a + radialSteps;
        const d = b + radialSteps;
        if ((i + j) % 2 === 0) {
          indices.push(a, b, c, b, d, c);
        } else {
          indices.push(a, d, c, a, b, d);
        }
      }
    }

    geometry.setAttribute("position", new THREE.BufferAttribute(data, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    geometry.setAttribute("aAlong", new THREE.BufferAttribute(alongs, 1));
    geometry.setIndex(indices);

    const spine = new THREE.Mesh(geometry, material);
    spine.frustumCulled = false;
    sculpture.add(spine);
    spines.push({ geometry, data });
  }

  // Secondary inner crystal facet cluster nodes along the strands (recreates the jagged crystal cluster look in the video)
  const clusterCount = 84;
  const clusterGeo = new THREE.OctahedronGeometry(1, 0);
  const clusters = new THREE.InstancedMesh(clusterGeo, material, clusterCount);
  clusters.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  clusters.frustumCulled = false;
  sculpture.add(clusters);

  // Floating micro-diamond dust particles
  const sparkCount = 240;
  const sparkArray = new Float32Array(sparkCount * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkArray, 3).setUsage(THREE.DynamicDrawUsage));
  const sparks = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({
      color: 0xe6dcff,
      size: 0.015,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  sparks.frustumCulled = false;
  sculpture.add(sparks);

  // 4-point star specular glints on crystal edges (just like the video's bright white lens flares)
  const glintCount = 24;
  const glintGeometry = new THREE.BufferGeometry();
  const glintPositions = new Float32Array(glintCount * 3);
  const glintPhases = new Float32Array(glintCount);
  for (let i = 0; i < glintCount; i++) glintPhases[i] = i * 1.913;
  glintGeometry.setAttribute("position", new THREE.BufferAttribute(glintPositions, 3).setUsage(THREE.DynamicDrawUsage));
  glintGeometry.setAttribute("aPhase", new THREE.BufferAttribute(glintPhases, 1));

  const glintMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      glow: { value: 0.85 },
      tint: { value: new THREE.Color(0xf6f2ff) },
      clock: { value: 0 }
    },
    vertexShader: `
      attribute float aPhase;
      varying float shimmer;
      uniform float clock;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        float s = 0.5 + 0.5 * sin(clock * 2.6 + aPhase);
        shimmer = pow(s, 5.0);
        gl_Position = projectionMatrix * p;
        gl_PointSize = clamp((92.0 * (0.4 + 0.8 * shimmer)) / -p.z, 2.0, 22.0);
      }
    `,
    fragmentShader: `
      uniform float glow;
      uniform vec3 tint;
      varying float shimmer;
      void main() {
        vec2 q = abs(gl_PointCoord - 0.5);
        float starH = exp(-q.x * 52.0) * exp(-q.y * 5.5);
        float starV = exp(-q.y * 52.0) * exp(-q.x * 5.5);
        float diag = exp(-abs(q.x - q.y) * 34.0) * exp(-(q.x + q.y) * 14.0) * 0.45;
        float core = exp(-length(q) * 15.0);
        float alpha = (starH + starV + diag + core * 0.95) * glow * shimmer;
        gl_FragColor = vec4(tint, clamp(alpha, 0.0, 1.0));
      }
    `
  });
  const glints = new THREE.Points(glintGeometry, glintMaterial);
  glints.frustumCulled = false;
  sculpture.add(glints);

  const yAxis = new THREE.Vector3(0, 1, 0);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3();
  const normal = new THREE.Vector3(), binormal = new THREE.Vector3(), vertex = new THREE.Vector3();
  const direction = new THREE.Vector3(), quat = new THREE.Quaternion(), twist = new THREE.Quaternion();
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
  const selectedColor = new THREE.Color("#7945f2"), chosen = new THREE.Color();
  const ice = new THREE.Color(), accent = new THREE.Color(), paint = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };

  const sparklePositions = Array.from({ length: sparkCount }, (_, i) => ({
    t: (i * 0.61803398875) % 1,
    phase: i * 2.399963,
    radius: 0.78 + ((i * 19) % 23) / 23 * 0.78
  }));

  let focus = 0, trail = 0, spinAngle = 0, spinBoost = 0, waveTravel = -0.3;
  const activePointer = new THREE.Vector2();

  function point(t, strand, out, spin, pulse, stretch) {
    const lengthSpan = 5.45 + stretch * 0.62;
    const x = (t - 0.5) * lengthSpan;
    const turns = 1.95;
    const phi = (t * turns - 0.18) * Math.PI * 2 + spin + strand * Math.PI;
    // Traveling wave crest along the helix when "Genera un'onda" is triggered
    const waveBump = pulse * Math.exp(-Math.pow((t - waveTravel) * 4.8, 2.0));
    const swell = 0.64 + 0.045 * Math.sin(t * 10.0 - spin * 0.8) + waveBump * 0.14;
    const ripple = 0.055 * Math.sin(t * 6.5 - spin * 0.7) + waveBump * 0.16 * Math.sin(t * 18.0 - spin * 2.0);
    // Subtle cursor magnetic pull
    const cursorInfluence = Math.exp(-Math.pow((t - 0.5 - activePointer.x * 0.30) * 3.8, 2.0));
    const py = Math.cos(phi) * swell + ripple + activePointer.y * 0.22 * cursorInfluence;
    const pz = Math.sin(phi) * swell + activePointer.x * 0.12 * cursorInfluence;
    out.set(x, py, pz);
  }

  function setGem(target, index, from, to, width, rotation) {
    mid.copy(from).add(to).multiplyScalar(0.5);
    direction.subVectors(to, from);
    const length = direction.length();
    if (length < 1e-5) return;
    quat.setFromUnitVectors(yAxis, direction.normalize());
    twist.setFromAxisAngle(yAxis, rotation);
    quat.multiply(twist);
    scale.set(width, length * 1.04, width);
    matrix.compose(mid, quat, scale);
    target.setMatrixAt(index, matrix);
  }

  function hue(t, out) {
    out.copy(selectedColor).getHSL(hsl);
    const shifted = (hsl.h + Math.sin(t * 6.8) * 0.055 + 1.0) % 1.0;
    return out.setHSL(shifted, Math.max(0.14, hsl.s * 0.65), 0.66 + Math.sin(t * 12.4) * 0.07);
  }

  return ({ selected, time, delta, still, pointer, pulse, color }) => {
    const dt = still ? 0 : Math.min(delta, 0.05);
    const blend = still ? 1 : 1 - Math.exp(-6.0 * dt);

    focus = lerp(focus, selected === 1 ? 1 : 0, blend);
    trail = lerp(trail, selected === 2 ? 1 : 0, blend);
    activePointer.lerp(pointer, blend);
    chosen.set(color);
    selectedColor.lerp(chosen, blend);

    // Fast spin wave burst matching the reference video when "Genera un'onda" is clicked
    if (!still) {
      if (pulse > 0.85) {
        spinBoost = Math.max(spinBoost, pulse * 7.8);
        waveTravel = -0.15;
      }
      spinBoost *= Math.exp(-2.35 * dt);
      waveTravel += dt * 1.45;
      const baseSpeed = 0.52 + focus * 0.22 + trail * 0.18;
      spinAngle += dt * (baseSpeed + spinBoost);
    }

    const elapsed = still ? 0 : time;

    // Diagonal orientation matching the video (bottom-left to top-right across the left stage)
    sculpture.rotation.set(
      0.16 + activePointer.y * 0.18,
      -0.14 + Math.sin(elapsed * 0.35) * 0.12 + focus * 0.28 + activePointer.x * 0.24,
      0.86 + trail * 0.05 - activePointer.x * 0.06
    );
    sculpture.scale.setScalar(0.92);

    view.camera.position.z = lerp(view.camera.position.z, selected === 0 ? 7.45 : 7.85, blend);
    view.camera.position.y = lerp(view.camera.position.y, 0.35, blend);

    for (const mat of [material, crossMaterial]) {
      mat.uniforms.tint.value.copy(selectedColor);
      mat.uniforms.clock.value = elapsed;
      mat.uniforms.lightMode.value = focus;
      mat.uniforms.trailMode.value = trail;
      mat.uniforms.pulse.value = pulse;
      mat.uniforms.wavePhase.value = waveTravel;
    }

    ice.copy(selectedColor).lerp(new THREE.Color("#e8f8ff"), 0.72);
    accent.copy(selectedColor).lerp(new THREE.Color("#fff4ff"), 0.82);

    // Update sculpted crystal strands
    for (let strand = 0; strand < 2; strand++) {
      const { geometry, data } = spines[strand];
      for (let i = 0; i <= spineSteps; i++) {
        const t = i / spineSteps;
        point(t, strand, mid, spinAngle, pulse, trail);
        point(Math.max(0, t - 0.002), strand, a, spinAngle, pulse, trail);
        point(Math.min(1, t + 0.002), strand, b, spinAngle, pulse, trail);
        direction.subVectors(b, a).normalize();

        const theta = (t * 1.95 - 0.18) * Math.PI * 2 + spinAngle + strand * Math.PI;
        normal.set(0, Math.cos(theta), Math.sin(theta));
        normal.addScaledVector(direction, -normal.dot(direction)).normalize();
        binormal.crossVectors(direction, normal).normalize();

        // Faceted, jewel-cut thickness variation along the strand
        const facetStep = Math.floor(i / 2);
        const radius = 0.132 + 0.028 * Math.sin(facetStep * 1.85 + strand * 0.9) ** 2;
        for (let j = 0; j < radialSteps; j++) {
          const phi = (j / radialSteps) * Math.PI * 2 + (facetStep % 2) * (Math.PI / radialSteps);
          const rr = radius * (0.90 + 0.18 * Math.abs(Math.sin(facetStep * 2.31 + j * 1.97)));
          vertex.copy(mid)
            .addScaledVector(normal, Math.cos(phi) * rr)
            .addScaledVector(binormal, Math.sin(phi) * rr);
          data.set([vertex.x, vertex.y, vertex.z], (i * radialSteps + j) * 3);
        }
      }
      geometry.attributes.position.needsUpdate = true;
    }

    // Update baguette crystal rungs & center collars
    for (let j = 0; j < rungs; j++) {
      const t = (j + 0.5) / rungs;
      point(t, 0, a, spinAngle, pulse, trail);
      point(t, 1, b, spinAngle, pulse, trail);
      const seam = a.clone().lerp(b, 0.5);
      const leftEnd = a.clone().lerp(seam, 0.94);
      const rightEnd = b.clone().lerp(seam, 0.94);

      const rodWidth = 0.056 + 0.008 * Math.sin(j * 1.4) ** 2;
      setGem(bridges, j * 2, a, leftEnd, rodWidth, j * 0.52 + spinAngle * 0.25);
      setGem(bridges, j * 2 + 1, rightEnd, b, rodWidth, j * 0.74 - spinAngle * 0.25);

      // Center crystal joint sleeve
      const collarStart = a.clone().lerp(b, 0.465);
      const collarEnd = a.clone().lerp(b, 0.535);
      setGem(collars, j, collarStart, collarEnd, rodWidth * 1.24, j * 0.4);

      hue(t, paint).lerp(ice, 0.48);
      bridges.setColorAt(j * 2, paint);
      collars.setColorAt(j, paint);
      hue(t + 0.09, paint).lerp(accent, 0.52);
      bridges.setColorAt(j * 2 + 1, paint);
    }
    bridges.instanceMatrix.needsUpdate = true;
    if (bridges.instanceColor) bridges.instanceColor.needsUpdate = true;
    collars.instanceMatrix.needsUpdate = true;
    if (collars.instanceColor) collars.instanceColor.needsUpdate = true;

    // Update faceted crystal cluster accents along both strands
    for (let k = 0; k < clusterCount; k++) {
      const strand = k % 2;
      const t = ((Math.floor(k / 2) + 0.35) / (clusterCount / 2));
      point(t, strand, mid, spinAngle, pulse, trail);
      const angle = k * 2.17 + spinAngle * 0.5;
      const offsetR = 0.085 + (k % 5) * 0.012;
      a.set(
        mid.x + Math.cos(k * 3.1) * 0.03,
        mid.y + Math.cos(angle) * offsetR,
        mid.z + Math.sin(angle) * offsetR
      );
      quat.setFromEuler(new THREE.Euler(k * 1.1, k * 2.3 + spinAngle * 0.3, k * 0.7));
      const s = 0.068 + (k % 4) * 0.018;
      scale.set(s * 1.35, s * 0.85, s * 0.95);
      matrix.compose(a, quat, scale);
      clusters.setMatrixAt(k, matrix);
      hue(t + strand * 0.15, paint).lerp(ice, 0.35);
      clusters.setColorAt(k, paint);
    }
    clusters.instanceMatrix.needsUpdate = true;
    if (clusters.instanceColor) clusters.instanceColor.needsUpdate = true;

    // Update ambient stardust
    sparks.material.color.copy(selectedColor).lerp(white, 0.68);
    sparks.material.opacity = 0.22 + trail * 0.36 + pulse * 0.22;
    sparklePositions.forEach((p, i) => {
      const j = i * 3;
      const t = p.t;
      const flow = t * 2.0 * Math.PI * 1.95 + spinAngle * 0.65 + p.phase;
      const r = p.radius * (1.0 + trail * 0.22 + pulse * 0.24);
      sparkArray[j] = (t - 0.5) * (5.8 + trail * 0.65) + 0.11 * Math.sin(elapsed * 0.65 + p.phase);
      sparkArray[j + 1] = Math.cos(flow) * r + 0.10 * Math.sin(t * 9.0 - elapsed * 0.7);
      sparkArray[j + 2] = Math.sin(flow) * r;
    });
    sparkGeo.attributes.position.needsUpdate = true;

    // Update 4-point star specular glints along the crystal ridges
    glintMaterial.uniforms.tint.value.copy(selectedColor).lerp(white, 0.85);
    glintMaterial.uniforms.clock.value = elapsed + spinAngle * 0.6;
    glintMaterial.uniforms.glow.value = 0.65 + focus * 0.55 + pulse * 0.55;
    for (let i = 0; i < glintCount; i++) {
      const t = (i + 0.5) / glintCount;
      point(t, i % 2, a, spinAngle, pulse, trail);
      glintPositions.set([a.x, a.y + 0.04, a.z + 0.12], i * 3);
    }
    glintGeometry.attributes.position.needsUpdate = true;
  };
}

function planDevice(kind,width,laptop=false) {
  const group=new THREE.Group();
  const height=width*.65;
  const frame=roundedPlate(width,height,.092,.092,titanium);
  const bezel=roundedPlate(width-.072,height-.069,.026,.067,graphite);
  bezel.position.z=.050;
  const screen=panelArt(kind,width-.15,height-.14);
  screen.position.z=.068;
  group.add(frame,bezel,screen);
  if(laptop){
    const deck=roundedPlate(width+.08,width*.475,.095,.086,titanium);
    deck.rotation.x=-PI/2;
    deck.position.set(0,-height*.5-.026,width*.233);
    group.add(deck);
    const keyboard=roundedPlate(width*.83,width*.215,.016,.045,satin);
    keyboard.rotation.x=-PI/2;
    keyboard.position.set(0,deck.position.y+.052,width*.143);
    group.add(keyboard);
    const keyGeometry=new THREE.BoxGeometry(width*.045,.013,width*.031);
    const keys=new THREE.InstancedMesh(keyGeometry,graphite,52);
    const matrix=new THREE.Matrix4();
    for(let i=0;i<52;i++){
      matrix.makeTranslation(((i%13)-6)*width*.061,deck.position.y+.066,width*(.067+Math.floor(i/13)*.050));
      keys.setMatrixAt(i,matrix);
    }
    keys.instanceMatrix.needsUpdate=true;
    group.add(keys);
    const trackpad=roundedPlate(width*.25,width*.101,.014,.028,satin);
    trackpad.rotation.x=-PI/2;
    trackpad.position.set(0,deck.position.y+.050,width*.349);
    group.add(trackpad);
  }
  return {group,screen,kind};
}

function pricingScene(root) {
  const devices=[planDevice("agenda",2.70),planDevice("site-preview",2.70),planDevice("app",2.84,true)];
  for(const [index,{group}] of devices.entries()){
    group.scale.setScalar(index ? .001 : 1);
    root.add(group);
  }
  const layouts=[
    [[0,.01,0,1.12], [1.12,.1,-.38,0], [1,-.6,-.38,0]],
    [[-1.10,.15,-.15,.77], [1.08,-.13,.14,.77], [1,-.6,-.38,0]],
    [[-1.23,.82,-.34,.66], [1.23,.82,-.34,.66], [0,-.31,.28,.70]]
  ];
  return ({selected,time,delta,still,demoStep})=>{
    const blend=still?1:1-Math.exp(-7*delta);
    for(const [index,{group,screen,kind}] of devices.entries()){
      const [x,y,z,scale]=layouts[selected][index];
      group.scale.setScalar(lerp(group.scale.x,Math.max(.001,scale),blend));
      group.visible=group.scale.x>.018;
      group.position.set(lerp(group.position.x,x,blend),lerp(group.position.y,y+sin(time*.61+index)*.027,blend),lerp(group.position.z,z,blend));
      group.rotation.set(index===2?-.08:-.035,index===0? .12 : index===1?-.10:.05,0);
      const texture=sampleScreen(index===selected && demoStep>0 ? kind+"-active" : kind);
      if(screen.material.map!==texture)screen.material.map=texture;
    }
  };
}

function processScene(root) {
  const layers=new THREE.Group();
  const guides=new THREE.LineBasicMaterial({color:lilac,transparent:true,opacity:.26});
  const boundary=new THREE.LineBasicMaterial({color:lilac,transparent:true,opacity:.78});
  layers.add(thread([[-1.59,-.60,-.99],[1.59,-.60,-.99],[1.59,-.60,.99],[-1.59,-.60,.99],[-1.59,-.60,-.99]],boundary));
  const sizes=[[2.93,.17],[1.88,.75],[.91,.75],[.91,.34],[.91,.34],[.91,.34]];
  const modules=sizes.map(([width,depth],i)=>{
    const module=new THREE.Group();
    const pane=roundedPlate(width,depth,.028,.04,glass);
    pane.rotation.x=-PI/2;
    module.add(pane);
    const x=width/2,z=depth/2;
    module.add(thread([[-x,.019,-z],[x,.019,-z],[x,.019,z],[-x,.019,z],[-x,.019,-z]],boundary));
    if(i===2){
      module.add(thread([[-x,.028,z],[x,.028,-z]],guides),thread([[-x,.028,-z],[x,.028,z]],guides));
    }else{
      for(let line=0;line<(i===1?4:1);line++){
        const extent=width*(.63-line*.095);
        const track=-z+depth*.30+line*depth*.14;
        module.add(thread([[-x+.10,.028,track],[-x+.10+extent,.028,track]],line===0?boundary:guides));
      }
    }
    layers.add(module);
    return module;
  });
  for(let n=0;n<9;n++){
    const x=-1.42+n*.35;
    layers.add(thread([[x,-.596,-.92],[x,-.596,.92]],guides));
  }
  for(let n=0;n<5;n++){
    const z=-.78+n*.39;
    layers.add(thread([[-1.48,-.596,z],[1.48,-.596,z]],guides));
  }
  root.add(layers);
  const arrangements=[
    [[0,-.12,-.90],[-.49,.16,-.16],[1.10,-.04,-.20],[-1.04,-.22,.69],[0,.05,.79],[1.04,-.23,.71]],
    [[0,-.39,-.80],[-.53,-.20,-.16],[1.00,-.20,-.16],[-1.01,-.27,.62],[0,-.27,.62],[1.01,-.27,.62]],
    [[0,-.56,-.80],[-.53,-.56,-.16],[1.00,-.56,-.16],[-1.01,-.56,.62],[0,-.56,.62],[1.01,-.56,.62]]
  ];
  return ({selected,time,delta,still})=>{
    const blend=still?1:1-Math.exp(-7*delta);
    layers.rotation.set(.29,-.40,.17);
    layers.position.y=-.06+sin(time*.72)*.045;
    modules.forEach((module,i)=>{
      const [x,y,z]=arrangements[selected][i];
      module.position.set(lerp(module.position.x,x,blend),lerp(module.position.y,y,blend),lerp(module.position.z,z,blend));
      module.rotation.y=lerp(module.rotation.y,selected===0?(i%2?.10:-.08):0,blend);
    });
    guides.opacity=selected===1?.40:.22;
  };
}

function contactScene(root) {
  const sculpture = new THREE.Group();
  const uniforms = {
    time:{value:0}, charge:{value:0}, saved:{value:0}, plan:{value:0},
    tint:{value:new THREE.Color("#8054E9")}, pearl:{value:new THREE.Color("#E8DDFB")}
  };
  const material = new THREE.ShaderMaterial({
    uniforms, side:THREE.DoubleSide, transparent:true, depthWrite:false,
    vertexShader:`
      varying vec2 fiber;
      varying vec3 normalView, eye;
      uniform float time, charge, plan;
      void main(){
        fiber=uv;
        vec3 p=position;
        p.y+=sin(uv.x*7.5-time*.88)*sin(uv.x*3.14159)*(.044+charge*.081+plan*.12);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        normalView=normalize(normalMatrix*normal);
        eye=normalize(-mv.xyz);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 fiber;
      varying vec3 normalView, eye;
      uniform vec3 tint, pearl;
      uniform float time, charge, saved, plan;
      void main(){
        vec3 n=normalize(normalView), v=normalize(eye);
        float fresnel=pow(1.-abs(dot(n,v)),2.15);
        vec3 key=normalize(vec3(-.43,.68,.67));
        float satin=pow(abs(dot(n,key)),2.6);
        float spec=pow(abs(dot(n,normalize(v+key))),25.);
        float bands=pow(.5+.5*sin(fiber.y*288.+sin(fiber.x*13.)*.92),14.);
        float edge=pow(abs(fiber.y*2.-1.),17.);
        float beam=exp(-pow((fiber.x-fract(time*.112+.34))*5.2,2.));
        float taper=smoothstep(.0,.11,fiber.x)*(1.-smoothstep(.88,1.,fiber.x));
        vec3 color=mix(tint*(.24+plan*.28),pearl,.18+fresnel*.39+satin*.26);
        color+=pearl*(spec*.53+edge*.46+bands*.29+beam*(.17+charge*.31+saved*.16));
        gl_FragColor=vec4(color,taper*(.28+fresnel*.30+satin*.21+edge*.15+bands*.12));
        #include <colorspace_fragment>
      }`
  });
  const length = 100;
  const width = 24;
  for (let layer=0;layer<3;layer++) {
    const position=[], uv=[], indices=[];
    for (let along=0;along<=length;along++) {
      const t=along/length;
      const taper=sin(t*PI)**.81;
      for (let across=0;across<=width;across++) {
        const u=across/width;
        const angle=.43+2.6*t+.57*sin(t*5.2)+layer*.45;
        const thickness=(u-.5)*taper*(.88-layer*.16);
        const x=(t-.5)*(4.59-layer*.22);
        const y=.32*sin(t*6.28+.18+layer*.71)+.22*(t-.5)+thickness*cos(angle)+(layer-1)*.21*taper;
        const z=.59*sin(t*4.9+layer*.67)+thickness*sin(angle);
        position.push(x,y,z);
        uv.push(t,u);
        if(along<length && across<width){
          const a=along*(width+1)+across;
          indices.push(a,a+1,a+width+1,a+1,a+width+2,a+width+1);
        }
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(position,3));
    geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    sculpture.add(mesh(geometry,material));
  }
  root.add(sculpture);
  return ({ selected, time, delta, still, completed, plan }) => {
    uniforms.time.value=time;
    const blend=still?1:1-Math.exp(-5*delta);
    uniforms.charge.value=lerp(uniforms.charge.value,selected/3,blend);
    uniforms.saved.value=lerp(uniforms.saved.value,Number(completed),blend);
    uniforms.plan.value=lerp(uniforms.plan.value,plan/3,blend);
    sculpture.rotation.set(.06,-.13+sin(time*.47)*.13,.14);
  };
}

const models = {
  services: serviceScene, projects: crystalHelixScene, showcase: (root, view) => projectScene(root, view, true),
  pricing: pricingScene, studio: processScene, contact: contactScene
};
const descriptions = [
  "Partiamo dai tuoi obiettivi e da ciò di cui ha bisogno chi userà il sito.",
  "Definiamo la direzione visiva, la struttura delle pagine e il comportamento delle interazioni.",
  "Costruiamo il sito e verifichiamo come si usa su desktop, mobile e tastiera."
];
const projectDescriptions = [
  "Cristalli in movimento, intrecci luminosi e riflessi che seguono il tuo gesto.",
  "La doppia elica cattura la luce e rivela riflessi iridescenti.",
  "La forma si allunga e lascia dietro di sé una scia di luce."
];
const planDemos = [
  [["Prenota una consulenza","Scegli l’orario più comodo per te.",""]],
  [["Il sito che presenta la tua attività","Apri la sezione servizi del sito dimostrativo.","Esplora i servizi"],
   ["Servizi in primo piano","La schermata passa dalla homepage alla presentazione dei servizi.","Torna alla home"]],
  [["Un’app per gestire gli ordini","Apri un ordine dimostrativo dal pannello di gestione.","Apri un ordine"],
   ["Dettagli dell’ordine","Prodotti, stato e spedizione riuniti in un’unica vista. Nessun acquisto effettuato.","Torna al pannello"]]
];
const processOutputs = [
  ["Da cosa partiamo","Obiettivi, pubblico e contenuti"],
  ["Cosa progettiamo","Struttura delle pagine e prototipo"],
  ["Cosa consegniamo","Sito navigabile e verificato"]
];

export function mountExperiences(reducedMotion, projectForm) {
  const previews = Array.from(document.querySelectorAll("[data-experience]")).filter(element => element.querySelector(".experience-stage canvas")).map(element => {
    const stage = element.querySelector(".experience-stage");
    const canvas = stage.querySelector("canvas");
    const caption = stage.querySelector("[data-scene-caption]");
    return { element, stage, canvas, caption,
      kind: element.dataset.experience, pointer: new THREE.Vector2(), easedPointer: new THREE.Vector2(),
      selected: 0, time: 0, orbit: 0, easedOrbit: 0, drag: null, expanded: false, completed: false, pulse: 0 };
  });

  const packageLink = document.querySelector("#choose-package");
  const packageField = projectForm.elements.namedItem("pacchetto");
  const pricing = previews.find(preview => preview.kind === "pricing");
  const services = previews.find(preview => preview.kind === "services");
  const contact = previews.find(preview => preview.kind === "contact");
  const project = previews.find(preview => preview.kind === "projects");
  const projectColor = document.querySelector("#project-color");
  const desktopLayout = matchMedia("(min-width: 801px)");
  const projectDescription = document.querySelector("#project-detail");
  const demoTitle = document.querySelector("#plan-demo-title");
  const demoStatus = document.querySelector("#plan-demo-status");
  const demoAction = document.querySelector("#plan-demo-action");
  const demoLabel = document.querySelector("#plan-demo-label");
  const planBooking = document.querySelector("#plan-booking");
  const processOutput = document.querySelector("#process-output");
  let demoStep = 0;
  function showPlanDemo() {
    const [title, status, action] = planDemos[pricing.selected][demoStep];
    const isBooking = pricing.selected === 0;
    planBooking.hidden = !isBooking;
    demoLabel.hidden = isBooking;
    demoAction.hidden = isBooking;
    bindText(demoTitle, title);
    bindText(demoStatus, status);
    bindText(demoAction, action);
  }
  demoAction.addEventListener("click", () => {
    demoStep=(demoStep+1)%planDemos[pricing.selected].length;
    showPlanDemo();
    focusPreview(pricing);
  });
  const plans = ["Essential", "Professional", "Elite"];
  const planDetails = Array.from(pricing.element.querySelectorAll(".plan-comparison > div"));
  packageLink.addEventListener("click", () => {
    packageField.value = plans[pricing.selected];
    packageField.dispatchEvent(new Event("change", { bubbles: true }));
  });
  packageField.addEventListener("change", () => focusPreview(contact));

  const visibility = new Set();
  let renderer;
  let roomLight;
  let unavailable = false;
  let frame = 0;
  let lastFrame = 0;
  let frameTimer = 0;
  let wakeUntil = 0;
  let active;
  let preferred;

  function queueDraw() {
    if (frame || frameTimer || !visibility.size || unavailable || document.hidden) return;
    const delay=lastFrame ? Math.max(0,16.67-(performance.now()-lastFrame)-8) : 0;
    if (delay<=0) frame=requestAnimationFrame(draw);
    else frameTimer=setTimeout(()=>{
      frameTimer=0;
      if (visibility.size && !unavailable && !document.hidden) frame=requestAnimationFrame(draw);
    },delay);
  }
  function schedule() {
    wakeUntil=performance.now()+1200;
    if (document.hidden || !visibility.size) {
      clearTimeout(frameTimer); frameTimer=0;
      if (frame) cancelAnimationFrame(frame);
      frame=0; lastFrame=0;
      return;
    }
    queueDraw();
  }

  function focusPreview(preview) {
    if (!preview) return;
    preview.snapshot = null;
    if (visibility.has(preview)) preferred = preview;
    schedule();
  }

  document.addEventListener("elvora-language-change", () => {
    for (const kind of sampleScreens.keys()) sampleScreen(kind, true);
    for (const preview of previews) {
      preview.snapshot = null;
      if (preview.caption) {
        const label = preview.element.querySelector("[data-choice=\"" + preview.selected + "\"] strong");
        if (label) bindText(preview.caption, () => label.textContent);
      }
    }
    schedule();
  });

  const expand = document.querySelector("#explode-service");
  projectColor.addEventListener("input", () => focusPreview(project));
  document.querySelector("#project-pulse").addEventListener("click", () => {
    project.pulse = 1;
    focusPreview(project);
  });
  expand.addEventListener("click", () => {
    services.expanded = !services.expanded;
    expand.setAttribute("aria-pressed", String(services.expanded));
    bindText(expand, services.expanded ? "Ricomponi i livelli" : "Separa i livelli");
    focusPreview(services);
  });

  for (const preview of previews) {
    if (preview.kind === "showcase") continue;
    const choices = Array.from(preview.element.querySelectorAll("[data-choice]"));
    choices.forEach(button => button.addEventListener("click", () => {
      preview.selected = Number(button.dataset.choice);
      for (const choice of choices) choice.setAttribute("aria-pressed", String(choice === button));
      if (preview.caption) bindText(preview.caption, () => button.querySelector("strong").textContent);
      if (preview.kind === "projects") {
        bindText(projectDescription, projectDescriptions[preview.selected]);
        preview.pulse = .46;
      }
      if (preview.kind === "studio") {
        bindText(document.querySelector("#process-detail"), descriptions[preview.selected]);
        const [label, output] = processOutputs[preview.selected];
        bindText(processOutput.querySelector("span"), label);
        bindText(processOutput.querySelector("strong"), output);
      }
      if (preview.kind === "pricing") {
        demoStep=0;
        showPlanDemo();
        bindText(packageLink, () => t("Scegli") + " " + plans[preview.selected]);
        for (const detail of planDetails) detail.hidden = detail.id !== button.getAttribute("aria-controls");
      }
      focusPreview(preview);
    }));
    preview.stage.addEventListener("pointermove", event => {
      const bounds = preview.stage.getBoundingClientRect();
      preview.pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1,
        1 - (event.clientY - bounds.top) / bounds.height * 2);
      if (preview.drag?.id === event.pointerId) {
        preview.orbit = preview.drag.orbit + (event.clientX-preview.drag.start)*.011;
      }
      schedule();
    }, { passive: true });
    preview.stage.addEventListener("pointerdown", event => {
      if (event.button !== 0 || event.target.closest("button")) return;
      preview.drag = { id: event.pointerId, start: event.clientX, orbit: preview.orbit };
      preview.stage.setPointerCapture(event.pointerId);
      preview.stage.classList.add("dragging");
      focusPreview(preview);
    });
    for (const name of ["pointerleave", "pointerup", "pointercancel", "lostpointercapture"]) {
      preview.stage.addEventListener(name, () => {
        preview.drag = null;
        preview.stage.classList.remove("dragging");
        preview.pointer.set(0, 0);
        schedule();
      });
    }
  }

  const byStage = new Map(previews.map(preview => [preview.stage, preview]));
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const preview = byStage.get(entry.target);
      if (entry.isIntersecting) visibility.add(preview);
      else {
        visibility.delete(preview);
        if (preferred === preview) preferred = null;
      }
    }
    schedule();
  });
  const sizeObserver = new ResizeObserver(schedule);
  for (const { stage } of previews) {
    observer.observe(stage);
    sizeObserver.observe(stage);
  }
  addEventListener("scroll", () => {
    if (!preferred?.drag) preferred = null;
    schedule();
  }, { passive: true });
  reducedMotion.addEventListener("change", schedule);
  document.addEventListener("visibilitychange", schedule);

  function initialize(preview) {
    const scene = new THREE.Scene();
    roomLight ??= studioEnvironment();
    scene.environment = roomLight;
    scene.environmentIntensity = .67;
    const camera = new THREE.PerspectiveCamera(36, 1, .1, 30);
    camera.position.set(0, 1.46, 6.58);
    camera.lookAt(0, 0, 0);
    const root = new THREE.Group();
    const key = new THREE.DirectionalLight(white, 2.7);
    key.position.set(-3, 3, 4);
    const rim = new THREE.DirectionalLight(lilac, 2.8);
    rim.position.set(4, 2, -3);
    const veil = atmosphere();
    scene.add(veil, root, key, rim, new THREE.HemisphereLight(lilac, 0x17171d, 1.38));
    const view = { scene, camera, root, key, veil };
    preview.view = view;
    preview.update = models[preview.kind](root, view);
  }

  function renderPreview(preview, clientWidth, clientHeight, delta, still, snapshot = false) {
    const density = Math.min(devicePixelRatio, snapshot ? 1 : 1.4,
      Math.max(1,Math.sqrt((snapshot ? 480_000 : 1_600_000) / (clientWidth * clientHeight))));
    const width = Math.max(1, Math.round(clientWidth * density));
    const height = Math.max(1, Math.round(clientHeight * density));
    const { domElement } = renderer;
    if (domElement.width !== width || domElement.height !== height) renderer.setSize(width, height, false);
    const { stage, pointer, easedPointer } = preview;
    if (!preview.view) initialize(preview);
    const { scene, camera, root, veil } = preview.view;
    const bounds = stage.getBoundingClientRect();
    const passage = clamp((innerHeight-bounds.top)/(innerHeight+bounds.height), 0, 1);
    const approach = sin(passage*PI);
    const desktop = desktopLayout.matches;
    const subject = desktop && preview.kind === "showcase" ? .70 : desktop && preview.kind !== "contact"
      ? preview.element.classList.contains("scene-right") ? preview.kind === "pricing" ? .70 : .73 : .29 : .50;
    const cursorShift = still ? 0 : easedPointer.x*.022+(passage-.5)*.045;
    const x = subject+cursorShift;
    if (!still) preview.time += delta;
    easedPointer.lerp(pointer, 1-Math.exp(-8*delta));
    preview.easedOrbit = still ? preview.orbit : lerp(preview.easedOrbit, preview.orbit, 1-Math.exp(-12*delta));
    root.rotation.x = still ? 0 : easedPointer.y*.25 + (passage-.5)*.48;
    const composed = preview.kind === "pricing" || preview.kind === "studio";
    const orbit = composed ? clamp(preview.easedOrbit,-.72,.72) : preview.easedOrbit;
    root.rotation.y = orbit + (still ? 0 : easedPointer.x*.34 + (passage-.5)*(composed?.44:1.02));
    root.rotation.z = still ? 0 : (passage-.5)*.16;
    const framing = preview.kind === "pricing" ? clientWidth < 1120 ? 46 : 40 : preview.kind === "contact" ? 35 : 0;
    camera.fov = Math.max(framing, still ? 36 : 41-approach*12, 31/(width/height));
    camera.setViewOffset(width, height, (.5-x)*width, composed ? height*.095 : 0, width, height);
    veil.material.uniforms.time.value = preview.time;
    veil.material.uniforms.shot.value = still ? .5 : approach;
    veil.material.uniforms.aspect.value = width/height;
    veil.material.uniforms.focus.value.set(x,.53);
    veil.material.uniforms.theme.value = preview.selected;
    preview.pulse *= still ? .65 : Math.exp(-2.15*delta);
    preview.update({ selected: preview.selected, time: preview.time, delta, still, pointer: easedPointer, color: projectColor.value,
      completed: preview.completed, expanded: preview.expanded, pulse: preview.pulse, plan: packageField.selectedIndex, demoStep });
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    stage.classList.add("ready");
    if (snapshot) {
      const { canvas } = preview;
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d")?.drawImage(domElement, 0, 0);
      preview.snapshot = { width: clientWidth, height: clientHeight };
    }
  }

  function draw(now) {
    frame = 0;
    if (document.hidden || unavailable) { lastFrame = 0; return; }
    const visible = [];
    for (const preview of visibility) {
      const canvas = preview === active ? renderer.domElement : preview.canvas;
      const bounds = canvas.getBoundingClientRect();
      const height = Math.min(bounds.bottom, innerHeight) - Math.max(bounds.top, 0);
      const width = Math.min(bounds.right, innerWidth) - Math.max(bounds.left, 0);
      if (height > 0 && width > 0 && canvas.clientWidth && canvas.clientHeight) {
        visible.push({ preview, area: width * height, width: canvas.clientWidth, height: canvas.clientHeight });
      }
    }
    if (!visible.length) { lastFrame = 0; return; }
    const next = visible.find(item => item.preview === preferred) ??
      visible.reduce((largest, item) => item.area > largest.area ? item : largest);
    if (!renderer) {
      try {
        const canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        renderer = studioRenderer(canvas);
        renderer.domElement.addEventListener("webglcontextlost", event => {
          event.preventDefault();
          unavailable = true;
        });
        renderer.domElement.addEventListener("webglcontextrestored", () => { unavailable = false; schedule(); });
      } catch {
        unavailable = true;
        return;
      }
    }
    if (active !== next.preview) {
      if (active) renderer.domElement.replaceWith(active.canvas);
      next.preview.canvas.replaceWith(renderer.domElement);
      active = next.preview;
      lastFrame = 0;
    }

    const delta = lastFrame ? Math.min((now - lastFrame) / 1000, .15) : 1 / 60;
    lastFrame = now;
    const still = reducedMotion.matches;
    // Secondary panels keep a still image so only one WebGL canvas animates.
    const secondary = visible.find(({preview, area, width, height}) => preview !== active &&
      area >= Math.min(36_000, width * height * .2) &&
      (preview.snapshot?.width !== width || preview.snapshot?.height !== height));
    if (secondary) renderPreview(secondary.preview, secondary.width, secondary.height, delta, still, true);
    renderPreview(active, next.width, next.height, delta, still);
    if ((!still && now < wakeUntil) || secondary) queueDraw();
    else lastFrame=0;
  }

  const required = Array.from(projectForm.querySelectorAll("[required]"));
  function updateProject() {
    if (!contact) return;
    contact.completed = false;
    contact.selected = required.filter(field => field.validity.valid && field.value.trim()).length;
    focusPreview(contact);
  }
  projectForm.addEventListener("input", updateProject);
  updateProject();
  return {
    completeProject() {
      if (!contact) return;
      contact.completed = true;
      focusPreview(contact);
    }
  };
}
