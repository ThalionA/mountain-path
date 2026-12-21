// Open comments API — Cloudflare Worker + D1.
// POST /api/comments  -> store a comment as unapproved, email the owner
// GET  /api/comments?slug=... -> list approved comments for a page
// GET  /api/moderate?a=approve|delete|unsub&id=..&s=sig -> confirm page
// POST /api/moderate?... -> do it (thread notifications only in legacy SMTP mode)
import { sendMail } from "./mail.js"

const MAX_AUTHOR = 60
const MAX_BODY = 4000
const MAX_EMAIL = 254
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/
const RATE_LIMIT = 5 // comments per IP...
const RATE_WINDOW = 3600 // ...per hour

const enc = new TextEncoder()
const hex = (buf) =>
  Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")

async function hashIp(ip, salt) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(salt + "|" + ip)))
}

function hmacKey(env) {
  return crypto.subtle.importKey(
    "raw",
    enc.encode(env.MOD_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  )
}

// Never build signed links from a request hostname or forwarded headers.
const WORKER_ORIGIN = "https://mountainpath-comments.theoamvr.workers.dev"

async function actionUrl(env, a, id) {
  const sig = hex(await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(`${a}:${id}`)))
  return `${WORKER_ORIGIN}/api/moderate?a=${a}&id=${id}&s=${sig}`
}

async function verify(env, a, id, sig) {
  const bytes = new Uint8Array((sig.match(/[0-9a-f]{2}/g) || []).map((h) => parseInt(h, 16)))
  return crypto.subtle.verify("HMAC", await hmacKey(env), bytes, enc.encode(`${a}:${id}`))
}

// The restricted binding takes precedence, even if an old SMTP secret still exists.
const smtpOn = (env) => Boolean(!env.NOTIFY && env.SMTP_USER && env.SMTP_PASS && env.MOD_SECRET)

function corsHeaders(env, req) {
  const allowed = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  const origin = req.headers.get("Origin") || ""
  return {
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0] || "",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  }
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  })
}

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`)

function page(inner, status = 200) {
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
      `<meta name="color-scheme" content="light dark"><title>The Mountain Path</title>` +
      `<body style="font:16px/1.5 system-ui,sans-serif;max-width:36rem;margin:2rem auto;padding:0 1rem">${inner}</body>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    },
  )
}

async function notifyOwner(env, c) {
  const approve = await actionUrl(env, "approve", c.id)
  const remove = await actionUrl(env, "delete", c.id)
  const subject = `New comment on ${c.slug} from ${c.author}`.replace(/[\r\n]+/g, " ").slice(0, 120)
  const intro = `${c.author}${c.email ? ` <${c.email}>` : ""} on ${env.SITE_URL}/${c.slug}:`
  const text = [intro, "", c.body, "", `Approve: ${approve}`, `Delete:  ${remove}`].join("\n")
  const message = { to: env.NOTIFY_TO, subject, text }
  if (env.NOTIFY) {
    return env.NOTIFY.send({
      ...message,
      from: "comments@themountainpath.uk",
      html:
        `<p>${esc(intro)}</p><blockquote>${esc(c.body).replaceAll("\n", "<br>")}</blockquote>` +
        `<p><a href="${esc(approve)}">Approve</a> · <a href="${esc(remove)}">Delete</a></p>`,
    })
  }
  return sendMail(env, message)
}

// Everyone else on the page who left an email and whose own comment was approved.
// Approval gates it: an address typed into a spam comment never gets mail.
async function notifyThread(env, c) {
  const { results } = await env.DB.prepare(
    "SELECT MIN(id) AS id, email FROM comments WHERE slug = ? AND approved = 1 AND email IS NOT NULL AND id != ? GROUP BY email",
  )
    .bind(c.slug, c.id)
    .all()
  for (const r of results || []) {
    if (r.email === c.email) continue
    const unsub = await actionUrl(env, "unsub", r.id)
    await sendMail(env, {
      to: r.email,
      subject: `New comment on ${c.slug}`,
      text: [
        `${c.author} left a new comment on ${env.SITE_URL}/${c.slug}:`,
        "",
        c.body,
        "",
        "—",
        "You're getting this because you commented on that page and left your email.",
        `Unsubscribe: ${unsub}`,
      ].join("\n"),
      headers: { "List-Unsubscribe": `<${unsub}>` },
    }).catch((e) => console.error("notify", r.id, e))
  }
}

const ACTIONS = {
  approve: { ask: "Approve this comment?", button: "Approve" },
  delete: { ask: "Delete this comment?", button: "Delete" },
  unsub: { ask: "Stop emails about new comments on this page?", button: "Unsubscribe" },
}

async function moderate(req, env, ctx, url) {
  const a = url.searchParams.get("a")
  const id = Number(url.searchParams.get("id"))
  const sig = url.searchParams.get("s") || ""
  if (!ACTIONS[a] || !Number.isInteger(id) || !env.MOD_SECRET || !(await verify(env, a, id, sig))) {
    return page("<p>This link is invalid.</p>", 403)
  }

  // The original D1 table has no email column. Only SMTP uses that optional migration.
  const fields = smtpOn(env) || a === "unsub" ? "id, slug, author, body, email" : "id, slug, author, body"
  const c = await env.DB.prepare(`SELECT ${fields} FROM comments WHERE id = ?`)
    .bind(id)
    .first()
  if (!c) return page("<p>That comment no longer exists.</p>", 404)

  // GET only shows a button: link scanners in mail clients follow GETs, never POSTs.
  if (req.method === "GET") {
    return page(
      `<p><strong>${esc(ACTIONS[a].ask)}</strong></p>` +
        `<p>${esc(c.slug)}</p>` +
        (a === "unsub" ? "" : `<blockquote><b>${esc(c.author)}</b><br>${esc(c.body)}</blockquote>`) +
        `<form method="post"><button style="font:inherit;padding:.4rem 1rem">${ACTIONS[a].button}</button></form>`,
    )
  }
  if (req.method !== "POST") return page("<p>Method not allowed.</p>", 405)

  if (a === "approve") {
    const { meta } = await env.DB.prepare(
      "UPDATE comments SET approved = 1 WHERE id = ? AND approved = 0",
    )
      .bind(id)
      .run()
    // changes = 0 on a second click, so the thread isn't emailed twice.
    if (meta.changes && smtpOn(env)) {
      ctx.waitUntil(notifyThread(env, c).catch((e) => console.error("thread", e)))
    }
    return page(`<p>Approved. <a href="${esc(env.SITE_URL)}/${esc(c.slug)}">See it live</a>.</p>`)
  }
  if (a === "delete") {
    await env.DB.prepare("DELETE FROM comments WHERE id = ?").bind(id).run()
    return page("<p>Deleted.</p>")
  }
  await env.DB.prepare("UPDATE comments SET email = NULL WHERE slug = ? AND email = ?")
    .bind(c.slug, c.email)
    .run()
  return page("<p>Done. You won't get any more emails about this page.</p>")
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url)
    const headers = corsHeaders(env, req)

    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers })
    if (url.pathname === "/api/moderate") return moderate(req, env, ctx, url)
    if (url.pathname !== "/api/comments") return json({ error: "not found" }, 404, headers)

    if (req.method === "GET") {
      const slug = url.searchParams.get("slug")
      if (!slug) return json({ error: "slug required" }, 400, headers)
      const { results } = await env.DB.prepare(
        "SELECT id, author, body, created_at FROM comments WHERE slug = ? AND approved = 1 ORDER BY created_at ASC LIMIT 200",
      )
        .bind(slug)
        .all()
      return json({ comments: results || [] }, 200, headers)
    }

    if (req.method === "POST") {
      let payload
      try {
        payload = await req.json()
      } catch {
        return json({ error: "malformed request" }, 400, headers)
      }

      const slug = String(payload.slug || "").trim()
      const author = String(payload.author || "").trim()
      const body = String(payload.body || "").trim()
      const email = smtpOn(env) ? String(payload.email || "").trim().toLowerCase() : ""
      const honeypot = String(payload.website || "").trim()

      // Honeypot tripped: report success, store nothing. Bots get no signal.
      if (honeypot) return json({ ok: true, pending: true }, 201, headers)

      if (!slug || !author || !body) {
        return json({ error: "name and comment are required" }, 400, headers)
      }
      if (author.length > MAX_AUTHOR) return json({ error: "name too long" }, 400, headers)
      if (body.length > MAX_BODY) return json({ error: "comment too long" }, 400, headers)
      if (email && (email.length > MAX_EMAIL || !EMAIL_RE.test(email))) {
        return json({ error: "that email address doesn't look right" }, 400, headers)
      }

      const ip = req.headers.get("CF-Connecting-IP") || "0.0.0.0"
      const ipHash = await hashIp(ip, env.IP_SALT || "unsalted")
      const now = Math.floor(Date.now() / 1000)

      const { results } = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM comments WHERE ip_hash = ? AND created_at > ?",
      )
        .bind(ipHash, now - RATE_WINDOW)
        .all()
      if ((results && results[0] && results[0].n) >= RATE_LIMIT) {
        return json({ error: "too many comments — try again later" }, 429, headers)
      }

      const insert = email
        ? env.DB.prepare(
            "INSERT INTO comments (slug, author, body, ip_hash, created_at, email, approved) VALUES (?, ?, ?, ?, ?, ?, 0)",
          ).bind(slug, author, body, ipHash, now, email)
        : env.DB.prepare(
            "INSERT INTO comments (slug, author, body, ip_hash, created_at, approved) VALUES (?, ?, ?, ?, ?, 0)",
          ).bind(slug, author, body, ipHash, now)
      const { meta } = await insert.run()

      if (env.MOD_SECRET && env.NOTIFY_TO && (env.NOTIFY || smtpOn(env))) {
        const c = { id: meta.last_row_id, slug, author, body, email }
        ctx.waitUntil(notifyOwner(env, c).catch((e) => console.error("owner", e.code || e.name)))
      }
      return json({ ok: true, pending: true }, 201, headers)
    }

    return json({ error: "method not allowed" }, 405, headers)
  },
}
