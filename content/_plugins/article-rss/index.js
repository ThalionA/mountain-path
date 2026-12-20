import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { h } from "preact"

export const manifest = { name: "article-rss", category: "emitter", version: "1.0.0" }

const siteUrl = (cfg) => `https://${cfg.baseUrl.replace(/\/$/, "")}`
const xml = (text) =>
  String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")

async function emit(ctx, content) {
  const cfg = ctx.cfg.configuration
  const base = siteUrl(cfg)
  const articles = []
  // Quartz assigns the build time to undated pages in its shared search and sitemap index.
  for (const [, { data }] of content) {
    const { slug, defaultDateType, dates, fallbackDates } = data
    const entry = ctx.contentIndex.get(slug)
    if (!entry?.content.trim() || data.encrypted) continue
    const date = dates?.[defaultDateType]
    if (fallbackDates?.includes(defaultDateType) || !Number.isFinite(date?.getTime())) continue
    if (slug === "index" || slug.endsWith("/index") || slug.startsWith("tags/")) continue
    if (entry.tags.includes("section-index")) continue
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
