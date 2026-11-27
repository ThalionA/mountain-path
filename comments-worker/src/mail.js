// Minimal SMTP submission over implicit TLS (Gmail, port 465). One message per connection.
// ponytail: one connection per email, sequential — fine for a handful of commenters per page;
// batch over one connection if a thread ever has dozens of subscribers.

const enc = new TextEncoder()

function b64(str) {
  let bin = ""
  for (const byte of enc.encode(str)) bin += String.fromCharCode(byte)
  return btoa(bin)
}

export function buildMessage({ from, to, subject, text, headers = {} }) {
  const lines = [
    `From: The Mountain Path <${from}>`,
    `To: <${to}>`,
    `Subject: =?UTF-8?B?${b64(subject.replace(/[\r\n]+/g, " ").slice(0, 120))}?=`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`),
    "",
    // base64 has no "." and no bare newlines, so the body needs no dot-stuffing.
    ...(b64(text.replace(/\r?\n/g, "\r\n")).match(/.{1,76}/g) || []),
  ]
  return lines.join("\r\n")
}

export async function sendMail(env, msg) {
  // SMTP_CONNECT is a test hook; in the Worker it is cloudflare:sockets.
  const connect = env.SMTP_CONNECT || (await import("cloudflare:sockets")).connect
  const socket = connect({ hostname: "smtp.gmail.com", port: 465 }, { secureTransport: "on" })
  const reader = socket.readable.getReader()
  const writer = socket.writable.getWriter()
  const dec = new TextDecoder()
  let buf = ""

  // Read until a final reply line ("250 ok"; continuation lines are "250-...").
  async function reply(code) {
    for (;;) {
      const lines = buf.split("\r\n")
      const i = lines.slice(0, -1).findIndex((l) => /^\d{3} /.test(l))
      if (i >= 0) {
        buf = lines.slice(i + 1).join("\r\n")
        if (!lines[i].startsWith(code)) throw new Error("SMTP: " + lines[i])
        return
      }
      const { value, done } = await reader.read()
      if (done) throw new Error("SMTP: connection closed")
      buf += dec.decode(value, { stream: true })
    }
  }
  async function cmd(line, code) {
    await writer.write(enc.encode(line + "\r\n"))
    await reply(code)
  }

  try {
    await reply("220")
    await cmd("EHLO mountainpath", "250")
    await cmd("AUTH PLAIN " + b64(`\0${env.SMTP_USER}\0${env.SMTP_PASS}`), "235")
    await cmd(`MAIL FROM:<${env.SMTP_USER}>`, "250")
    await cmd(`RCPT TO:<${msg.to}>`, "250")
    await cmd("DATA", "354")
    await cmd(buildMessage({ from: env.SMTP_USER, ...msg }) + "\r\n.", "250")
    await writer.write(enc.encode("QUIT\r\n")) // mail is accepted at 250; QUIT's reply doesn't matter
  } finally {
    socket.close()
  }
}
