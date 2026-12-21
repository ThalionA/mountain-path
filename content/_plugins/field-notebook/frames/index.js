import { Fragment, h } from "preact"
import { visit } from "unist-util-visit"
import { articleDate } from "../../article-rss/index.js"
import { Home, icon, sectionNames } from "../home.js"

const control = (action, label, image, classes = "", text = "") =>
  h(
    "button",
    {
      type: "button",
      "data-act": action,
      "aria-label": label,
      title: label,
      class: "bare " + classes,
    },
    image && icon(image),
    text,
  )

const back = (base, classes) =>
  h("a", { href: base, "data-act": "back", class: "bare " + classes }, icon("prev"), "Back")

function notebook(base, section) {
  return h(
    "aside",
    { class: "deskSide", "aria-label": "Notebook" },
    control("closeMenu", "Close notebook", "close", "mobileOnly"),
    h(
      "a",
      { class: "brand", href: base },
      h("img", { class: "smallPrint", src: base + "attachments/engraving.svg", alt: "" }),
      h("span", null, "The Mountain Path"),
    ),
    control("search", "Search notes", "search", "deskFind", "Search notes"),
    h("div", { class: "dlabel" }, "Notebook"),
    h(
      "nav",
      { "aria-label": "Sections" },
      Object.entries(sectionNames).map(([slug, label]) =>
        h("a", { href: base + slug + "/", class: slug === section ? "current" : "" }, label),
      ),
    ),
    h(
      "div",
      { class: "sidenote" },
      control("random", "Random note", "shuffle", "", "Random note"),
      control("theme", "Switch colour theme", null, "", [
        h("span", { class: "atLight" }, icon("moon")),
        h("span", { class: "atDark" }, icon("sun")),
      ]),
    ),
  )
}

function toolbar(base, section) {
  const sectionLabel = sectionNames[section]
  return h(
    "header",
    { class: "readingTop" },
    back(base, "topBack"),
    icon("right"),
    h(
      "a",
      { class: "sectionJump", href: sectionLabel ? base + section + "/" : base },
      sectionLabel || "Notebook",
    ),
    h(
      "div",
      null,
      control("menu", "Open notebook", "menu", "collapsedMenu"),
      control("search", "Search notes", "search", "collapsedMenu"),
      control("focus", "Focus on note", "book", "pcOnly"),
      control("margin", "Contents and links", "columns"),
    ),
  )
}

// Use the final heading IDs from Quartz, including its suffixes for repeated headings.
function outline(tree) {
  const headings = []
  visit(tree, "element", (node) => {
    if (!/^h[1-4]$/.test(node.tagName) || !node.properties.id) return
    let label = ""
    visit(node, "text", (text) => {
      label += text.value
    })
    if (label.trim()) headings.push({ id: node.properties.id, level: node.tagName, label })
  })
  const top = headings.map((heading) => heading.level).sort()[0]
  const primary = headings.filter((heading) => heading.level === top)
  return primary.length >= 3 || headings.length > 15 ? primary : headings
}

function stamp(data, section, base) {
  const date = articleDate(data)
  const tags = (data.frontmatter?.tags ?? []).filter((t) => t !== section && t !== "section-index")
  const published =
    date &&
    h(
      "time",
      { dateTime: date.toISOString() },
      date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
    )
  return h(
    "div",
    { class: "stamp" },
    published,
    published && tags.length > 0 && h("span"),
    tags.length > 0 &&
      h(
        "div",
        null,
        tags
          .slice(0, 2)
          .map((tag, i) => [
            i > 0 && ", ",
            h(
              "a",
              { href: base + "tags/" + encodeURI(tag) },
              (i ? tag : tag[0].toUpperCase() + tag.slice(1)).replaceAll("-", " "),
            ),
          ]),
      ),
  )
}

function connections({ fileData, allFiles }, base, section) {
  const slug = fileData.slug
  const isNote = (file) =>
    file.slug !== "index" &&
    file.slug !== "404" &&
    !file.slug.endsWith("/index") &&
    !file.slug.startsWith("tags/") &&
    !file.unlisted &&
    !file.encrypted &&
    file.frontmatter?.title
  const notes = allFiles.filter((file) => file.slug !== slug && isNote(file))
  const bySlug = new Map(notes.map((file) => [file.slug, file]))
  const linked = [...new Set(fileData.links)].map((s) => bySlug.get(s)).filter(Boolean)
  const backlinks = notes.filter(
    (file) => !linked.includes(file) && file.links?.includes(slug.replace(/\/index$/, "/")),
  )
  const neighbours =
    !linked.length && !backlinks.length && sectionNames[section]
      ? notes.filter((file) => file.slug.startsWith(section + "/")).slice(0, 5)
      : []

  function group(title, links, side) {
    if (!links.length) return
    return h(
      "div",
      { class: "deskLinks" },
      h("h3", { class: "dlabel" }, title),
      links.map((file) => {
        const preview = side && !file.slug.startsWith("expeditions/everest-base-camp/")
        return h(
          "a",
          { href: base + encodeURI(file.slug), "data-peek": preview ? file.slug : undefined },
          h("span", null, file.frontmatter.title),
          icon(preview ? "columns" : "next"),
        )
      }),
    )
  }

  return (side) => [
    group("Linked notes", linked, side),
    group("Backlinks", backlinks, side),
    group("More in " + sectionNames[section], neighbours, side),
  ]
}

function margin(headings, links) {
  const jump = headings.length >= 2
  const full = () => h("a", { class: "openFull" }, "Full note", icon("next"))
  const close = () => control("closeSide", "Close margin", "close", "pcOnly")
  const goBack = () => control("closeSide", "Back to note", "prev", "mobileOnly", "Back")
  return h(
    "aside",
    { class: "leaf marginList", "aria-label": "Contents and linked notes" },
    h(
      "header",
      { "data-index": true },
      goBack(),
      h("span", { class: "dlabel" }, jump ? "In this note" : "Notebook"),
      close(),
    ),
    h(
      "div",
      { class: "leafText", "data-index": true },
      jump &&
        h(
          "nav",
          { class: "outline", "aria-label": "In this note" },
          headings.map(({ id, label }, i) =>
            h(
              "a",
              { href: "#" + encodeURIComponent(id), "data-jump": id },
              h("small", null, String(i + 1).padStart(2, "0")),
              h("span", null, label),
            ),
          ),
        ),
      links(true),
    ),
    h(
      "header",
      { "data-peer": true, hidden: true },
      goBack(),
      control("contents", "Show contents and links", "menu", "pcOnly"),
      h("span", { class: "dlabel" }, "Linked note"),
      full(),
      close(),
    ),
    h(
      "div",
      { class: "leafText", "data-peer": true, hidden: true },
      h("div", { "data-preview-body": true }),
      full(),
    ),
  )
}

function reader({ componentData, pageBody, afterBody, right, footer }, base) {
  const { fileData, tree } = componentData
  const { slug, frontmatter } = fileData
  const section = slug.split("/")[0]
  const links = connections(componentData, base, section)
  const title = frontmatter?.title || slug
  const slot = (components) => components.map((Component) => h(Component, componentData))
  const folder = slug.endsWith("/index") || slug.startsWith("tags/")
  const tags = (frontmatter?.tags ?? []).filter((t) => t !== "section-index")
  return h(
    "div",
    { class: "desk fullDesk opened" },
    notebook(base, section),
    h(
      "main",
      { class: "sheet" },
      toolbar(base, section),
      h(
        "div",
        { class: "textBody" },
        h(
          "a",
          { class: "smallPrint", href: base },
          h("img", { src: base + "attachments/engraving.svg", alt: "The Mountain Path" }),
        ),
        slug !== "404" &&
          h(
            "h1",
            { class: title.length > 32 ? "longTitle" : "" },
            title === "Zen in the art of climbing"
              ? ["Zen in the art ", h("br"), "of ", h("em", null, "climbing")]
              : title,
          ),
        (!folder || frontmatter?.date) && stamp(fileData, section, base),
        h(pageBody, componentData),
        h(
          "nav",
          { class: "noteEnd" },
          back(base, ""),
          h("a", { class: "bare", href: "#quartz-root" }, "Back to top ↑"),
        ),
        !folder && links(false),
        (right.length > 0 || tags.length > 0) &&
          h(
            "details",
            { class: "explore" },
            h("summary", null, "Explore"),
            tags.length > 0 &&
              h(
                "ul",
                { class: "tags" },
                tags.map((tag) =>
                  h("li", null, h("a", { href: base + "tags/" + encodeURI(tag) }, "#" + tag)),
                ),
              ),
            slot(right),
          ),
        h("div", { class: "page-footer" }, slot(afterBody)),
        slot(footer),
      ),
    ),
    margin(outline(tree), links),
  )
}

export const FieldNotebook = {
  name: "field-notebook",
  render(props) {
    const { componentData, left } = props
    const { cfg, ctx, fileData } = componentData
    const base = ctx.argv.serve
      ? "/"
      : new URL("https://" + cfg.baseUrl).pathname.replace(/\/?$/, "/")
    return h(
      Fragment,
      null,
      fileData.slug === "index" ? h(Home, props) : reader(props, base),
      h(
        "div",
        { class: "notebookTools" },
        left.map((Component) => h(Component, componentData)),
      ),
    )
  },
}
