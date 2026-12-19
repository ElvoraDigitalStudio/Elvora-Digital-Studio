export function element(tag, label, className) {
  const node = document.createElement(tag);
  if (label) node.textContent = label;
  if (className) node.className = className;
  return node;
}

export function action(label, run, className) {
  const button = element("button", label, className);
  button.type = "button";
  button.addEventListener("click", run);
  return button;
}

export async function api(path, body, guestToken) {
  const signal = AbortSignal.timeout(14000);
  const headers = new Headers();
  if (guestToken) headers.set("X-Elvora-Guest", guestToken);
  if (body !== undefined) headers.set("Content-Type","application/json");
  const response = await fetch(path, {
    method: body === undefined ? "GET" : "POST", cache:"no-store", signal, headers,
    body: JSON.stringify(body), redirect:"error"
  }).catch(failure => {
    if (failure.name === "TimeoutError") throw new Error("La risposta sta tardando. Riprova tra poco.");
    throw new Error("Connessione interrotta. Riprova tra poco.");
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const failure = new Error(data?.error ?? "Servizio temporaneamente non disponibile. Riprova tra poco.");
    failure.status = response.status;
    throw failure;
  }
  return data;
}

export function watchSupport(refresh, active = () => true) {
  let timer;
  let running = false;
  let pending = false;
  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(tick, delay);
  }
  async function tick() {
    if (running) { pending = true; return; }
    if (!active()) return;
    running = true;
    try { await refresh(); }
    finally {
      running = false;
      const delay = pending ? 0 : document.hidden ? 5000 : 2200;
      pending = false;
      if (active()) schedule(delay);
    }
  }
  function wake() {
    if (running) pending = true;
    else schedule(0);
  }
  addEventListener("focus", wake);
  addEventListener("online", wake);
  document.addEventListener("visibilitychange", wake);
  return wake;
}

export function retryKey() {
  let draft;
  const keyFor = value => {
    if (draft?.value !== value) draft = { value, key: crypto.randomUUID() };
    return draft.key;
  };
  keyFor.clear = key => { if (draft?.key === key) draft = undefined; };
  return keyFor;
}

export const bookingStatus = {
  pending: "In attesa", confirmed: "Confermata", declined: "Rifiutata", cancelled: "Annullata"
};
const dateFormats = Object.fromEntries(["it", "en", "es", "fr"].map(language => {
  const locale = language === "en" ? "en-GB" : language;
  return [language, {
    stamp: new Intl.DateTimeFormat(locale, {
      timeZone: "Europe/Rome", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"
    }),
    calendar: new Intl.DateTimeFormat(locale, {
      timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric"
    }),
  }];
}));
const romeDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit"
});
export const formatStamp = (time, language = "it") => dateFormats[language].stamp.format(time);
export const romeToday = () => romeDate.format(Date.now());
export function formatSlot(slot, language = "it") {
  const [day, time] = slot.split("T");
  return `${dateFormats[language].calendar.format(new Date(day + "T12:00:00Z"))} · ${time}`;
}

export function messageNode(record, mine, visitorName = "Tu") {
  const message = element("article", "", `support-message ${record.sender === mine ? "mine" : ""}`);
  const header = element("div", "", "support-message-meta");
  header.append(element("strong", record.sender === "staff" ? "Team ELVORA" : visitorName), element("time", formatStamp(record.created_at)));
  message.append(header, element("p", record.body));
  return message;
}

export async function withButton(button, run, report) {
  if (button.disabled) return;
  button.disabled = true;
  try { await run(); } catch (failure) { report(failure); }
  finally { button.disabled = false; }
}
