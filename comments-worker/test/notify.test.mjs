// Notifications + signed moderation links, against real SQLite (node:sqlite) loaded
// from schema.sql, and a scripted fake SMTP server. No network, no Cloudflare.
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"
import worker from "../src/index.js"
import { buildMessage, sendMail } from "../src/mail.js"

// D1's API surface the worker uses, over an in-memory SQLite.
function d1() {
  const db = new DatabaseSync(":memory:")
  db.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"))
  return {
    raw: db,
    prepare(sql) {
      let args = []
      const s = {
        bind(...a) {
          args = a
          return s
        },
        all: async () => ({ results: db.prepare(sql).all(...args) }),
        first: async () => db.prepare(sql).get(...args) ?? null,
        run: async () => {
          const r = db.prepare(sql).run(...args)
          return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }
        },
      }
      return s
    },
  }
}

// Speaks just enough SMTP; records each accepted message as { rcpt, subject, text, headers }.
function fakeSmtp(pass = "pw") {
  const sent = []
  const connect = () => {
    let push, pending = "", inData = false, data = "", rcpt
    const readable = new ReadableStream({
      start(c) {
        push = (s) => c.enqueue(new TextEncoder().encode(s))
        push("220 fake\r\n")
      },
    })
    const writable = new WritableStream({
      write(chunk) {
        pending += new TextDecoder().decode(chunk)
        let i
        while ((i = pending.indexOf("\r\n")) >= 0) {
          const line = pending.slice(0, i)
          pending = pending.slice(i + 2)
          if (inData) {
            if (line === ".") {
              inData = false
              sent.push(parse(rcpt, data))
              push("250 queued\r\n")
            } else data += line + "\r\n"
          } else if (line.startsWith("EHLO")) push("250-fake\r\n250 AUTH PLAIN\r\n")
          else if (line.startsWith("AUTH PLAIN"))
            push(Buffer.from(line.slice(11), "base64").toString() === `\0me@x.io\0${pass}` ? "235 ok\r\n" : "535 bad creds\r\n")
          else if (line.startsWith("RCPT TO:<")) (rcpt = line.slice(9, -1)), push("250 ok\r\n")
          else if (line === "DATA") (inData = true), (data = ""), push("354 go\r\n")
          else push("250 ok\r\n")
        }
      },
    })
    return { readable, writable, close() {} }
  }
  return { sent, connect }
}

function parse(rcpt, data) {
  const [head, ...rest] = data.split("\r\n\r\n")
  const headers = Object.fromEntries(head.split("\r\n").map((l) => [l.split(": ")[0], l.slice(l.indexOf(": ") + 2)]))
  const subject = Buffer.from(headers.Subject.match(/B\?(.*)\?=/)[1], "base64").toString()
  const text = Buffer.from(rest.join("").replace(/\r\n/g, ""), "base64").toString()
  return { rcpt, subject, text, headers }
}

const api = "https://mountainpath-comments.theoamvr.workers.dev"

function setup() {
  const smtp = fakeSmtp()
  const DB = d1()
  const env = {
    DB,
    ALLOWED_ORIGINS: "https://site.io",
    IP_SALT: "s",
    MOD_SECRET: "k",
    SMTP_USER: "me@x.io",
    SMTP_PASS: "pw",
    NOTIFY_TO: "owner@x.io",
    SITE_URL: "https://site.io/mp",
    SMTP_CONNECT: smtp.connect,
  }
  const pending = []
  const ctx = { waitUntil: (p) => pending.push(p) }
  const call = async (method, url, body) => {
    const r = await worker.fetch(
      new Request(url.startsWith("http") ? url : api + url, {
        method,
        headers: { Origin: "https://site.io", "CF-Connecting-IP": String(Math.random()), "Content-Type": "application/json" },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }),
      env,
      ctx,
    )
    await Promise.all(pending.splice(0))
    return r
  }
  const links = (text) => Object.fromEntries([...text.matchAll(/(\w+):\s+(https:\S+)/g)].map((m) => [m[1], m[2]]))
  return { env, DB, smtp, call, links }
}

test("local or explicitly isolated delivery tests have no production action links", async () => {
  const { env, call } = setup()
  const sent = []
  env.NOTIFY = { send: async (msg) => sent.push(msg) }
  const input = { slug: "s", author: "A", body: "https://example.org/api/moderate" }
  for (const origin of ["http://127.0.0.1:8787", "https://preview.invalid"]) {
    await call("POST", origin + "/api/comments", input)
  }
  env.MODERATION_TEST_MODE = "true"
  await call("POST", "/api/comments", input)
  assert.equal(sent.length, 3)
  for (const m of sent) {
    assert.match(m.subject, /private test/i)
    assert.match(m.text, /cannot change published comments/)
    assert.match(m.html, /<h1>Private test/)
    assert.doesNotMatch(m.text + m.html, /https?:|<a |<form|Approve|Delete|api\/moderate/i)
  }
})

test("non-canonical links and isolated previews refuse moderation without disclosing tokens", async () => {
  const { DB, env, smtp, call, links } = setup()
  await call("POST", "/api/comments", { slug: "s", author: "A", body: "private content" })
  const { Approve } = links(smtp.sent[0].text)
  const sig = new URL(Approve).searchParams.get("s")
  const invalid = [
    Approve + "!", Approve + "ab", Approve + "&a=approve", Approve + "&id=1", Approve + "&s=",
    Approve.replace(sig, sig.toUpperCase()), Approve.replace(sig, "%" + sig.charCodeAt(0).toString(16) + sig.slice(1)),
    Approve.replace("approve", "constructor"), Approve.replace("approve", "__proto__"),
    Approve.replace(api, "http://localhost:8787"), "/api/moderate?", "/api/moderate?a=approve&id=1&s=%XX",
    ...["0", "01", "-1", "1e0", "1.0", "9007199254740992"].map((id) => Approve.replace("id=1", "id=" + id)),
  ]
  for (const url of invalid) {
    const r = await call("POST", url)
    assert.equal(r.status, 403)
    const html = await r.text()
    assert.match(html, /<html lang="en-GB">/)
    assert.match(html, /<h1>.*invalid or expired/)
    assert.match(html, /Private tests cannot change published comments/)
    assert.doesNotMatch(html, /<form|private content|[a-f0-9]{64}/)
    assert.equal(r.headers.get("Cache-Control"), "no-store")
    assert.equal(r.headers.get("Referrer-Policy"), "no-referrer")
  }
  assert.equal((await call("PUT", Approve)).status, 405)
  env.MODERATION_TEST_MODE = true
  assert.equal((await call("POST", Approve)).status, 403)
  delete env.MODERATION_TEST_MODE
  env.MOD_SECRET = "rotated"
  assert.equal((await call("GET", Approve)).status, 403)
  assert.equal(DB.raw.prepare("SELECT approved FROM comments").get().approved, 0)
})

test("a removed comment explains why the signed link can no longer be used", async () => {
  const { smtp, call, links } = setup()
  await call("POST", "/api/comments", { slug: "s", author: "A", body: "private content" })
  const { Approve, Delete } = links(smtp.sent[0].text)
  assert.equal((await call("POST", Delete)).status, 200)
  for (const method of ["GET", "POST"]) {
    const r = await call(method, Approve)
    assert.equal(r.status, 410)
    const html = await r.text()
    assert.match(html, /<h1>Comment already removed/)
    assert.doesNotMatch(html, /<form|private content|[a-f0-9]{64}/)
  }
})

test("the trek index uses its canonical section URL in the alert and approval page", async () => {
  const { env, smtp, call, links } = setup()
  env.SITE_URL = "https://themountainpath.uk"
  const path = "expeditions/everest-base-camp/"
  await call("POST", "/api/comments", { slug: path + "index", author: "A", body: "B" })
  const { text } = smtp.sent[0]
  assert.ok(text.includes(env.SITE_URL + "/" + path + ":"))
  const { Approve } = links(text)
  const form = await (await call("GET", Approve)).text()
  assert.match(form, /<h1>Approve this comment\?<\/h1>/)
  const approved = await (await call("POST", Approve)).text()
  assert.ok(approved.includes(`href="${env.SITE_URL}/${path}"`))
  assert.equal((await (await call("GET", "/api/comments?slug=" + path + "index")).json()).comments.length, 1)
})

test("the restricted binding sends signed links on the original D1 schema without SMTP", async () => {
  const { DB, env, call, links } = setup()
  DB.raw.exec("ALTER TABLE comments DROP COLUMN email")
  delete env.SMTP_PASS
  delete env.SMTP_USER
  const sent = []
  env.NOTIFY = { send: async (msg) => sent.push(msg) }
  const r = await call("POST", "/api/comments", {
    slug: "musings/zen", author: "Ana\r\nBcc: someone", body: "<b>One</b>\nSecond line", email: "hidden@x.io",
  })
  assert.equal(r.status, 201)
  assert.equal(sent.length, 1)
  const [m] = sent
  assert.equal(m.from, "comments@themountainpath.uk")
  assert.equal(m.to, "owner@x.io")
  assert.doesNotMatch(m.subject, /[\r\n]/)
  assert.doesNotMatch(m.text + m.html, /hidden@x.io|preview\.invalid/)
  assert.match(m.html, /&#60;b&#62;One&#60;\/b&#62;<br>Second line/)
  const { Approve, Delete } = links(m.text)
  for (const url of [Approve, Delete]) {
    assert.equal(new URL(url).origin, "https://mountainpath-comments.theoamvr.workers.dev")
    assert.equal((await call("GET", url)).status, 200)
  }
  assert.equal(DB.raw.prepare("SELECT approved FROM comments").get().approved, 0)
  assert.equal((await call("POST", Approve)).status, 200)
  assert.equal(DB.raw.prepare("SELECT approved FROM comments").get().approved, 1)
  assert.equal(sent.length, 1)
  assert.equal((await call("POST", Delete)).status, 200)
  assert.equal(DB.raw.prepare("SELECT COUNT(*) AS n FROM comments").get().n, 0)
})

test("owner-only mode ignores supplied addresses and prevents legacy thread mail", async () => {
  const { DB, env, smtp, call, links } = setup()
  DB.raw.exec("INSERT INTO comments (slug, author, body, ip_hash, created_at, approved, email) VALUES ('s', 'A', 'B', 'h', 0, 1, 'earlier@x.io')")
  const sent = []
  env.NOTIFY = { send: async (msg) => sent.push(msg) }
  await call("POST", "/api/comments", { slug: "s", author: "A", body: "B", email: "reader@x.io" })
  assert.equal(DB.raw.prepare("SELECT email FROM comments WHERE approved = 0").get().email, null)
  await call("POST", links(sent[0].text).Approve)
  assert.equal(sent.length, 1)
  assert.equal(smtp.sent.length, 0)
})

test("no moderation secret or a binding failure leaves new comments pending", async (t) => {
  const { DB, env, call } = setup()
  const log = t.mock.method(console, "error", () => {})
  env.NOTIFY = { send: async () => { throw Object.assign(new Error("drop"), { code: "E_TEST" }) } }
  const input = { slug: "s", author: "A", body: "B" }
  assert.equal((await call("POST", "/api/comments", input)).status, 201)
  delete env.MOD_SECRET
  assert.equal((await call("POST", "/api/comments", input)).status, 201)
  assert.equal(log.mock.callCount(), 1)
  assert.deepEqual(log.mock.calls[0].arguments, ["owner", "E_TEST"])
  assert.equal(DB.raw.prepare("SELECT COUNT(*) AS n FROM comments WHERE approved = 0").get().n, 2)
})

test("a new comment emails the owner approve/delete links; the email is stored, never served", async () => {
  const { DB, smtp, call, links } = setup()
  const r = await call("POST", "/api/comments", { slug: "musings/zen", author: "Ana", body: "Lovely — ευχαριστώ", email: "Ana@Ex.com " })
  assert.equal(r.status, 201)
  assert.equal(DB.raw.prepare("SELECT email FROM comments").get().email, "ana@ex.com")

  assert.equal(smtp.sent.length, 1)
  const m = smtp.sent[0]
  assert.equal(m.rcpt, "owner@x.io")
  assert.equal(m.subject, "New comment on musings/zen from Ana")
  assert.match(m.text, /Lovely — ευχαριστώ/)
  assert.match(m.text, /https:\/\/site\.io\/mp\/musings\/zen/)
  assert.deepEqual(Object.keys(links(m.text)), ["Approve", "Delete"])

  DB.raw.prepare("UPDATE comments SET approved = 1").run()
  const served = await (await call("GET", "/api/comments?slug=musings/zen")).json()
  assert.equal(served.comments.length, 1)
  assert.ok(!("email" in served.comments[0]), "email must never reach the page")
})

test("a malformed email is rejected and nothing is stored or sent", async () => {
  const { DB, smtp, call } = setup()
  for (const email of ["nope", "a b@c.d", "a@b", "<a@b.c>", "x".repeat(250) + "@b.cd"]) {
    const r = await call("POST", "/api/comments", { slug: "s", author: "A", body: "B", email })
    assert.equal(r.status, 400, email)
  }
  assert.equal(DB.raw.prepare("SELECT COUNT(*) AS n FROM comments").get().n, 0)
  assert.equal(smtp.sent.length, 0)
})

test("GET on a moderation link only shows a button; POST does it; a second approve emails nobody", async () => {
  const { DB, smtp, call, links } = setup()
  await call("POST", "/api/comments", { slug: "s", author: "A", body: "first" })
  const { Approve } = links(smtp.sent[0].text)

  const g = await call("GET", Approve)
  assert.equal(g.status, 200)
  assert.match(await g.text(), /<form method="post">/)
  assert.equal(DB.raw.prepare("SELECT approved FROM comments").get().approved, 0, "GET must not approve")

  assert.equal((await call("POST", Approve)).status, 200)
  assert.equal(DB.raw.prepare("SELECT approved FROM comments").get().approved, 1)

  const before = smtp.sent.length
  await call("POST", Approve)
  assert.equal(smtp.sent.length, before)
})

test("tampered or cross-action signatures are refused", async () => {
  const { DB, smtp, call, links } = setup()
  await call("POST", "/api/comments", { slug: "s", author: "A", body: "x" })
  const { Approve, Delete } = links(smtp.sent[0].text)
  const sig = new URL(Approve).searchParams.get("s")
  for (const bad of [
    Approve.replace(/s=\w+/, "s=" + "0".repeat(64)),
    Approve.replace("id=1", "id=2"),
    Delete.replace(/s=\w+/, "s=" + sig), // approve's signature on a delete
    Approve.replace(/&s=\w+/, ""),
  ]) {
    assert.equal((await call("POST", bad)).status, 403, bad)
  }
  assert.equal(DB.raw.prepare("SELECT COUNT(*) AS n FROM comments WHERE approved = 0").get().n, 1)
})

test("approval emails each other approved commenter on the page once, with a working unsubscribe", async () => {
  const { DB, smtp, call, links } = setup()
  const seed = DB.raw.prepare(
    "INSERT INTO comments (slug, author, body, ip_hash, created_at, approved, email) VALUES (?, ?, ?, 'h', 0, ?, ?)",
  )
  seed.run("p", "B", "b1", 1, "b@x.io")
  seed.run("p", "B", "b2", 1, "b@x.io") // two comments, one email
  seed.run("p", "C", "c", 1, null) // no email
  seed.run("p", "D", "spam", 0, "d@x.io") // never approved
  seed.run("p", "E", "e", 1, "e@x.io") // same address as the new commenter
  seed.run("other", "F", "f", 1, "f@x.io") // different page

  await call("POST", "/api/comments", { slug: "p", author: "Eve", body: "new one", email: "e@x.io" })
  await call("POST", links(smtp.sent.at(-1).text).Approve)

  const thread = smtp.sent.filter((m) => m.rcpt !== "owner@x.io")
  assert.deepEqual(thread.map((m) => m.rcpt), ["b@x.io"])
  assert.match(thread[0].text, /Eve left a new comment/)
  assert.match(thread[0].headers["List-Unsubscribe"], /a=unsub/)

  const { Unsubscribe } = links(thread[0].text)
  assert.equal((await call("POST", Unsubscribe)).status, 200)
  assert.equal(DB.raw.prepare("SELECT COUNT(*) AS n FROM comments WHERE email = 'b@x.io'").get().n, 0)
  assert.equal(DB.raw.prepare("SELECT email FROM comments WHERE slug = 'other'").get().email, "f@x.io", "unsubscribe is per page")
})

test("delete removes the comment", async () => {
  const { DB, smtp, call, links } = setup()
  await call("POST", "/api/comments", { slug: "s", author: "A", body: "x" })
  await call("POST", links(smtp.sent[0].text).Delete)
  assert.equal(DB.raw.prepare("SELECT COUNT(*) AS n FROM comments").get().n, 0)
})

test("without SMTP_PASS comments still post and nothing is mailed", async () => {
  const { env, smtp, call } = setup()
  delete env.SMTP_PASS
  assert.equal((await call("POST", "/api/comments", { slug: "s", author: "A", body: "x" })).status, 201)
  assert.equal(smtp.sent.length, 0)
})

test("bad SMTP credentials reject instead of silently passing", async () => {
  const smtp = fakeSmtp("right")
  await assert.rejects(
    sendMail({ SMTP_USER: "me@x.io", SMTP_PASS: "wrong", SMTP_CONNECT: smtp.connect }, { to: "a@b.c", subject: "s", text: "t" }),
    /SMTP: 535/,
  )
})

test("header injection through the subject is flattened", () => {
  const raw = buildMessage({ from: "me@x.io", to: "a@b.c", subject: "hi\r\nBcc: victim@x.io", text: "t" })
  assert.ok(!/^Bcc:/m.test(raw))
})
