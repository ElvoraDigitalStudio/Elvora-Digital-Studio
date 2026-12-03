import { action, api, bookingStatus, element, formatSlot, formatStamp, messageNode, retryKey, watchSupport, withButton } from "./support-shared.js";

const byId = id => document.getElementById(id);
const threadList = byId("staff-threads");
const bookingList = byId("staff-booking-list");
const contactList = byId("staff-contact-list");
const transcript = byId("staff-transcript");
const composer = byId("staff-composer");
const input = byId("staff-reply");
const status = byId("staff-status");
const older = byId("staff-older");
const resolve = byId("staff-resolve");
const title = byId("staff-thread-title");
const threadInfo = byId("staff-thread-info");
const actions = byId("staff-thread-actions");
const refreshButton = byId("staff-refresh");
const base = "/api/gestione";
const keyFor = retryKey();
const offsets = { threads: 0, bookings: 0, contacts: 0 };
const messages = new Set();
let tab = "threads";
let selected;
let listRequest = 0;
let threadRequest = 0;
let threadSignature, bookingSignature, contactSignature;

function report(message = "") {
  status.hidden = !message;
  status.textContent = message;
}

function pager(container, kind, more, size) {
  container.replaceChildren();
  for (const [label, offset] of [["Precedenti", offsets[kind] - size], ["Successivi", offsets[kind] + size]]) {
    if (offset < 0 || (label === "Successivi" && !more)) continue;
    container.append(action(label, () => {
      offsets[kind] = offset;
      refresh();
    }));
  }
}

function renderThreads(data) {
  const signature = JSON.stringify([offsets.threads, selected, data.threads, data.moreThreads]);
  if (signature === threadSignature) return;
  threadSignature = signature;
  const focused = threadList.contains(document.activeElement) ? document.activeElement.dataset.thread : null;
  threadList.replaceChildren();
  if (!data.threads.length) threadList.append(element("p", "Nessuna conversazione."));
  for (const thread of data.threads) {
    const row = action(thread.subject, () => openThread(thread.id), "support-row");
    row.dataset.thread = thread.id;
    row.setAttribute("aria-pressed", String(thread.id === selected));
    row.append(element("small", thread.visitor_email),
      element("small", `${thread.status === "open" ? "Aperta" : "Chiusa"} · ${formatStamp(thread.updated_at)}`));
    if (thread.last_message) row.append(element("small", `${thread.last_sender === "staff" ? "Team ELVORA" : "Cliente"}: ${thread.last_message}`));
    threadList.append(row);
    if (thread.id === focused) row.focus({ preventScroll: true });
  }
  pager(byId("staff-thread-pages"), "threads", data.moreThreads, data.pageSize);
}

function renderBookings(data) {
  const signature = JSON.stringify([offsets.bookings, data.bookings, data.moreBookings]);
  if (signature === bookingSignature) return;
  bookingSignature = signature;
  bookingList.replaceChildren();
  if (!data.bookings.length) bookingList.append(element("p", "Nessuna richiesta di consulenza."));
  for (const item of data.bookings) {
    const row = element("article", "", "support-row");
    const contact = item.contact_value || item.visitor_email;
    row.append(element("strong", formatSlot(item.slot)), element("small", bookingStatus[item.status]),
      element("small", `${item.contact_type === "phone" ? "Telefono" : "Email"}: ${contact}`), element("p", item.topic));
    const choices = { pending: [["Conferma", "confirmed"], ["Rifiuta", "declined"]], confirmed: [["Annulla", "cancelled"]] }[item.status] ?? [];
    if (choices.length) {
      const buttons = element("div", "", "support-actions");
      for (const [label, value] of choices) {
        const button = action(label, () => withButton(button, async () => {
          await api(base + "/prenotazioni/" + item.id, { status: value });
          report("Prenotazione aggiornata.");
          await refresh();
        }, failure => report(failure.message)));
        buttons.append(button);
      }
      row.append(buttons);
    }
    bookingList.append(row);
  }
  pager(byId("staff-booking-pages"), "bookings", data.moreBookings, data.pageSize);
}

function renderContacts(data) {
  const signature = JSON.stringify([offsets.contacts, data.contacts, data.moreContacts]);
  if (signature === contactSignature) return;
  contactSignature = signature;
  contactList.replaceChildren();
  if (!data.contacts.length) contactList.append(element("p", "Nessuna richiesta di contatto."));
  for (const item of data.contacts) {
    const row = element("article", "", "support-row");
    const reply = element("a", "Rispondi con Proton Mail", "support-link");
    const recipient = encodeURIComponent(item.email).replace("%40", "@");
    const subject = encodeURIComponent("La tua richiesta a ELVORA Digital Studio");
    const mailto = "mailto:" + recipient + "?subject=" + subject;
    reply.href = "https://mail.proton.me/inbox/#mailto=" + encodeURIComponent(mailto);
    reply.target = "_blank";
    reply.rel = "noopener noreferrer";
    reply.setAttribute("aria-label", "Rispondi a " + item.email + " con Proton Mail");
    row.append(element("strong", item.name), element("small", formatStamp(item.created_at)), element("small", item.email));
    if (item.plan) row.append(element("small", "Pacchetto: " + item.plan));
    if (item.phone) row.append(element("small", "Telefono: " + item.phone));
    row.append(element("p", item.message), reply);
    contactList.append(row);
  }
  pager(byId("staff-contact-pages"), "contacts", data.moreContacts, data.pageSize);
}

async function loadThread(id, { before } = {}) {
  const token = before ? null : ++threadRequest;
  const data = await api(base + "/chat/" + id + (before ? "?before=" + before : ""));
  if ((!before && token !== threadRequest) || selected !== id) return;
  const atBottom = transcript.scrollHeight - transcript.clientHeight - transcript.scrollTop < 50;
  const previousHeight = transcript.scrollHeight;
  if (!before) {
    if (title.textContent !== data.thread.subject) title.textContent = data.thread.subject;
    threadInfo.textContent = `${data.thread.visitor_email} · ${data.thread.status === "open" ? "Aperta" : "Chiusa"}`;
    actions.hidden = false;
    resolve.hidden = data.thread.status !== "open";
    composer.hidden = resolve.hidden;
  }
  if (before || !messages.size) older.hidden = !data.older;
  for (const record of before ? [...data.messages].reverse() : data.messages) {
    if (messages.has(record.id)) continue;
    messages.add(record.id);
    const node = messageNode(record, "staff", "Cliente");
    if (before) transcript.prepend(node);
    else transcript.append(node);
  }
  if (before) transcript.scrollTop += transcript.scrollHeight - previousHeight;
  else if (atBottom) transcript.scrollTop = transcript.scrollHeight;
}

async function refresh() {
  const token = ++listRequest;
  try {
    if (tab === "contacts") {
      const data = await api(base + "/contatti?offset=" + offsets.contacts);
      if (token === listRequest) renderContacts(data);
      return;
    }
    const [data] = await Promise.all([
      api(base + "?" + new URLSearchParams({ threads: offsets.threads, bookings: offsets.bookings })),
      selected && tab === "threads" ? loadThread(selected) : null
    ]);
    if (token !== listRequest) return;
    renderThreads(data);
    renderBookings(data);
  } catch (failure) {
    if (token === listRequest) report(failure.message);
  }
}

async function openThread(id) {
  if (id === selected) return;
  selected = id;
  messages.clear();
  transcript.replaceChildren();
  title.textContent = "Conversazione";
  threadInfo.textContent = "Caricamento…";
  composer.hidden = true;
  actions.hidden = true;
  input.value = "";
  report();
  for (const row of threadList.querySelectorAll("button")) row.setAttribute("aria-pressed", String(row.dataset.thread === id));
  title.focus();
  try {
    await loadThread(id);
  } catch (failure) {
    if (selected === id) {
      selected = null;
      report(failure.message);
    }
  }
}

for (const button of document.querySelectorAll("[data-staff-tab]")) {
  button.addEventListener("click", () => {
    tab = button.dataset.staffTab;
    for (const item of document.querySelectorAll("[data-staff-tab]")) item.setAttribute("aria-pressed", String(item === button));
    byId("staff-chats").hidden = tab !== "threads";
    byId("staff-bookings").hidden = tab !== "bookings";
    byId("staff-contacts").hidden = tab !== "contacts";
    report();
    refresh();
  });
}
older.addEventListener("click", () => withButton(older,
  () => loadThread(selected, { before: Math.min(...messages) }), failure => report(failure.message)));
resolve.addEventListener("click", () => {
  const id = selected;
  withButton(resolve, async () => {
    await api(base + "/chat/" + id, { action: "resolve" });
    if (selected === id) report("Conversazione chiusa.");
    await refresh();
  }, failure => report(failure.message));
});
composer.addEventListener("submit", event => {
  event.preventDefault();
  const message = input.value.trim();
  const id = selected;
  if (!message || !id) return;
  withButton(composer.querySelector("button"), async () => {
    const key = keyFor(id + message);
    await api(base + "/chat/" + id, { message, key });
    keyFor.clear(key);
    if (selected !== id) return;
    if (input.value.trim() === message) input.value = "";
    report();
    await refresh();
    transcript.scrollTop = transcript.scrollHeight;
  }, failure => report(failure.message));
});
refreshButton.addEventListener("click", () => {
  report();
  withButton(refreshButton, refresh, failure => report(failure.message));
});
const wakeUpdates = watchSupport(refresh);
wakeUpdates();
