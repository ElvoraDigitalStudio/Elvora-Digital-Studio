import { bindText } from "./language.js?v=lamp-8e33354";
import { api, retryKey, withButton } from "./support-shared.js";
import { createLaptop } from "./scenes.js?v=lamp-8e33354";

import { mountExperiences } from "./experiences.js?v=lamp-8e33354";

const topbar = document.querySelector("#topbar");
const hero = document.querySelector(".hero-scroll");
const heroPanel = document.querySelector(".hero");
const heroArt = document.querySelector("#laptop-art");
const oceanStage = document.querySelector("#ocean-stage");
const intro = document.querySelector(".hero-copy");
const jellySection = document.querySelector("#immersione");
const nav = document.querySelector("#navigation");
const headerBrand = topbar.querySelector(".brand");
const menu = document.querySelector(".menu");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function setMenu(open) {
  nav.dataset.open = String(open);
  menu.setAttribute("aria-expanded", String(open));
  bindText(menu, open ? "Chiudi" : "Menu");
}

menu.addEventListener("click", () => setMenu(nav.dataset.open !== "true"));
nav.addEventListener("click", event => {
  if (event.target.closest("a")) setMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && nav.dataset.open === "true") {
    setMenu(false);
    menu.focus();
  }
});

const logo = new Image();
function transparentWordmark(source) {
  const canvas = document.createElement("canvas");
  canvas.width = source.naturalWidth;
  canvas.height = source.naturalHeight;
  const paint = canvas.getContext("2d", { willReadFrequently: true });
  paint.drawImage(source, 0, 0);
  const image = paint.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  let left = canvas.width, right = 0, top = canvas.height, bottom = 0;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const pixel = (y * canvas.width + x) * 4;
      const light = Math.max(data[pixel], data[pixel+1], data[pixel+2]);
      const coverage = Math.min(1, Math.max(0, (light - 7) / 22));
      data[pixel+3] *= coverage;
      if (light > 36 && data[pixel+3]) {
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
  }
  if (left >= right || top >= bottom) return source.src;
  paint.putImageData(image, -left, -top);
  const trimmed = document.createElement("canvas");
  trimmed.width = right - left + 1;
  trimmed.height = bottom - top + 1;
  trimmed.getContext("2d").drawImage(canvas, 0, 0);
  return trimmed.toDataURL("image/png");
}
logo.addEventListener("load", () => {
  let wordmark = logo.src;
  try { wordmark = transparentWordmark(logo); }
  catch { /* The unaltered logo remains available if pixel access is restricted. */ }
  for (const element of document.querySelectorAll("[data-brand]")) {
    element.src = element.hasAttribute("data-wordmark") ? wordmark : logo.src;
    element.hidden = false;
  }
  for (const placeholder of document.querySelectorAll("[data-brand-caption]")) placeholder.hidden = true;
});
logo.src = new URL("./assets/elvora-logo.png", import.meta.url).href;

let laptop;
let ocean;
const oceanStatus = document.querySelector("#jelly-status");
document.querySelector("#ocean").addEventListener("webglcontextlost", () => {
  bindText(oceanStatus, "Ripristino della scena 3D…");
});
const oceanObserver = new IntersectionObserver(async ([entry]) => {
  if (!entry.isIntersecting) return;
  oceanObserver.disconnect();
  try {
    const { createOcean } = await import("./ocean.js?v=lamp-8e33354");
    ocean = createOcean(oceanStage, document.querySelector("#ocean"), reducedMotion);
    ocean.whenReady.catch(error => {
      bindText(oceanStatus, "Anteprima statica. La scena 3D non è disponibile.");
      console.warn("Caricamento della medusa non riuscito", error);
    });
    scheduleScrollUpdate();
  } catch (error) {
    bindText(oceanStatus, "Anteprima statica. La scena 3D non è disponibile.");
    console.warn("Scena marina non disponibile", error);
  }
}, { rootMargin: "130px" });
oceanObserver.observe(oceanStage);
try {
  laptop = createLaptop(heroArt, document.querySelector("#laptop"), logo, reducedMotion);
} catch (error) {
  heroArt.classList.add("unavailable");
  console.warn("Scena portatile non disponibile", error);
}

const clampProgress = value => Math.min(1, Math.max(0, value));

function phase(value, from, to) {
  const part = clampProgress((value - from) / (to - from));
  return part * part * (3 - 2 * part);
}

function scrollTravel() {
  return Math.max(1, hero.offsetHeight - heroPanel.offsetHeight);
}

const sections = Array.from(nav.querySelectorAll("a"), link => [link, document.querySelector(link.hash)]);

function updateScroll() {
  const progress = clampProgress(-hero.getBoundingClientRect().top / scrollTravel());
  const navHeight = topbar.offsetHeight;
  const position = navHeight + 44;
  let current = "#home";
  for (const [link, section] of sections) {
    if (section.getBoundingClientRect().top <= position) current = link.hash;
  }
  const introLayer = laptop ? phase(progress, .34, .78) : 1;
  const revealed = introLayer > .87 || hero.getBoundingClientRect().bottom <= innerHeight;
  const concealed = !revealed && !!laptop;
  nav.inert = menu.inert = headerBrand.inert = concealed;
  topbar.classList.toggle("intro-concealed", concealed);
  topbar.classList.toggle("scrolled", window.scrollY > 24);
  const jellyBounds = jellySection.getBoundingClientRect();
  ocean?.setProgress(clampProgress(-jellyBounds.top / Math.max(1, jellyBounds.height - oceanStage.clientHeight)));
  laptop?.setProgress(progress);
  heroPanel.style.setProperty("--hero-progress", progress.toFixed(3));
  heroPanel.style.setProperty("--intro-layer", introLayer.toFixed(3));
  intro.inert = introLayer < .15;
  for (const [link] of sections) {
    if (link.hash === current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

let scrollFrame = 0;
function scheduleScrollUpdate() {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    updateScroll();
  });
}

addEventListener("scroll", scheduleScrollUpdate, { passive: true });
addEventListener("resize", scheduleScrollUpdate);
reducedMotion.addEventListener("change", scheduleScrollUpdate);
updateScroll();

document.querySelector("#jelly-swim").addEventListener("click", () => ocean?.swim());

document.querySelector("#laptop").addEventListener("webglcontextlost", event => {
  event.preventDefault();
  heroArt.classList.remove("ready");
  heroArt.classList.add("unavailable");
});

const projectForm = document.querySelector("#project-form");
const packagePicker = projectForm.querySelector(".package-picker");
const packageSelect = packagePicker.querySelector("select");
const packageTrigger = packagePicker.querySelector("#package-trigger");
const packageMenu = packagePicker.querySelector("#package-options");
const packageValue = packagePicker.querySelector("#package-value");
const prices = Array.from(document.querySelectorAll("#prezzi .price"));
const packageChoices = Array.from(packageSelect.options, (option, index) => {
  const choice = document.createElement("div");
  choice.id = "package-option-" + index;
  choice.className = "package-option";
  choice.setAttribute("role", "option");
  const icon = document.createElement("span");
  icon.className = "package-icon";
  icon.setAttribute("aria-hidden", "true");
  const name = document.createElement("span");
  bindText(name, () => option.label);
  choice.append(icon, name);
  if (index) {
    const price = document.createElement("small");
    bindText(price, () => prices[index - 1].textContent.trim());
    choice.append(price);
  }
  packageMenu.append(choice);
  return choice;
});

let activePackage = 0;
function highlightPackage(index) {
  activePackage = Math.max(0, Math.min(index, packageChoices.length - 1));
  for (const [position, choice] of packageChoices.entries()) {
    choice.toggleAttribute("data-active", position === activePackage);
  }
  packageTrigger.setAttribute("aria-activedescendant", packageChoices[activePackage].id);
}
function syncPackage() {
  bindText(packageValue, () => packageSelect.selectedOptions[0].label);
  packageTrigger.dataset.plan = packageSelect.selectedIndex;
  for (const [position, choice] of packageChoices.entries()) {
    choice.setAttribute("aria-selected", String(position === packageSelect.selectedIndex));
  }
  if (!packageMenu.hidden) highlightPackage(packageSelect.selectedIndex);
}
function showPackages(show) {
  packageMenu.hidden = !show;
  packageTrigger.setAttribute("aria-expanded", String(show));
  if (show) highlightPackage(packageSelect.selectedIndex);
  else packageTrigger.removeAttribute("aria-activedescendant");
}
function choosePackage(index) {
  packageSelect.selectedIndex = index;
  packageSelect.dispatchEvent(new Event("input", { bubbles: true }));
  packageSelect.dispatchEvent(new Event("change", { bubbles: true }));
  showPackages(false);
  packageTrigger.focus();
}
packageTrigger.addEventListener("click", () => showPackages(packageMenu.hidden));
packageTrigger.addEventListener("keydown", event => {
  const { key } = event;
  if (key === "Tab") { showPackages(false); return; }
  if (key === "Escape" && !packageMenu.hidden) {
    event.preventDefault();
    showPackages(false);
  } else if (key === "ArrowDown" || key === "ArrowUp") {
    event.preventDefault();
    if (packageMenu.hidden) showPackages(true);
    else highlightPackage(activePackage + (key === "ArrowDown" ? 1 : -1));
  } else if (!packageMenu.hidden && (key === "Home" || key === "End")) {
    event.preventDefault();
    highlightPackage(key === "Home" ? 0 : packageChoices.length - 1);
  } else if (!packageMenu.hidden && (key === "Enter" || key === " ")) {
    event.preventDefault();
    choosePackage(activePackage);
  } else if (key.length === 1 && key !== " " && !event.ctrlKey && !event.altKey && !event.metaKey) {
    const index = Array.from(packageSelect.options).findIndex(option => option.label.toLowerCase().startsWith(key.toLowerCase()));
    if (index < 0) return;
    event.preventDefault();
    if (packageMenu.hidden) showPackages(true);
    highlightPackage(index);
  }
});
packageMenu.addEventListener("pointerdown", event => { if (event.pointerType === "mouse") event.preventDefault(); });
for (const [index, choice] of packageChoices.entries()) {
  choice.addEventListener("pointermove", event => { if (event.pointerType === "mouse") highlightPackage(index); });
  choice.addEventListener("click", () => choosePackage(index));
}
document.addEventListener("pointerdown", event => { if (!packagePicker.contains(event.target)) showPackages(false); });
packageSelect.addEventListener("change", syncPackage);
packagePicker.querySelector("label").htmlFor = packageTrigger.id;
syncPackage();
packageTrigger.hidden = false;
packageSelect.hidden = true;

projectForm.addEventListener("pointermove", event => {
  if (reducedMotion.matches || event.pointerType !== "mouse") return;
  const rect = projectForm.getBoundingClientRect();
  projectForm.style.setProperty("--form-light-x", (event.clientX - rect.left) + "px");
  projectForm.style.setProperty("--form-light-y", (event.clientY - rect.top) + "px");
});
const experiences = mountExperiences(reducedMotion, projectForm);
const contactVideo = document.querySelector(".contact-video");
if (contactVideo) {
  let lampVisible = false;
  function refreshContactVideo() {
    if (lampVisible && !document.hidden) {
      if (reducedMotion.matches) {
        contactVideo.pause();
        contactVideo.preload = "metadata";
      } else {
        contactVideo.play().catch(() => {});
      }
    } else {
      contactVideo.pause();
    }
  }
  new IntersectionObserver(([entry]) => {
    lampVisible = entry.isIntersecting;
    refreshContactVideo();
  }, { threshold: 0.1 }).observe(contactVideo);
  document.addEventListener("visibilitychange", refreshContactVideo);
  reducedMotion.addEventListener("change", refreshContactVideo);
}

const projectSubmit = document.querySelector("#project-submit");
const projectStatus = document.querySelector("#project-status");
const onGitHubPages = ["https://elvoradigitalstudio.github.io", "https://elvorastudio.it"].includes(location.origin);
const contactEndpoint = document.documentElement.hasAttribute("data-contact-api") ? "/api/contatti"
  : onGitHubPages ? "https://elvora-digital-studio.flaviapia2003.chatgpt.site/api/contatti" : null;
const contactKey = retryKey();
projectForm.hidden = !contactEndpoint;
projectSubmit.hidden = !contactEndpoint;
const projectOptions = document.querySelector("#project-options");
projectOptions.hidden = Boolean(contactEndpoint);

projectForm.addEventListener("submit", event => {
  event.preventDefault();
  if (!contactEndpoint) return;
  const data = Object.fromEntries(new FormData(projectForm));
  const request = { name: data.nome.trim(), email: data.email.trim(), phone: data.telefono.trim(),
    plan: data.pacchetto, message: data.progetto.trim(), website: data.website };
  withButton(projectSubmit, async () => {
    bindText(projectStatus, "Invio della richiesta…");
    const key = contactKey(JSON.stringify(request));
    const result = await api(contactEndpoint, { ...request, key });
    if (result.ok !== true) throw new Error("Impossibile inviare la richiesta. Riprova tra poco.");
    contactKey.clear(key);
    const current = Object.fromEntries(new FormData(projectForm));
    if (Object.keys(data).every(field => data[field] === current[field])) {
      projectForm.reset();
      syncPackage();
      projectForm.dispatchEvent(new Event("input", { bubbles: true }));
      experiences.completeProject();
    }
    projectOptions.hidden = true;
    bindText(projectStatus, "Richiesta inviata. Ti risponderemo via email.");
  }, failure => {
    projectOptions.hidden = false;
    bindText(projectStatus, failure.message);
  });
});

/* Cinematic portfolio: slow automatic concave semicircle with direct drag. */
{
 const reel=document.querySelector(".project-reel");
 if(reel&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
  const sticky=reel.querySelector(".reel-sticky"),stage=reel.querySelector(".reel-frames"),cards=[...reel.querySelectorAll(".reel-frame")],dots=[...reel.querySelectorAll(".reel-progress button")],number=reel.querySelector("#reel-number");
  reel.classList.add("is-reel");
  const pause=document.createElement("button");pause.type="button";pause.className="reel-pause";pause.textContent="Pausa";pause.setAttribute("aria-label","Metti in pausa il carosello");reel.querySelector(".reel-bottom").insertBefore(pause,reel.querySelector(".reel-progress"));
  const hint=reel.querySelector(".reel-hint");if(hint)hint.textContent="Trascina per esplorare";
  const accents=cards.map(()=>{const el=document.createElement("li");el.className="reel-orbit-accent";el.setAttribute("aria-hidden","true");stage.append(el);return el;});
  const tau=2*Math.PI,step=tau/cards.length,wrap=a=>((a+Math.PI)%tau+tau)%tau-Math.PI;
  let phase=step/2,angle=phase,active=-1,paused=false,keyboardFocus=false,visible=false,previous=0,raf=0,frameTimer=0,drag=null,suppressClickUntil=0;
  function render(now){
    raf=0;
    if(previous&&!drag&&now-previous<31){queue();return;}
    const dt=previous?Math.min((now-previous)/1000,.1):0;previous=now;
    if(!paused&&!drag&&!keyboardFocus)phase+=dt*.115;
    angle+=(phase-angle)*Math.min(1,dt*(drag?18:10)+.025);
    const w=stage.clientWidth,h=stage.clientHeight,mobile=w<700;
    // The viewer is INSIDE the semicircle: center sits furthest away, edges advance.
    const rx=Math.min(w*.49,1150),depth=Math.min(w*.25,420),rise=Math.min(h*.15,mobile?35:88);
    const limit=mobile?1.49:1.52; let closest=Infinity,front=0;
    function place(el,raw,ornament,i){
      const a=wrap(raw),c=Math.cos(a),s=Math.sin(a),abs=Math.abs(a);
      if(!ornament&&abs<closest){closest=abs;front=i;}
      const alpha=Math.max(0,Math.min(1,(limit-abs)/.24)),shown=alpha>.015;
      const x=rx*s,z=-depth*c,y=rise*(1-c)-rise*.25;
      const scale=.94+.06*(1-c);
      el.style.visibility=shown?"visible":"hidden";
      el.style.opacity=String(alpha*(.83+.17*(1-c)));
      el.style.transform="translate(-50%,-50%) translate3d("+x+"px,"+y+"px,"+z+"px) rotateY("+(-s*57)+"deg) scale("+scale+")";
      el.style.zIndex=String(10+Math.round((1-c)*100));
      if(!ornament){el.inert=!shown||alpha<.3;el.style.pointerEvents=shown&&alpha>=.3?"auto":"none";el.setAttribute("aria-hidden",String(!shown||alpha<.3))}
    }
    cards.forEach((el,i)=>place(el,i*step+angle,false,i));
    accents.forEach((el,i)=>place(el,(i+.5)*step+angle,true,i));
    if(front!==active){active=front;number.textContent=String(front+1).padStart(2,"0");dots.forEach((d,i)=>i===front?d.setAttribute("aria-current","true"):d.removeAttribute("aria-current"));}
    if(visible&&!document.hidden&&((!paused&&!keyboardFocus)||drag||Math.abs(phase-angle)>.002))queue();
    else previous=0;
  }
  function queue(){if(!raf&&!frameTimer&&!document.hidden){if(drag)raf=requestAnimationFrame(render);else frameTimer=setTimeout(()=>{frameTimer=0;raf=requestAnimationFrame(render)},15)}}
  function schedule(){if(!raf&&!frameTimer){previous=0;queue()}}
  pause.addEventListener("click",()=>{paused=!paused;pause.textContent=paused?"Riproduci":"Pausa";pause.setAttribute("aria-label",paused?"Riprendi la rotazione":"Metti in pausa il carosello");schedule()});
  stage.addEventListener("dragstart",e=>e.preventDefault());
  stage.addEventListener("pointerdown",e=>{if(e.button!==0||!e.isPrimary)return;drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,lastX:e.clientX,moved:false};schedule()});
  stage.addEventListener("pointermove",e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;
    if(!drag.moved){if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy))return;drag.moved=true;stage.classList.add("is-dragging");stage.setPointerCapture(e.pointerId);}
    phase+=(e.clientX-drag.lastX)*Math.PI/Math.max(240,stage.clientWidth*.85);drag.lastX=e.clientX;
    if(e.cancelable)e.preventDefault();schedule();
  });
  function finish(e){if(!drag||e.pointerId!==drag.id)return;if(drag.moved){suppressClickUntil=performance.now()+360;if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId)}drag=null;stage.classList.remove("is-dragging");schedule()}
  stage.addEventListener("pointerup",finish);stage.addEventListener("pointercancel",finish);
  window.addEventListener("pointerup",finish);
  stage.addEventListener("click",e=>{if(performance.now()<suppressClickUntil){e.preventDefault();e.stopPropagation()}},true);
  stage.addEventListener("focusin",()=>{keyboardFocus=!!document.activeElement?.matches(":focus-visible");schedule()});
  stage.addEventListener("focusout",()=>queueMicrotask(()=>{keyboardFocus=stage.contains(document.activeElement)&&!!document.activeElement?.matches(":focus-visible");schedule()}));
  dots.forEach((dot,i)=>dot.addEventListener("click",()=>{phase+=wrap(-i*step-phase);schedule()}));
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)schedule();else{if(raf)cancelAnimationFrame(raf);clearTimeout(frameTimer);raf=0;frameTimer=0;previous=0;}}).observe(sticky);
  document.addEventListener("visibilitychange",()=>{if(document.hidden){clearTimeout(frameTimer);frameTimer=0;if(raf)cancelAnimationFrame(raf);raf=0;previous=0}else if(visible)schedule()});
  addEventListener("resize",schedule,{passive:true});schedule();
 }
}
