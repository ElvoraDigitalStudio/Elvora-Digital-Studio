import { bindText, t } from "./language.js";
import { createLaptop } from "./scenes.js";
import { createOcean } from "./ocean.js";
import { mountExperiences } from "./experiences.js";

const topbar = document.querySelector("#topbar");
const hero = document.querySelector(".hero-scroll");
const heroPanel = document.querySelector(".hero");
const heroArt = document.querySelector("#laptop-art");
const oceanStage = document.querySelector("#ocean-stage");
const intro = document.querySelector(".hero-copy");
const jellySection = document.querySelector("#immersione");
const scrollButton = document.querySelector("#open-laptop");
const scrollCaption = document.querySelector("#scroll-caption");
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
const oceanObserver = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  oceanObserver.disconnect();
  try {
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
  heroPanel.style.setProperty("--next-layer", phase(progress, .66, .90).toFixed(3));
  hero.classList.toggle("intro-actionable", progress>.73 || !laptop);
  intro.inert = introLayer < .15;
  const caption = progress > .72 || !laptop ? "Scendi sott’acqua" : "Apri il portatile";
  if (scrollCaption.textContent !== t(caption)) bindText(scrollCaption, caption);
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

scrollButton.addEventListener("click", () => {
  const distance = scrollTravel();
  const progress = -hero.getBoundingClientRect().top / distance;
  if (!laptop || progress > .72) {
    jellySection.scrollIntoView();
    return;
  }
  window.scrollTo({ top: hero.offsetTop + distance * .84, behavior: reducedMotion.matches ? "instant" : "smooth" });
});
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
projectForm.addEventListener("submit", event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const phone = data.get("telefono").trim();
  const content = [
    t("Riepilogo del progetto ELVORA"),
    "",
    t("Nome") + ": " + data.get("nome"),
    "Email: " + data.get("email"),
    ...(phone ? [t("Telefono") + ": " + phone] : []),
    t("Pacchetto") + ": " + (data.get("pacchetto") || t("Da definire")),
    "",
    t("Progetto"),
    data.get("progetto"),
    "",
  ].join("\n");
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = t("Progetto-ELVORA.txt");
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  bindText(document.querySelector("#project-status"), "Download avviato.");
  experiences.completeProject();
});
