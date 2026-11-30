import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Función pública (sin sesión) para el widget de chat de la burbuja en
// index.html. Los visitantes no tienen cuenta ni rol en Supabase Auth, así
// que esta función usa la SERVICE_ROLE_KEY (inyectada automáticamente por
// Supabase en toda Edge Function, no es un secreto nuevo) para saltar las
// políticas RLS de "solo staff" de chat_conversations/chat_messages_widget
// de forma controlada: valida y limita todo lo que entra antes de escribir.
//
// Traducción: Google público y, si falla (desde Supabase suele dar 429),
// MyMemory como respaldo — ver translate(). Si ambos fallan, el mensaje se
// guarda igual con el texto original (nunca se pierde por un fallo externo).
//
// Cada conversación NUEVA exige nombre + un dato de contacto (correo o
// WhatsApp) antes del primer mensaje — con eso se crea (o actualiza, si ya
// existía por el mismo correo/teléfono) un lead real en la tabla `contacts`,
// marcado con source="Chat web", para que aparezca en el CRM del panel y
// pueda recibir campañas igual que cualquier otro lead.
//
// Tenant fijo: este widget es solo para KEYS (vitrina-demo) por ahora.
const TENANT_ID = "b0595b11-afa2-41de-8296-51ead8b14ecf";
const KEYS_BREVO_API_KEY = Deno.env.get("KEYS_BREVO_API_KEY");
const KEYS_TELEGRAM_BOT_TOKEN = Deno.env.get("KEYS_TELEGRAM_BOT_TOKEN");
// chat_id personal de Yeison con su bot @Keys_digital_bot (no es secreto —
// solo identifica a qué conversación de Telegram se manda el aviso; sin el
// token nadie más puede usarlo para enviarle mensajes).
const KEYS_TELEGRAM_CHAT_ID = "1825288782";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const sb = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// ---------- Traducción (sin cuenta ni llave) ----------
// 1) Google Translate público (rápido, pero desde los servidores de Supabase
//    suele responder 429 "demasiadas solicitudes", visto el 28 oct 2026).
// 2) Respaldo: MyMemory (api.mymemory.translated.net) con el correo de KEYS en
//    `de=`, que sube el cupo gratis a ~50.000 caracteres/día. Acepta máx ~500
//    bytes por llamada, así que el texto se parte en trozos por oraciones.
// Si todo falla, se devuelve el texto original con ok=false (el mensaje nunca
// se pierde; solo queda sin traducir).
const MYMEMORY_EMAIL = "keysmarketingdigital@gmail.com";

type TrResult = { text: string; detected: string; ok: boolean; via: string };

function decodeEntities(s: string) {
  return s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

function chunkText(text: string, maxBytes = 450): string[] {
  const enc = new TextEncoder();
  const parts = text.match(/[^.!?\n]+[.!?\n]*\s*/g) || [text];
  const out: string[] = [];
  let cur = "";
  for (const p of parts) {
    if (enc.encode(cur + p).length <= maxBytes) { cur += p; continue; }
    if (cur) out.push(cur);
    if (enc.encode(p).length <= maxBytes) { cur = p; continue; }
    // oración muy larga: cortar por palabras
    cur = "";
    for (const w of p.split(/(\s+)/)) {
      if (enc.encode(cur + w).length > maxBytes && cur) { out.push(cur); cur = ""; }
      cur += w;
    }
  }
  if (cur) out.push(cur);
  return out.filter((c) => c.trim());
}

async function fetchWithTimeout(url: string, ms: number) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { signal: ctl.signal }); } finally { clearTimeout(t); }
}

async function viaGoogle(text: string, target: string, source: string): Promise<TrResult | null> {
  try {
    const url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=" + encodeURIComponent(source) +
      "&tl=" + encodeURIComponent(target) + "&dt=t&q=" + encodeURIComponent(text);
    const resp = await fetchWithTimeout(url, 4000);
    if (!resp.ok) throw new Error("google_http_" + resp.status);
    const data = await resp.json();
    const translated = Array.isArray(data?.[0]) ? data[0].map((seg: unknown[]) => seg?.[0] ?? "").join("") : "";
    if (!translated) throw new Error("google_empty");
    const detected = source !== "auto" ? source : (typeof data?.[2] === "string" ? data[2] : "");
    return { text: translated, detected: (detected || source).slice(0, 2).toLowerCase(), ok: true, via: "google" };
  } catch (e) {
    console.warn("translate google failed:", String(e));
    return null;
  }
}

async function myMemoryOne(q: string, from: string, target: string) {
  const url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(q) +
    "&langpair=" + encodeURIComponent(from + "|" + target) + "&de=" + encodeURIComponent(MYMEMORY_EMAIL);
  const resp = await fetchWithTimeout(url, 8000);
  if (!resp.ok) throw new Error("mymemory_http_" + resp.status);
  const data = await resp.json();
  const details = String(data?.responseDetails ?? "") + " " + String(data?.responseData?.translatedText ?? "");
  if (/DISTINCT LANGUAGES/i.test(details)) return { same: true, text: q, detected: target };
  if (String(data?.responseStatus) !== "200" || data?.quotaFinished === true) throw new Error("mymemory_status_" + data?.responseStatus + " " + details.slice(0, 120));
  const t = decodeEntities(String(data?.responseData?.translatedText ?? ""));
  if (!t) throw new Error("mymemory_empty");
  const det = String(data?.responseData?.detectedLanguage ?? "").slice(0, 2).toLowerCase();
  return { same: false, text: t, detected: det };
}

async function viaMyMemory(text: string, target: string, source: string): Promise<TrResult | null> {
  try {
    const chunks = chunkText(text);
    let from = source === "auto" ? "Autodetect" : source;
    let detected = source === "auto" ? "" : source;
    const out: string[] = [];
    for (let i = 0; i < chunks.length; i++) {
      const r = await myMemoryOne(chunks[i], from, target);
      if (r.same) {
        // Ya está en el idioma destino: no hay nada que traducir.
        if (i === 0) return { text, detected: target, ok: true, via: "mymemory-same" };
        out.push(chunks[i]); continue;
      }
      if (i === 0 && source === "auto") { detected = r.detected || ""; if (detected) from = detected; }
      out.push(r.text);
    }
    // Conservar espacios entre trozos
    const joined = out.map((s, i) => (i < out.length - 1 && !/\s$/.test(s) ? s + " " : s)).join("");
    return { text: joined.trim(), detected: detected || "es", ok: true, via: "mymemory" };
  } catch (e) {
    console.warn("translate mymemory failed:", String(e));
    return null;
  }
}

async function translate(text: string, target: string, source = "auto"): Promise<TrResult> {
  if (source !== "auto" && source === target) return { text, detected: source, ok: true, via: "same" };
  const g = await viaGoogle(text, target, source);
  if (g) {
    if (g.detected === target) return { text, detected: target, ok: true, via: "google-same" };
    return g;
  }
  const m = await viaMyMemory(text, target, source);
  if (m) return m;
  console.error("translate: all providers failed");
  return { text, detected: source === "auto" ? "es" : source, ok: false, via: "none" };
}


function escapeHtml(s: string) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string)
  );
}

async function notifyKeys(visitorName: string, originalText: string, originalLang: string, esText: string, conversationId: string, isNewLead: boolean) {
  if (!KEYS_BREVO_API_KEY) return;
  try {
    const sameLang = originalLang === "es";
    const html = `
      <html><body style="font-family:Arial,sans-serif;color:#111;max-width:600px;margin:0 auto;padding:24px">
        <h1 style="color:#0f172a;font-size:18px">${isNewLead ? "🆕 Nuevo lead desde el chat de la web" : "💬 Nuevo mensaje del chat de la web"}</h1>
        <p><b>De:</b> ${escapeHtml(visitorName || "Visitante anónimo")} (idioma detectado: ${escapeHtml(originalLang)})</p>
        <p style="white-space:pre-wrap;background:#f1f5f9;padding:12px;border-radius:6px">${escapeHtml(esText)}</p>
        ${!sameLang ? `<p style="font-size:13px;color:#666"><b>Mensaje original (${escapeHtml(originalLang)}):</b><br><span style="white-space:pre-wrap">${escapeHtml(originalText)}</span></p>` : ""}
        <p style="font-size:12px;color:#666">Responde desde el panel privado → pestaña Mensajes. Conversación: ${escapeHtml(conversationId)}</p>
      </body></html>`;
    await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": KEYS_BREVO_API_KEY, "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        sender: { email: "keysmarketingdigital@gmail.com", name: "Chat web KEYS" },
        to: [{ email: "keysmarketingdigital@gmail.com" }],
        subject: isNewLead ? "🆕 Nuevo lead desde el chat de la web" : "💬 Nuevo mensaje en el chat de la web",
        htmlContent: html,
      }),
    });
  } catch {
    // Notificación es "nice to have" — nunca debe tumbar el guardado del mensaje.
  }
}

// Aviso instantáneo a Telegram (@Keys_digital_bot) — mismo criterio que el
// correo: si falta el secreto o falla la llamada, no debe tumbar el guardado
// del mensaje, solo se pierde el aviso.
async function notifyTelegram(visitorName: string, originalText: string, originalLang: string, esText: string, isNewLead: boolean) {
  if (!KEYS_TELEGRAM_BOT_TOKEN) return;
  try {
    const sameLang = originalLang === "es";
    const title = isNewLead ? "🆕 Nuevo lead desde el chat de la web" : "💬 Nuevo mensaje en el chat de la web";
    let text = `${title}\n\nDe: ${visitorName || "Visitante anónimo"} (idioma: ${originalLang})\n\n"${esText}"`;
    if (!sameLang) text += `\n\nOriginal (${originalLang}):\n"${originalText}"`;
    text += `\n\nResponde desde el panel → pestaña Mensajes.`;
    await fetch(`https://api.telegram.org/bot${KEYS_TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: KEYS_TELEGRAM_CHAT_ID, text }),
    });
  } catch {
    // Igual que el correo: el aviso nunca debe tumbar el guardado del mensaje.
  }
}

function normPhone(p: string) {
  return p.replace(/[^0-9+]/g, "");
}

// Crea o reutiliza el lead en `contacts` para esta conversación nueva.
// Busca primero por correo o teléfono (dentro del mismo tenant) para no
// duplicar si la persona ya había escrito antes desde otro navegador/visita.
// consent = el visitante marcó la casilla de autorización (política de privacidad + contacto
// por correo/WhatsApp). Sin ella el lead se guarda, pero sin permiso de promociones.
async function upsertLead(name: string, email: string, phone: string, firstMessageEs: string, consent: boolean): Promise<string | null> {
  try {
    let existing: { id: string } | null = null;
    if (email) {
      const { data } = await sb.from("contacts").select("id").eq("tenant_id", TENANT_ID).eq("email", email).maybeSingle();
      existing = data;
    }
    if (!existing && phone) {
      const { data } = await sb.from("contacts").select("id").eq("tenant_id", TENANT_ID).eq("phone", phone).maybeSingle();
      existing = data;
    }
    const note = `[Chat web] ${new Date().toISOString().slice(0, 10)} — primer mensaje: ${firstMessageEs}`.slice(0, 1000);

    if (existing) {
      const now = new Date().toISOString();
      await sb.from("contacts").update({
        last_contact_at: now,
        notes: note,
        ...(consent ? {
          data_consent_at: now, marketing_consent_at: now,
          ...(email ? { email_opt_in: true } : {}), ...(phone ? { whatsapp_opt_in: true } : {}),
        } : {}),
      }).eq("id", existing.id);
      return existing.id;
    }

    const { data: created, error } = await sb.from("contacts").insert({
      tenant_id: TENANT_ID,
      name: name || null,
      email: email || null,
      phone: phone || null,
      source: "Chat web",
      stage: "nuevo",
      email_opt_in: consent && !!email,
      whatsapp_opt_in: consent && !!phone,
      data_consent_at: consent ? new Date().toISOString() : null,
      marketing_consent_at: consent ? new Date().toISOString() : null,
      notes: note,
      last_contact_at: new Date().toISOString(),
    }).select("id").single();
    if (error) return null;
    return created.id;
  } catch {
    return null;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }

  const action = String(body.action ?? "");

  if (action === "send") {
    const text = String(body.text ?? "").trim().slice(0, 2000);
    const visitorName = body.visitor_name ? String(body.visitor_name).trim().slice(0, 120) : "";
    const visitorEmail = body.visitor_email ? String(body.visitor_email).trim().toLowerCase().slice(0, 160) : "";
    const visitorPhone = body.visitor_phone ? normPhone(String(body.visitor_phone)).slice(0, 30) : "";
    let conversationId = body.conversation_id ? String(body.conversation_id) : null;
    const dataConsent = body.data_consent === true;

    if (!text) return json({ error: "empty_text" }, 400);

    const isNewConversation = !conversationId;
    if (isNewConversation && !visitorEmail && !visitorPhone) {
      return json({ error: "missing_contact_info", detail: "Se necesita correo o WhatsApp para iniciar la conversación." }, 400);
    }

    const tr = await translate(text, "es");
    const esText = tr.text;
    const originalLang = tr.detected || "es";

    let contactId: string | null = null;

    if (isNewConversation) {
      contactId = await upsertLead(visitorName, visitorEmail, visitorPhone, esText, dataConsent);

      const { data: conv, error: convErr } = await sb
        .from("chat_conversations")
        .insert({ tenant_id: TENANT_ID, visitor_name: visitorName || null, visitor_lang: originalLang, contact_id: contactId })
        .select("id")
        .single();
      if (convErr) return json({ error: "db_error", detail: convErr.message }, 500);
      conversationId = conv.id;
    } else {
      // status "abierta": si Yeison la había quitado de la bandeja ("eliminada"),
      // reaparece al volver a escribir el visitante.
      await sb.from("chat_conversations")
        .update(tr.ok ? { last_message_at: new Date().toISOString(), visitor_lang: originalLang, status: "abierta" } : { last_message_at: new Date().toISOString(), status: "abierta" })
        .eq("id", conversationId)
        .eq("tenant_id", TENANT_ID);
    }

    const { data: msg, error: msgErr } = await sb
      .from("chat_messages_widget")
      .insert({
        tenant_id: TENANT_ID,
        conversation_id: conversationId,
        sender: "visitante",
        original_text: text,
        original_lang: originalLang,
        translated_text: esText,
        translated_lang: "es",
      })
      .select("id, created_at")
      .single();
    if (msgErr) return json({ error: "db_error", detail: msgErr.message }, 500);

    await notifyKeys(visitorName, text, originalLang, esText, conversationId as string, isNewConversation);
    await notifyTelegram(visitorName, text, originalLang, esText, isNewConversation);

    return json({ conversation_id: conversationId, message_id: msg.id, created_at: msg.created_at, detected_lang: originalLang });
  }

  if (action === "poll") {
    const conversationId = body.conversation_id ? String(body.conversation_id) : "";
    if (!conversationId) return json({ error: "missing_conversation_id" }, 400);

    const { data: msgs, error } = await sb
      .from("chat_messages_widget")
      .select("id, sender, original_text, original_lang, translated_text, translated_lang, created_at")
      .eq("conversation_id", conversationId)
      .eq("tenant_id", TENANT_ID)
      .order("created_at", { ascending: true })
      .limit(200);
    if (error) return json({ error: "db_error", detail: error.message }, 500);

    const messages = (msgs || []).map((m) => ({
      id: m.id,
      sender: m.sender,
      created_at: m.created_at,
      view_text: m.sender === "visitante" ? m.original_text : m.translated_text,
      view_lang: m.sender === "visitante" ? m.original_lang : m.translated_lang,
      is_translated: m.sender === "keys" && m.original_lang !== m.translated_lang,
      original_text: m.original_text,
      original_lang: m.original_lang,
    }));

    return json({ messages });
  }

  return json({ error: "unknown_action" }, 400);
});
