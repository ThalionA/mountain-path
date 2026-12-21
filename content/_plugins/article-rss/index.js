import { execFileSync } from "node:child_process"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { h } from "preact"

export const manifest = { name: "article-rss", category: "emitter", version: "1.0.0" }

const siteUrl = (cfg) => `https://${cfg.baseUrl.replace(/\/$/, "")}`
const xml = (text) =>
  String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")

// The reader, cover and feed share one publication date per file per build.
const publicationDates = new WeakMap()
export function articleDate(data) {
  if (!publicationDates.has(data)) publicationDates.set(data, resolveArticleDate(data))
  return publicationDates.get(data)
}

function resolveArticleDate({ frontmatter, dates, fallbackDates, filePath }) {
  // Quartz normalises "date" to both fields and reads date-only values at local midnight.
  for (const key of ["published", "created"]) {
    const raw = frontmatter?.[key]
    const date = dates?.[key]
    if (!raw || !(date instanceof Date) || fallbackDates?.includes(key)) continue
    const explicit = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00` : raw
    if (new Date(explicit).getTime() === date.getTime()) return date
  }

  // On Pages the filesystem creation time is the checkout time. Follow renames back to
  // the original addition and omit untracked articles until they have a reliable date.
  if (!filePath) return
  try {
    const args = ["--literal-pathspecs", "log", "-1", "--follow", "--diff-filter=A", "--format=%aI"]
    const stamp = execFileSync("git", [...args, "--", filePath], {
      encoding: "utf8",
      stdio: "pipe",
    })
    const date = new Date(stamp.trim())
    if (Number.isFinite(date.getTime())) return date
  } catch {
    // The site may also be built without Git history.
  }
}

async function emit(ctx, content) {
  const cfg = ctx.cfg.configuration
  const base = siteUrl(cfg)
  const articles = []
  for (const [, { data }] of content) {
    const { slug } = data
    const entry = ctx.contentIndex.get(slug)
    if (!entry?.content.trim() || data.encrypted) continue
    if (slug === "index" || slug.endsWith("/index") || slug.startsWith("tags/")) continue
    if (entry.tags.includes("section-index")) continue
    const date = articleDate(data)
    if (!date) continue
    const summary =
      data.frontmatter?.description || entry.description || entry.content.slice(0, 240)
    articles.push({ slug, date, title: entry.title, summary })
  }

  const items = articles
    .sort((a, b) => b.date - a.date || a.slug.localeCompare(b.slug, "en"))
    .slice(0, cfg.contentIndex.rssLimit)
    .map(({ slug, date, title, summary }) => {
      const url = xml(`${base}/${encodeURI(slug)}`)
      return `    <item>
      <title>${xml(title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${xml(summary)}</description>
      <pubDate>${date.toUTCString()}</pubDate>
    </item>`
    })
    .join("\n")
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xml(cfg.pageTitle)}</title>
    <link>${xml(base)}</link>
    <atom:link href="${xml(base)}/index.xml" rel="self" type="application/rss+xml"/>
    <description>Latest articles from ${xml(cfg.pageTitle)}</description>
${items}
  </channel>
</rss>
`
  const output = join(ctx.argv.output, "index.xml")
  await writeFile(output, feed)
  return [output]
}

export default function ArticleRSS() {
  return {
    name: "ArticleRSS",
    emit,
    partialEmit: emit,
    externalResources({ cfg: { configuration } }) {
      const href = `${siteUrl(configuration)}/index.xml`
      const link = { rel: "alternate", type: "application/rss+xml", title: configuration.pageTitle }
      return { additionalHead: [h("link", { ...link, href })] }
    },
  }
}
