import { answerAssistant } from "./assistant.mjs";

export const githubPagesOrigin = "https://elvoradigitalstudio.github.io";

const identity = request => ({
  id: request.headers.get("oai-authenticated-user-id"),
  email: request.headers.get("oai-authenticated-user-email")?.trim().toLowerCase()
});

export function isStaff(user, env) {
  const allowed = [env.ELVORA_STAFF_EMAILS, env.ELVORA_ADDITIONAL_STAFF_EMAILS]
    .filter(Boolean).join(",").toLowerCase().split(",").map(email => email.trim());
  return Boolean(user.id && user.email && allowed.includes(user.email));
}

const json = (body, status = 200) => Response.json(body, {
  status,
  headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
});
const error = (message, status) => json({ error: message }, status);
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const text = (value, limit) => typeof value === "string" && value.trim().length <= limit ? value.trim() : "";
const pageSize = 30;
const fields = "id, subject, status, created_at, updated_at";
const bookingFields = "id, slot, topic, status, created_at";
const threadSummary = `t.id, t.subject, t.status, t.created_at, t.updated_at,
  m.sender AS last_sender, substr(m.body, 1, 120) AS last_message`;
const lastMessageJoin = `LEFT JOIN support_messages m ON m.id = (
  SELECT id FROM support_messages WHERE thread_id = t.id ORDER BY id DESC LIMIT 1
)`;
const authRequired = "Accedi per continuare.";
const notFound = "Elemento non trovato.";
const invalidMessage = "Scrivi un messaggio di massimo 2.000 caratteri.";
const rome = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23"
});

function validSlot(slot) {
  const localFormat = date => rome.format(date).replace(" ", "T");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(slot)) return false;
  const utc = Date.parse(slot + ":00Z");
  if (!Number.isFinite(utc)) return false;
  const now = new Date();
  const latest = new Date(now.getTime() + 180 * 86400000);
  return slot > localFormat(now) && slot <= localFormat(latest) &&
    [1, 2].some(offset => localFormat(new Date(utc - offset * 3600000)) === slot);
}

async function payload(request, limit = 9000) {
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      Number(request.headers.get("content-length")) > limit) return null;
  const body = await request.text();
  if (body.length > limit) return null;
  try { return JSON.parse(body); } catch { return null; }
}

async function inbox(db, user, staff, url, canManage) {
  const limit = pageSize + 1;
  const offset = key => Math.min(30000, Math.max(0, Number.parseInt(url.searchParams.get(key), 10) || 0));
  const threadsOffset = offset("threads");
  const bookingsOffset = offset("bookings");
  const [threads, bookings] = await db.batch(staff ? [
    db.prepare(`SELECT ${threadSummary}, t.visitor_email FROM support_threads t ${lastMessageJoin}
      ORDER BY t.updated_at DESC, t.id LIMIT ? OFFSET ?`).bind(limit, threadsOffset),
    db.prepare(`SELECT ${bookingFields}, visitor_email, contact_type, contact_value FROM consultations
      ORDER BY created_at DESC, id LIMIT ? OFFSET ?`).bind(limit, bookingsOffset)
  ] : [
    db.prepare(`SELECT ${threadSummary} FROM support_threads t ${lastMessageJoin} WHERE t.visitor_id = ?
      ORDER BY t.updated_at DESC, t.id LIMIT ? OFFSET ?`).bind(user.id, limit, threadsOffset),
    db.prepare(`SELECT ${bookingFields} FROM consultations WHERE visitor_id = ?
      ORDER BY created_at DESC, id LIMIT ? OFFSET ?`).bind(user.id, limit, bookingsOffset)
  ]);
  return json({
    threads: threads.results.slice(0, pageSize), moreThreads: threads.results.length > pageSize,
    bookings: bookings.results.slice(0, pageSize), moreBookings: bookings.results.length > pageSize,
    pageSize, staff: canManage
  });
}

async function openThread(db, user, body, now) {
  const message = text(body.message, 2000);
  if (!message || !uuid.test(String(body.key))) return error(invalidMessage, 400);
  const open = await db.prepare("SELECT id FROM support_threads WHERE visitor_id = ? AND status = 'open'").bind(user.id).first();
  if (open) return json({ id: open.id, existing: true });
  const recent = await db.prepare("SELECT COUNT(*) AS count FROM support_threads WHERE visitor_id = ? AND created_at >= ?")
    .bind(user.id, now - 3600000).first();
  if (recent.count >= 5) return error("Hai aperto diverse chat di recente. Riprova tra poco.", 429);

  const id = body.key;
  const subject = ((user.guest ? user.name + " · " : "") + message).split(/\s+/).join(" ").slice(0, 85);
  await db.batch([
    db.prepare(`INSERT OR IGNORE INTO support_threads (id, visitor_id, visitor_email, subject, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)`).bind(id, user.id, user.email, subject, now, now),
    db.prepare(`INSERT OR IGNORE INTO support_messages (thread_id, sender, body, created_at, client_id)
      SELECT id, 'visitor', ?, ?, ? FROM support_threads WHERE id = ? AND visitor_id = ?`)
      .bind(message, now, body.key, id, user.id)
  ]);
  const winner = await db.prepare(`SELECT id FROM support_threads WHERE visitor_id = ? AND (id = ? OR status = 'open')
    ORDER BY id = ? DESC LIMIT 1`).bind(user.id, id, id).first();
  return winner ? json({ id: winner.id, existing: winner.id !== id }, 201) : error("Riprova tra poco.", 409);
}

async function threadRoute(db, user, staff, request, url, id, body, now) {
  const thread = await db.prepare(`SELECT ${fields}, visitor_id, visitor_email FROM support_threads
    WHERE id = ? AND (? = 1 OR visitor_id = ?)`).bind(id, Number(staff), user.id).first();
  if (!thread) return error(notFound, 404);
  if (request.method === "GET") {
    const before = Number.parseInt(url.searchParams.get("before"), 10);
    const records = await db.prepare(`SELECT id, sender, body, created_at FROM support_messages
      WHERE thread_id = ? AND id < ? ORDER BY id DESC LIMIT 101`)
      .bind(id, Number.isSafeInteger(before) && before > 0 ? before : Number.MAX_SAFE_INTEGER).all();
    delete thread.visitor_id;
    if (!staff) delete thread.visitor_email;
    return json({ thread, messages: records.results.slice(0, 100).reverse(), older: records.results.length > 100 });
  }
  if (staff && body.action === "resolve") {
    await db.prepare("UPDATE support_threads SET status = 'resolved', updated_at = ? WHERE id = ? AND status = 'open'")
      .bind(now, id).run();
    return json({ ok: true });
  }
  const message = text(body.message, 2000);
  const sender = staff ? "staff" : "visitor";
  if (!message || !uuid.test(String(body.key))) return error(invalidMessage, 400);
  const [insert] = await db.batch([
    db.prepare(`INSERT OR IGNORE INTO support_messages (thread_id, sender, body, created_at, client_id)
      SELECT id, ?, ?, ?, ? FROM support_threads WHERE id = ? AND status = 'open'
        AND 12 > (SELECT COUNT(*) FROM support_messages WHERE thread_id = ? AND sender = ? AND created_at >= ?)`)
      .bind(sender, message, now, body.key, id, id, sender, now - 60000),
    db.prepare(`UPDATE support_threads SET updated_at = MAX(updated_at, ?) WHERE id = ? AND EXISTS (
      SELECT 1 FROM support_messages WHERE thread_id = ? AND sender = ? AND client_id = ?
    )`).bind(now, id, id, sender, body.key)
  ]);
  if (insert.meta.changes || await db.prepare("SELECT id FROM support_messages WHERE thread_id = ? AND sender = ? AND client_id = ?")
    .bind(id, sender, body.key).first()) return json({ ok: true });
  const latest = await db.prepare("SELECT status FROM support_threads WHERE id = ?").bind(id).first();
  return latest.status === "resolved" ? error("Questa conversazione è stata chiusa.", 409) :
    error("Hai inviato diversi messaggi. Riprova tra qualche secondo.", 429);
}

async function bookingRoute(db, user, staff, id, body, now) {
  if (!id && !staff) {
    const slot = text(body.slot, 16);
    const topic = text(body.topic, 600);
    if (!topic || !validSlot(slot) || !uuid.test(String(body.key))) {
      return error("Inserisci un argomento e scegli un orario futuro entro 180 giorni.", 400);
    }
    if (!/T(?:1[1-9]|2[0-3]|00):00$/.test(slot)) {
      return error("Scegli un orario dalle 11:00 alle 00:00, a intervalli di un’ora.", 400);
    }
    const contactType = body.contactType;
    const contactValue = text(body.contactValue, contactType === "email" ? 254 : 32);
    if (contactType === "email") {
      if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(contactValue)) return error("Inserisci un indirizzo email valido.", 400);
    } else if (contactType === "phone") {
      const digits = contactValue.replace(/\D/g, "");
      if (!/^\+?[0-9 (.)-]+$/.test(contactValue) || digits.length < 7 || digits.length > 15) {
        return error("Inserisci un numero di telefono valido, con prefisso se internazionale.", 400);
      }
    } else {
      return error("Scegli un recapito tra email e telefono.", 400);
    }
    const existing = await db.prepare(`SELECT id FROM consultations WHERE visitor_id = ?
      AND (id = ? OR (slot = ? AND status IN ('pending', 'confirmed')))`).bind(user.id, body.key, slot).first();
    if (existing) return json({ id: existing.id, existing: true });
    const added = await db.prepare(`INSERT OR IGNORE INTO consultations (id, visitor_id, visitor_email, slot, topic, created_at, contact_type, contact_value)
      SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE
        5 > (SELECT COUNT(*) FROM consultations WHERE visitor_id = ? AND status = 'pending')`)
      .bind(body.key, user.id, user.email, slot, topic, now, contactType, contactValue, user.id).run();
    if (added.meta.changes) return json({ id: body.key, existing: false }, 201);
    const duplicate = await db.prepare(`SELECT id FROM consultations WHERE visitor_id = ?
      AND (id = ? OR (slot = ? AND status IN ('pending', 'confirmed')))`).bind(user.id, body.key, slot).first();
    return duplicate ? json({ id: duplicate.id, existing: true }) :
      error("Hai già cinque richieste in attesa. Annullane una prima di inviarne un’altra.", 429);
  }
  if (!id) return error(notFound, 404);
  const booking = await db.prepare(`SELECT status, slot FROM consultations WHERE id = ? AND (? = 1 OR visitor_id = ?)`)
    .bind(id, Number(staff), user.id).first();
  if (!booking) return error(notFound, 404);
  const status = body.status;
  if (status === "cancelled" && ["pending", "confirmed", "cancelled"].includes(booking.status)) {
    await db.prepare("UPDATE consultations SET status = 'cancelled' WHERE id = ? AND status IN ('pending', 'confirmed')").bind(id).run();
    return json({ ok: true });
  }
  if (!staff || !["declined", "confirmed"].includes(status)) return error("Azione non disponibile.", 400);
  if (booking.status === status) return json({ ok: true });
  if (booking.status !== "pending") return error("La richiesta è già stata aggiornata.", 409);
  if (status === "confirmed" && !validSlot(booking.slot)) return error("L’orario richiesto è già passato.", 409);
  const updated = await db.prepare(`UPDATE consultations SET status = ? WHERE id = ? AND status = 'pending'
    AND (? <> 'confirmed' OR NOT EXISTS (SELECT 1 FROM consultations WHERE slot = ? AND status = 'confirmed'))`)
    .bind(status, id, status, booking.slot).run();
  if (updated.meta.changes) return json({ ok: true });
  return error("La richiesta è stata aggiornata oppure l’orario è già occupato.", 409);
}

async function sendContact(db, body, now) {
  const name = text(body.name, 100);
  const email = text(body.email, 254).toLowerCase();
  const phone = text(body.phone, 32);
  const message = text(body.message, 3000);
  const plan = body.plan;
  if (!name || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email) || !message ||
      !["", "Essential", "Professional", "Elite"].includes(plan) ||
      (body.phone !== "" && (!/^\+?[0-9 (.)-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, "")))) ||
      !uuid.test(String(body.key)) || body.website !== "") {
    return error("Controlla i dati del modulo e riprova.", 400);
  }
  const result = await db.prepare(
    "INSERT OR IGNORE INTO contact_requests (id, name, email, phone, plan, message, created_at) " +
    "SELECT ?, ?, ?, ?, ?, ?, ? WHERE " +
    "(SELECT COUNT(*) FROM contact_requests WHERE email = ? AND created_at >= ?) < 5 AND " +
    "(SELECT COUNT(*) FROM contact_requests WHERE created_at >= ?) < 120"
  ).bind(body.key, name, email, phone, plan, message, now, email, now - 3600000, now - 3600000).run();
  if (result.meta.changes) return json({ ok: true }, 201);
  const previous = await db.prepare(
    "SELECT id FROM contact_requests WHERE id = ? AND name = ? AND email = ? AND phone = ? AND plan = ? AND message = ?"
  ).bind(body.key, name, email, phone, plan, message).first();
  return previous ? json({ ok: true }) : error("Troppe richieste. Riprova più tardi.", 429);
}

async function contactInbox(db, url) {
  const offset = Math.min(30000, Math.max(0, Number.parseInt(url.searchParams.get("offset"), 10) || 0));
  const { results } = await db.prepare(
    "SELECT id, name, email, phone, plan, message, created_at FROM contact_requests ORDER BY created_at DESC, id LIMIT ? OFFSET ?"
  ).bind(pageSize + 1, offset).all();
  return json({ contacts: results.slice(0, pageSize), moreContacts: results.length > pageSize, pageSize });
}

async function digest(value) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, "0")).join("");
}

export async function guestRequest(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  if (origin !== githubPagesOrigin && origin !== url.origin && (origin || request.method !== "GET")) {
    return error("Richiesta non autorizzata.", 403);
  }
  const headers = new Headers({ Vary: "Origin", "Cache-Control": "no-store" });
  if (origin === githubPagesOrigin) headers.set("Access-Control-Allow-Origin", origin);
  if (request.method === "OPTIONS") {
    headers.set("Access-Control-Allow-Methods", "GET, POST");
    headers.set("Access-Control-Allow-Headers", "Content-Type, X-Elvora-Guest");
    return new Response(null, {status:204, headers});
  }
  let response;
  try {
    response = await guestRoute(request, env, url);
  } catch {
    response = error("Servizio temporaneamente non disponibile. Riprova tra poco.", 503);
  }
  for (const [key,value] of headers) response.headers.set(key,value);
  return response;
}

async function guestRoute(request, env, url) {
  const db = env.DB;
  const now = Date.now();
  if (url.pathname === "/api/ospiti/sessione" && request.method === "POST") {
    const body = await payload(request, 1500);
    const name = text(body?.name, 40);
    const email = text(body?.email, 254).toLowerCase();
    if (!name || /[\x00-\x1f]/.test(name) || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
      return error("Controlla i dati del modulo e riprova.",400);
    }
    const token = crypto.randomUUID() + crypto.randomUUID();
    const source = await digest(Math.floor(now / 86400000) + ":" + (request.headers.get("CF-Connecting-IP") || "unknown"));
    const expires = now + 30 * 86400000;
    await db.prepare("DELETE FROM guest_sessions WHERE expires_at <= ?").bind(now).run();
    const result = await db.prepare(`INSERT INTO guest_sessions
      (token_hash,visitor_id,name,email,source_hash,created_at,expires_at)
      SELECT ?,?,?,?,?,?,? WHERE 20 > (SELECT COUNT(*) FROM guest_sessions WHERE source_hash=? AND created_at>=?)`)
      .bind(await digest(token), "guest:"+crypto.randomUUID(), name, email, source, now, expires, source, now-3600000).run();
    if (!result.meta.changes) return error("Troppe richieste. Riprova più tardi.",429);
    return json({token,expires},201);
  }
  const token = request.headers.get("X-Elvora-Guest");
  if (!token || token.length !== 72) return error(authRequired,401);
  const hash = await digest(token);
  const guest = await db.prepare("SELECT visitor_id AS id,name,email FROM guest_sessions WHERE token_hash=? AND expires_at>?")
    .bind(hash, now).first();
  if (!guest) return error(authRequired,401);
  if (url.pathname === "/api/ospiti/esci" && request.method === "POST") {
    await db.prepare("UPDATE guest_sessions SET expires_at=?, token_hash=? WHERE token_hash=?")
      .bind(now+3600000,crypto.randomUUID(),hash).run();
    return json({ok:true});
  }
  if (!/^\/api\/ospiti(?:\/(?:chat|prenotazioni)(?:\/[a-f0-9-]+)?)?$/.test(url.pathname)) return error(notFound,404);
  return supportRequest(request,env,null,{...guest,guest:true});
}

export async function supportRequest(request, env, adminPage, guest = null) {
  const url = new URL(request.url);
  const user = guest || identity(request);
  const staffPage = ["/gestione", "/gestione/"].includes(url.pathname);
  const staffApi = url.pathname === "/api/gestione" || url.pathname.startsWith("/api/gestione/");
  const staff = !guest && isStaff(user, env);
  if (staffPage) {
    if (!user.id) return Response.redirect(new URL("/signin-with-chatgpt?return_to=%2Fgestione", url), 302);
    if (!staff) return new Response("Area riservata ai gestori di ELVORA.", { status: 403, headers: { "Cache-Control": "no-store" } });
    return new Response(adminPage, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  }
  const publicContact = url.pathname === "/api/contatti";
  if (!publicContact && (!user.id || !user.email)) return error(authRequired, 401);
  if (publicContact && request.method !== "POST") return error("Metodo non consentito.", 405);
  if (staffApi && !staff) return error("Area riservata ai gestori.", 403);
  if (!env.DB) return error("Servizio temporaneamente non disponibile.", 503);
  if (!["GET", "POST"].includes(request.method)) return error("Metodo non consentito.", 405);
  let body;
  if (request.method === "POST") {
    const origin = request.headers.get("origin");
    if (origin !== url.origin && !((publicContact || guest) && origin === githubPagesOrigin)) {
      return error("Richiesta non autorizzata.", 403);
    }
    body = await payload(request, publicContact ? 22000 : undefined);
    if (!body || typeof body !== "object" || Array.isArray(body)) return error("Richiesta non valida.", 400);
  }
  const route = url.pathname.replace(/^\/api\/(?:supporto|gestione|contatti|ospiti)/, "");
  const [, collection, id, extra] = route.split("/");
  if (extra || (id && !uuid.test(id))) return error(notFound, 404);
  const now = Date.now();
  try {
    if (publicContact) return await sendContact(env.DB, body, now);
    if (staffApi && collection === "contatti" && !id && request.method === "GET") return await contactInbox(env.DB, url);
    if (!staffApi && collection === "assistente" && !id && request.method === "POST") {
      return await answerAssistant(env, user.id, body, now);
    }
    if (!collection && request.method === "GET") return await inbox(env.DB, user, staffApi, url, staff);
    if (collection === "chat") {
      if (id) return await threadRoute(env.DB, user, staffApi, request, url, id, body, now);
      if (!staffApi && request.method === "POST") return await openThread(env.DB, user, body, now);
    }
    if (collection === "prenotazioni" && request.method === "POST") {
      return await bookingRoute(env.DB, user, staffApi, id, body, now);
    }
  } catch (cause) {
    console.error("ELVORA support error", cause?.name ?? "Error");
    return error("Servizio temporaneamente non disponibile. Riprova tra poco.", 503);
  }
  return error(notFound, 404);
}
