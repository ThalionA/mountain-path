import assert from "node:assert/strict"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"
import ArticleRSS from "./index.js"

test("only dated articles fill the feed, including after an incremental build", async (t) => {
  const output = await mkdtemp(join(tmpdir(), "article-rss-"))
  t.after(() => rm(output, { recursive: true }))
  const baseUrl = "example.org/notes/"
  const configuration = { pageTitle: "A & B", baseUrl, contentIndex: { rssLimit: 2 } }
  const contentIndex = new Map()
  const ctx = { argv: { output }, cfg: { configuration }, contentIndex }
  const content = []
  function add(slug, entry = {}, metadata = {}) {
    const date = new Date("2026-12-01")
    const data = { slug, dates: { created: date }, frontmatter: { created: date }, ...metadata }
    content.push([{}, { data }])
    contentIndex.set(slug, { title: slug, content: "A & <B>", tags: [], date, ...entry })
  }
  add("index")
  add("a/index")
  add("tags/ice")
  add("a-section", { tags: ["section-index"] })
  add("a-stub", { content: "  " })
  add("a-fallback", {}, { fallbackDates: ["created"] })
  add("a-undated", {}, { dates: {} })
  const old = new Date("2023-11-13")
  add("a-older", {}, { dates: { created: old }, frontmatter: { created: old } })
  const checkout = { dates: { created: new Date("2030-01-01") }, frontmatter: {} }
  add("a-checkout", {}, checkout)
  add("a-untracked", {}, { ...checkout, filePath: "content/untracked-rss-fixture.md" })
  add("a-private", {}, { encrypted: true })
  add("a-unlisted")
  contentIndex.delete("a-unlisted")
  add("z")
  add("c")
  const published = new Date("2026-12-01")
  const dates = { created: old, published }
  add("b/été", { title: "Ice & <rock>" }, { dates, frontmatter: dates })

  const plugin = ArticleRSS()
  const [path] = await plugin.emit(ctx, content)
  const feed = await readFile(path, "utf8")
  assert.equal(
    plugin.externalResources(ctx).additionalHead[0].props.href,
    "https://example.org/notes/index.xml",
  )
  assert.equal(feed.match(/<item>/g).length, 2)
  assert.ok(feed.includes("<title>Ice &amp; &lt;rock&gt;</title>"))
  assert.ok(feed.includes("<description>A &amp; &lt;B&gt;</description>"))
  assert.ok(feed.includes('isPermaLink="true">https://example.org/notes/b/%C3%A9t%C3%A9</guid>'))
  assert.ok(feed.includes("<pubDate>Tue, 01 Dec 2026 00:00:00 GMT</pubDate>"))
  assert.ok(feed.indexOf("Ice &amp;") < feed.indexOf("<title>c</title>"))
  assert.ok(contentIndex.has("tags/ice"))
  contentIndex.delete("b/été")
  await plugin.partialEmit(ctx, content)
  const updated = await readFile(path, "utf8")
  assert.ok(updated.includes("<title>z</title>"))
  assert.ok(!updated.includes("Ice &amp;"))
})
