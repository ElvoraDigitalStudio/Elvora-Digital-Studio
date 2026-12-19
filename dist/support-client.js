import { appendLabel, bindAttribute, bindText, language, t } from "./language.js";
import { action, api as request, bookingStatus, element, formatSlot, formatStamp, messageNode, retryKey, romeToday, watchSupport, withButton } from "./support-shared.js";

function uiElement(tag, label, className) {
  const node = element(tag, "", className);
  appendLabel(node, label);
  return node;
}

function uiAction(label, run, className) {
  const button = action("", run, className);
  bindText(button, label);
  return button;
}

function localizedMessage(record) {
  const message = messageNode(record, "visitor");
  bindText(message.querySelector("strong"), record.sender === "staff" ? "Team ELVORA" : "Tu");
  bindText(message.querySelector("time"), () => formatStamp(record.created_at, language));
  return message;
}

const widget = document.querySelector("#support-widget");
const launcher = widget.querySelector(".support-launcher");
const panel = widget.querySelector("#support-panel");
const heading = widget.querySelector("#support-title");
const content = widget.querySelector("#support-content");
const status = widget.querySelector("#support-status");
const bot = widget.querySelector("#support-bot");
const log = bot.querySelector(".support-log");
const account = widget.querySelector("#support-account");
const composer = widget.querySelector("#support-composer");
const input = widget.querySelector("#support-input");
const submit = composer.querySelector("button");
const book = document.querySelector("#book-consultation");
const planBooking = document.querySelector("#plan-booking");
const planTime = document.querySelector("#plan-booking-time");
const bookingTimes = Array.from(planTime.options, option => option.value).filter(Boolean);
const supportParams = new URLSearchParams(location.search);
const requestedTime = supportParams.get("orario");
const nav = [...widget.querySelectorAll("[data-support-view]")];
const clientKey = retryKey();
const onPages = location.origin === "https://elvoradigitalstudio.github.io";
const supportSite = "https://elvora-digital-studio.flaviapia2003.chatgpt.site";
const guestMode = onPages || ["localhost","127.0.0.1"].includes(location.hostname);
const apiRoot = (onPages ? supportSite : "") + (guestMode ? "/api/ospiti" : "/api/supporto");
const storageKey = "elvora:guest:v1";
function readGuest() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.expires > Date.now() && saved.token?.length === 72) return saved;
  } catch {}
  return null;
}
let guest = readGuest();
function saveGuest(value) {
  guest = value;
  try {
    if (value) localStorage.setItem(storageKey,JSON.stringify(value));
    else localStorage.removeItem(storageKey);
  } catch { /* The current tab still works without persistent storage. */ }
}
function api(path, body) {
  return request(path,body,guestMode ? guest?.token : undefined);
}
const online = location.protocol === "https:" || location.protocol === "http:";
let view = "bot";
let bookingTime = bookingTimes.includes(requestedTime) ? requestedTime : "";
let threadId;
let generation = 0;
let opened = false;
let updateThread;
let updateList;
let lastQuestion = "";
let botBusy = false;
const history = [];
const quickQuestions = [...bot.querySelectorAll("[data-support-question]")];

function showStatus(message = "") {
  status.hidden = !message;
  bindText(status, message);
}

function showPanel(show) {
  opened = show;
  panel.hidden = !show;
  launcher.setAttribute("aria-expanded", String(show));
  syncSupportViewport();
  if (show) heading.focus({ preventScroll: true });
  else launcher.focus({ preventScroll: true });
  if (show) wakeUpdates();
}

function syncSupportViewport() {
  const viewport = window.visualViewport;
  if (!opened || !viewport || viewport.scale !== 1) {
    widget.style.removeProperty("--support-viewport-height");
    widget.style.removeProperty("--support-viewport-gap");
    return;
  }
  const gap = Math.max(0, document.documentElement.clientHeight - viewport.offsetTop - viewport.height);
  widget.style.setProperty("--support-viewport-height", viewport.height + "px");
  widget.style.setProperty("--support-viewport-gap", gap + "px");
}

function scrollBottom() {
  content.scrollTop = content.scrollHeight;
}

function changeView(next, hint = "") {
  const token = ++generation;
  view = next;
  threadId = null;
  updateThread = null;
  updateList = null;
  bot.hidden = next !== "bot";
  account.hidden = !bot.hidden;
  account.replaceChildren();
  composer.hidden = next !== "bot";
  syncAssistantButtons();
  input.value = "";
  bindAttribute(input, "placeholder", "Scrivi un messaggio…");
  for (const button of nav) {
    const active = button.dataset.supportView === next || (button.dataset.supportView === "inbox" && ["handoff", "thread"].includes(next));
    button.setAttribute("aria-pressed", String(active));
  }
  showStatus(hint);
  if (next === "bot") scrollBottom();
  else content.scrollTop = 0;
  return token;
}

function supportPath(next) {
  const destination = next === "booking" ? "prenotazioni" : next === "handoff" ? "team" : "chat";
  const params = new URLSearchParams({ assistenza: destination, lang: language });
  if (next === "booking" && bookingTime) params.set("orario", bookingTime);
  return "/?" + params;
}

function signIn() {
  if (guestMode) {
    saveGuest(null);
    openAccount(view === "thread" ? "inbox" : view);
    return;
  }
  const link = uiElement("a", "Accedi con ChatGPT", "support-link");
  link.href = "/signin-with-chatgpt?return_to=" + encodeURIComponent(supportPath(view));
  link.target = "_top";
  account.replaceChildren(
    uiElement("p", view === "booking"
      ? "Accedi per inviare la richiesta di consulenza e seguirne lo stato."
      : "Accedi per aprire una chat privata e ritrovare le tue richieste anche da un altro dispositivo."),
    link
  );
}

function showFailure(failure) {
  if (failure.status === 401) {
    updateList = null;
    updateThread = null;
    composer.hidden = true;
    signIn();
  }
  else showStatus(failure.message);
}

function jumpTo(id) {
  showPanel(false);
  location.hash = id;
  document.getElementById(id).scrollIntoView();
}

const destinations = {
  human: ["Apri una chat privata", () => openAccount("handoff")],
  inbox: ["Le mie chat", () => openAccount("inbox")],
  booking: ["Vai alle prenotazioni", () => openAccount("booking")],
  prices: ["Vedi i pacchetti", () => jumpTo("prezzi")],
  services: ["Esplora i servizi", () => jumpTo("servizi")],
  contact: ["Apri il modulo Contattaci", () => jumpTo("contatti")]
};

function botMessage(text, mine = false, link, translated = false) {
  const bubble = element("article", "", `support-message ${mine ? "mine" : ""}`);
  bubble.append(uiElement("strong", mine ? "Tu" : "Assistente ELVORA", "support-message-meta"),
    translated ? uiElement("p", text) : element("p", text));
  if (Object.hasOwn(destinations, link)) {
    const [label, run] = destinations[link];
    bubble.append(uiAction(label, run, "support-link"));
  }
  log.append(bubble);
  scrollBottom();
  return bubble;
}

function syncAssistantButtons() {
  for (const button of quickQuestions) button.disabled = botBusy;
  submit.disabled = view === "bot" && botBusy;
}

const frequentQuestions = [
  [/\b(pacchett[io]|prezz[io]|costa(?:no)?|pricing|price(?:s)?|plans?|cost)\b/i,
    "I pacchetti partono da €199 per Essential, €499 per Professional e €899 per Elite. Il preventivo dipende dalle funzionalità del progetto.", "prices"],
  [/\b(prenot\w*|consulenz[ae]|consultation|book(?:ing)?)\b/i,
    "Per chiedere una consulenza, scegli data, orario e argomento in Prenotazioni. Il team confermerà la richiesta.", "booking"],
  [/\b(problema con il sito|issue with the website|quadrato nero|black square|pagina bloccata)\b/i,
    "Prova a ricaricare la pagina. Se il problema continua, scrivi al team indicando dispositivo, browser e punto in cui succede.", "contact"],
];

async function ask(question) {
  if (botBusy) return;
  lastQuestion = question;
  botMessage(question, true);
  const match = frequentQuestions.find(([pattern]) => pattern.test(question));
  if (match) {
    botMessage(match[1], false, match[2], true);
    return;
  }
  botBusy = true;
  syncAssistantButtons();
  const pending = botMessage("Sto elaborando la risposta…", false, undefined, true);
  try {
    if (guestMode) {
      pending.remove();
      botMessage("Per altre domande puoi scrivere al team tramite il modulo Contattaci o accedere alla chat privata.", false, "human", true);
      return;
    }
    if (!online) {
      pending.remove();
      botMessage("Puoi chiedermi dei prezzi o delle consulenze. Per altre domande, usa il modulo Contattaci sul sito online.", false, "contact", true);
      return;
    }
    const result = await api(apiRoot + "/assistente", { message: question, history: history.slice(-6), language });
    history.push({ role: "user", content: question.slice(0, 750) },
      { role: "assistant", content: result.text.slice(0, 750) });
    if (history.length > 6) history.splice(0, history.length - 6);
    pending.remove();
    botMessage(result.text, false, result.action);
  } catch (failure) {
    pending.remove();
    botMessage(failure.status === 401
      ? "Per altre domande puoi scrivere al team tramite il modulo Contattaci o accedere alla chat privata."
      : "L’assistente AI non è disponibile in questo momento. Puoi contattare il team.", false, "contact", true);
  } finally {
    botBusy = false;
    if (view === "bot") syncAssistantButtons();
    else for (const button of quickQuestions) button.disabled = false;
  }
}

function pagination(offset, canContinue, render, limit) {
  const controls = element("div", "", "support-actions");
  if (offset > 0) controls.append(uiAction("Precedenti", () => render(Math.max(0, offset - limit))));
  if (canContinue) controls.append(uiAction("Successivi", () => render(offset + limit)));
  return controls;
}

const guestCopy = {
  it:["Nome o username","Le risposte appariranno in «Le mie chat» su questo browser per 30 giorni. Se esci o cancelli i dati perderai l’accesso.","Esci da questo dispositivo","Uscendo perderai l’accesso a queste chat e prenotazioni. Continuare?"],
  en:["Name or username","Replies appear in My chats in this browser for 30 days. Signing out or clearing data removes access.","Sign out on this device","You’ll lose access to these chats and bookings. Continue?"],
  es:["Nombre o usuario","Las respuestas aparecerán en Mis chats en este navegador durante 30 días. Si sales o borras los datos perderás el acceso.","Salir en este dispositivo","Perderás el acceso a los chats y reservas. ¿Continuar?"],
  fr:["Nom ou pseudo","Réponses dans Mes discussions sur ce navigateur pendant 30 jours. Déconnexion ou suppression des données entraîne la perte d’accès.","Déconnexion sur cet appareil","Vous perdrez l’accès à ces discussions et réservations. Continuer ?"]
};
function guestForm(next, generationId) {
  const form = element("form","","support-book");
  const fields = [];
  for (const [type,label,limit] of [["text",()=>guestCopy[language][0],40],["email","Email",254]]) {
    const wrapper = uiElement("label",label);
    const field = element("input");
    field.type = type;
    field.required = true;
    field.maxLength = limit;
    field.autocomplete = type === "email" ? "email" : "nickname";
    wrapper.append(field);
    form.append(wrapper);
    fields.push(field);
  }
  const start = uiElement("button","Continua","support-link");
  start.type = "submit";
  form.append(uiElement("small",()=>guestCopy[language][1]),start);
  account.replaceChildren(uiElement("h3",next === "booking" ? "Prenotazioni" : next === "inbox" ? "Le mie chat" : "Parla con il team"),form);
  form.addEventListener("submit",event=>{
    event.preventDefault();
    withButton(start,async()=>{
      const session = await request(apiRoot+"/sessione",{name:fields[0].value.trim(),email:fields[1].value.trim()});
      if (generationId !== generation) return;
      if (session.token?.length !== 72 || !(session.expires > Date.now())) throw new Error("Servizio temporaneamente non disponibile.");
      saveGuest({token:session.token,expires:session.expires});
      await openAccount(next === "inbox" ? "handoff" : next);
    },failure=>{
      if (generationId !== generation) return;
      showStatus(failure.message);
      if (!form.querySelector('[type=button]')) form.append(uiAction("Apri il modulo Contattaci",()=>jumpTo("contatti"),"support-link"));
    });
  });
}
function clearGuestView() {
  history.length = 0;
  lastQuestion = "";
  log.replaceChildren();
  changeView("bot");
}
function guestExit() {
  const exit = uiAction(()=>guestCopy[language][2],()=>{
    if (!confirm(guestCopy[language][3])) return;
    const old = guest;
    saveGuest(null);
    clearGuestView();
    if (old) request(apiRoot+"/esci",{},old.token).catch(()=>{});
  },"support-link");
  account.append(exit);
}
window.addEventListener("storage",event=>{
  if (!guestMode || (event.key !== storageKey && event.key !== null)) return;
  guest = readGuest();
  clearGuestView();
});
async function openAccount(next, offset = 0) {
  const token = changeView(next);
  if (!online) {
    account.append(uiElement("p", "Chat private e prenotazioni sono disponibili sul sito online."));
    return;
  }
  if (guestMode && (!guest || guest.expires <= Date.now())) return guestForm(next,token);
  account.append(uiElement("p", "Caricamento…"));
  try {
    const path = `${apiRoot}?${next === "booking" ? "bookings" : "threads"}=${offset}`;
    const data = await api(path);
    if (token !== generation) return;
    account.replaceChildren();
    if (guestMode) guestExit();
    if (next === "handoff") {
      const active = data.threads.find(item => item.status === "open");
      if (active) {
        await openThread(active.id, "Hai già una chat aperta con il team.");
        return;
      }
      account.append(uiElement("h3", "Apri una chat privata"), uiElement("p",
        "Descrivi il problema al team. Solo tu e i gestori autorizzati potete leggere la conversazione. Le risposte del team compariranno in questa chat."));
      composer.hidden = false;
      bindAttribute(input, "placeholder", "Descrivi il problema…");
      input.value = lastQuestion;
      input.focus({ preventScroll: true });
    } else {
      if (next === "inbox") account.append(uiElement("h3", "Le mie chat"));
      else renderBookingForm(offset);
      const list = element("div");
      account.append(list);
      let signature;
      const render = items => {
        const key = JSON.stringify(next === "inbox" ? [items.threads, items.moreThreads, items.staff] : [items.bookings, items.moreBookings]);
        if (key === signature) return;
        signature = key;
        const focused = list.contains(document.activeElement) ? document.activeElement.dataset.thread : null;
        list.replaceChildren();
        if (next === "inbox") renderThreadList(list, items, offset);
        else renderBookingList(list, items, offset);
        if (focused) [...list.querySelectorAll("[data-thread]")].find(row => row.dataset.thread === focused)?.focus({ preventScroll: true });
      };
      render(data);
      updateList = async () => {
        const current = await api(path);
        if (token === generation) render(current);
      };
      wakeUpdates();
    }
  } catch (failure) {
    if (token !== generation) return;
    account.replaceChildren();
    if (failure.status !== 401) account.append(uiAction("Riprova", () => openAccount(next, offset), "support-link"));
    showFailure(failure);
  }
}

function renderThreadList(list, data, offset) {
  if (!data.threads.length) list.append(uiElement("p", "Qui troverai le tue conversazioni con il team."));
  for (const thread of data.threads) {
    const row = action(thread.subject, () => openThread(thread.id), "support-row");
    row.dataset.thread = thread.id;
    if (thread.last_message) row.append(uiElement("small", () => `${t(thread.last_sender === "staff" ? "Team ELVORA" : "Tu")}: ${thread.last_message}`));
    row.append(uiElement("small", () => `${t(thread.status === "open" ? "Aperta" : "Chiusa")} · ${formatStamp(thread.updated_at, language)}`));
    list.append(row);
  }
  list.append(pagination(offset, data.moreThreads, start => openAccount("inbox", start), data.pageSize));
  list.append(uiAction("Parla con il team", () => openAccount("handoff"), "support-link"));
  if (data.staff) {
    const manage = uiElement("a", "Apri il gestionale", "support-link");
    manage.href = "/gestione";
    list.append(manage);
  }
}

function renderBookingForm(offset) {
  account.append(uiElement("h3", "Prenotazioni"));
  if (!offset) {
    account.append(uiElement("p", "Richiedi una consulenza. Gli orari sono in ora italiana. La richiesta è confermata dopo la risposta del team."));
    const form = element("form", "", "support-book");
    const date = element("input");
    date.type = "date";
    date.required = true;
    date.min = romeToday();
    const time = planTime.cloneNode(true);
    time.removeAttribute("id");
    bindText(time.options[0], "Scegli un orario");
    time.value = bookingTime;
    const midnight = uiElement("p", "Le 00:00 indicano la mezzanotte alla fine del giorno scelto.", "support-book-midnight");
    const syncTime = () => {
      bookingTime = time.value;
      midnight.hidden = bookingTime !== "00:00";
    };
    time.addEventListener("change", syncTime);
    syncTime();
    const topic = element("textarea");
    topic.required = true;
    topic.maxLength = 600;
    topic.rows = 2;
    const method = element("select");
    const phone = new Option("", "phone");
    bindText(phone, "Telefono");
    method.append(new Option("Email", "email"), phone);
    const methodLabel = uiElement("label", "Come preferisci essere ricontattato?");
    methodLabel.append(method);
    const recapito = element("input");
    recapito.required = true;
    const recapitoLabel = element("label");
    const recapitoCaption = element("span");
    recapitoLabel.append(recapitoCaption, recapito);
    const syncContact = () => {
      const email = method.value === "email";
      recapito.value = "";
      recapito.type = email ? "email" : "tel";
      recapito.autocomplete = recapito.type;
      recapito.maxLength = email ? 254 : 32;
      bindAttribute(recapito, "placeholder", email ? "nome@esempio.it" : "+39 333 123 4567");
      bindText(recapitoCaption, email ? "Indirizzo email" : "Numero di telefono");
    };
    method.addEventListener("change", syncContact);
    syncContact();
    const controls = element("div", "", "support-book-time");
    for (const [label, field] of [["Giorno", date], ["Ora", time], ["Argomento", topic]]) {
      const wrapper = uiElement("label", label);
      wrapper.append(field);
      (field === topic ? form : controls).append(wrapper);
    }
    const send = uiElement("button", "Invia richiesta", "support-primary");
    send.type = "submit";
    form.prepend(controls, midnight);
    form.append(methodLabel, recapitoLabel, send);
    form.addEventListener("submit", event => {
      event.preventDefault();
      const token = generation;
      let slotDay = date.value;
      if (time.value === "00:00") {
        const nextDay = new Date(date.value + "T00:00:00Z");
        nextDay.setUTCDate(nextDay.getUTCDate() + 1);
        slotDay = nextDay.toISOString().slice(0, 10);
      }
      const slot = slotDay + "T" + time.value;
      const value = topic.value.trim();
      const contactType = method.value;
      const contactValue = recapito.value.trim();
      withButton(send, async () => {
        showStatus("Invio della richiesta…");
        const key = clientKey(JSON.stringify([slot, value, contactType, contactValue]));
        const result = await api(apiRoot + "/prenotazioni", { slot, topic: value, contactType, contactValue, key });
        clientKey.clear(key);
        if (token !== generation) return;
        bookingTime = "";
        await openAccount("booking");
        if (view === "booking") showStatus(result.existing ? "Esiste già una richiesta per questo orario." : "Richiesta ricevuta. È in attesa di conferma da parte del team.");
      }, failure => { if (token === generation) showFailure(failure); });
    });
    account.append(form);
  }
}

function renderBookingList(list, data, offset) {
  if (!data.bookings.length) list.append(uiElement("p", "Non hai ancora prenotazioni."));
  for (const booking of data.bookings) {
    const row = element("article", "", "support-row");
    row.append(uiElement("strong", () => formatSlot(booking.slot, language)),
      uiElement("small", bookingStatus[booking.status]), element("p", booking.topic));
    if (["pending", "confirmed"].includes(booking.status)) {
      const cancel = uiAction("Annulla richiesta", () => {
        const token = generation;
        withButton(cancel, async () => {
          await api(apiRoot + "/prenotazioni/" + booking.id, { status: "cancelled" });
          if (token === generation) await openAccount("booking", offset);
        }, failure => { if (token === generation) showFailure(failure); });
      }, "support-link");
      row.append(cancel);
    }
    list.append(row);
  }
  list.append(pagination(offset, data.moreBookings, start => openAccount("booking", start), data.pageSize));
}

async function openThread(id, note) {
  const token = changeView("thread", note);
  threadId = id;
  account.append(uiElement("p", "Caricamento…"));
  const path = apiRoot + "/chat/" + id;
  const records = new Map();
  const transcript = element("div", "", "support-log");
  transcript.setAttribute("role", "log");
  bindAttribute(transcript, "aria-label", "Messaggi della chat privata");
  transcript.setAttribute("aria-relevant", "additions");
  const state = element("p", "", "support-thread-state");
  const earlier = uiAction("Carica messaggi precedenti", () => {
    const before = Math.min(...records.keys());
    withButton(earlier, async () => {
      const page = await api(path + "?before=" + before);
      if (token !== generation) return;
      earlier.hidden = !page.older;
      const height = content.scrollHeight;
      for (const record of [...page.messages].reverse()) {
        if (records.has(record.id)) continue;
        records.set(record.id, record);
        transcript.prepend(localizedMessage(record));
      }
      content.scrollTop += content.scrollHeight - height;
    }, failure => { if (token === generation) showFailure(failure); });
  }, "support-link");
  let initial = true;
  updateThread = async () => {
    const data = await api(path);
    if (token !== generation) return;
    const atBottom = content.scrollHeight - content.clientHeight - content.scrollTop < 50;
    bindText(state, data.thread.status === "open" ? "Chat privata con il team" : "Conversazione chiusa dal team");
    composer.hidden = data.thread.status !== "open";
    if (initial) {
      account.replaceChildren(uiAction("Torna alle mie chat", () => openAccount("inbox"), "support-link"), state, earlier, transcript);
      earlier.hidden = !data.older;
    }
    const last = Math.max(0, ...records.keys());
    for (const record of data.messages) {
      if (record.id <= last) continue;
      records.set(record.id, record);
      transcript.append(localizedMessage(record));
    }
    if (initial || atBottom) scrollBottom();
    if (initial) wakeUpdates();
    initial = false;
  };
  try { await updateThread(); } catch (failure) {
    if (token === generation) {
      account.replaceChildren(uiAction("Riprova", () => openThread(id), "support-link"));
      showFailure(failure);
    }
  }
}

launcher.addEventListener("click", () => showPanel(!opened));
window.visualViewport?.addEventListener("resize", syncSupportViewport);
window.visualViewport?.addEventListener("scroll", syncSupportViewport);
panel.querySelector(".support-close").addEventListener("click", () => showPanel(false));
panel.addEventListener("keydown", event => {
  if (event.key === "Escape") showPanel(false);
});
for (const button of nav) button.addEventListener("click", () => {
  const next = button.dataset.supportView;
  if (next === "bot") changeView(next);
  else openAccount(next);
});
for (const button of quickQuestions) {
  button.addEventListener("click", () => ask(t(button.dataset.supportQuestion)));
}
bot.querySelector("[data-support-human]").addEventListener("click", () => openAccount("handoff"));
book.addEventListener("click", () => {
  showPanel(true);
  openAccount("booking");
});
planBooking.addEventListener("submit", event => {
  event.preventDefault();
  bookingTime = planTime.value;
  showPanel(true);
  openAccount("booking");
});
composer.addEventListener("submit", event => {
  event.preventDefault();
  const message = input.value.trim();
  if (!message) return;
  if (view === "bot") {
    if (botBusy) return;
    ask(message);
    input.value = "";
    return;
  }
  const token = generation;
  const currentThread = threadId;
  withButton(submit, async () => {
    showStatus("Invio del messaggio…");
    const key = clientKey(`${view}:${currentThread}:${message}`);
    if (view === "handoff") {
      const item = await api(apiRoot + "/chat", { message, key });
      if (item.existing) await api(apiRoot + "/chat/" + item.id, { message, key });
      clientKey.clear(key);
      if (token === generation) await openThread(item.id, "Messaggio inviato. Le risposte del team compariranno qui.");
    } else {
      await api(apiRoot + "/chat/" + currentThread, { message, key });
      clientKey.clear(key);
      if (token !== generation) return;
      showStatus();
      if (input.value.trim() === message) input.value = "";
      await updateThread();
      scrollBottom();
    }
  }, failure => { if (token === generation) showFailure(failure); });
});
input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing && !submit.disabled) {
    event.preventDefault();
    composer.requestSubmit();
  }
});

const wakeUpdates = watchSupport(async () => {
  const token = generation;
  try { await (updateThread ?? updateList)?.(); }
  catch (failure) { if (token === generation && failure.status === 401) showFailure(failure); }
}, () => opened && Boolean(updateThread || updateList));

botMessage("Ciao! Posso aiutarti con servizi, prezzi, prenotazioni o problemi con il sito. Se serve, puoi parlare con il team.", false, undefined, true);
widget.hidden = false;
book.hidden = false;
const resume = supportParams.get("assistenza");
if (bookingTime) planTime.value = bookingTime;
if (["prenotazioni", "team", "chat"].includes(resume)) {
  showPanel(true);
  openAccount({ prenotazioni: "booking", team: "handoff", chat: "inbox" }[resume]);
}
