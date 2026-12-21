import { h } from "preact"
import { visit } from "unist-util-visit"
import { articleDate } from "../article-rss/index.js"

export const sectionNames = {
  expeditions: "Expeditions",
  training: "Training & Nutrition",
  musings: "Musings",
  neuroscience: "Neuroscience",
  "book-club": "Book Club",
  "side-projects": "Side Projects",
  gear: "Gear",
  youtube: "YouTube",
}

const paths = {
  menu: "M2 6.5h20M2 12h20M2 17.5h20",
  shuffle: "M2 6h4c4 0 8 12 12 12h4m-3-3 3 3-3 3M2 18h4c2 0 3-1 4-3m4-6c1-2 2-3 4-3h4m-3-3 3 3-3 3",
  search: "m15.7 15.7 5.5 5.5",
  moon: "M20.6 14.8A9 9 0 0 1 9.2 3.4 9 9 0 1 0 20.6 14.8Z",
  sun: "M12 1v2.6M12 20.4V23M1 12h2.6M20.4 12H23M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
  next: "M2.5 12h18m-7-7 7 7-7 7",
  prev: "M21 12H3m7-7-7 7 7 7",
  right: "m9 5 7 7-7 7",
  close: "M5 5l14 14M5 19 19 5",
  book: "M12 6c-2-2-6-2.7-10-2v15c4-.7 8 0 10 2 2-2 6-2.7 10-2V4c-4-.7-8 0-10 2zm0 0v15",
  columns: "M2 4h20v16H2zM13 4v16",
}

export function icon(name) {
  return h(
    "svg",
    {
      class: "ico",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": 1.65,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    },
    name === "sun" && h("circle", { cx: 12, cy: 12, r: 4.4 }),
    name === "search" && h("circle", { cx: 10.25, cy: 10.25, r: 6.95 }),
    h("path", { d: paths[name] }),
  )
}

function tool(action, label, ...children) {
  return h(
    "button",
    { type: "button", class: "bare", "data-act": action, "aria-label": label, title: label },
    ...children,
  )
}

// Use the first note in each bullet under “Start here” in content/index.md.
// Secondary links, annotations and the original photograph stay in the disclosure.
function selections(tree) {
  const rows = []
  let selected = false
  visit(tree, "element", (node) => {
    if (node.tagName === "h2") selected = node.properties.id === "start-here"
    if (!selected || node.tagName !== "li") return
    const link = node.children.find((child) => child.tagName === "a")
    const slug = link?.properties["data-slug"] ?? link?.properties.dataSlug
    if (slug)
      rows.push(row(link.properties.href, link.children[0].value, sectionNames[slug.split("/")[0]]))
  })
  return rows
}

function row(href, title, detail) {
  return h(
    "a",
    { href, class: "fn-entry" },
    h("span", null, title),
    h("small", null, detail),
    icon("next"),
  )
}

const lists = ["Start here", "By date", "Sections"]
const dateLabel = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
})

export function Home({ componentData, pageBody, afterBody, footer }) {
  const { allFiles, tree, cfg } = componentData
  const notes = allFiles.filter(
    ({ text, slug, unlisted, encrypted }) =>
      slug &&
      text?.trim() &&
      !unlisted &&
      !encrypted &&
      slug !== "index" &&
      !slug.endsWith("/index") &&
      !slug.startsWith("tags/"),
  )
  const recent = notes
    .map((file) => ({ file, date: articleDate(file) }))
    .sort((a, b) => (b.date ?? 0) - (a.date ?? 0) || a.file.slug.localeCompare(b.file.slug, "en"))
    .map(({ file, date }) =>
      row("./" + file.slug, file.frontmatter.title, date ? dateLabel.format(date) : "Undated"),
    )
  const sections = Object.entries(sectionNames).filter(([key]) =>
    allFiles.some((file) => file.slug === key + "/index" && !file.unlisted && !file.encrypted),
  )

  return h(
    "main",
    { class: "fn-home" },
    h(
      "header",
      { class: "fn-tools" },
      h(
        "details",
        { class: "fn-menu" },
        h("summary", { class: "bare" }, icon("menu"), "Notebook"),
        h(
          "nav",
          { "aria-label": "Notebook sections" },
          sections.map(([key, title]) => h("a", { href: "./" + key + "/" }, title)),
        ),
      ),
      h(
        "div",
        null,
        tool("random", "Random note", icon("shuffle")),
        tool("search", "Search notes", icon("search")),
        tool("theme", "Switch appearance", icon("moon"), icon("sun")),
      ),
    ),
    h(
      "div",
      { class: "fn-print" },
      h("img", {
        src: "./attachments/engraving.svg",
        alt: "",
        width: 1120,
        height: 304,
        fetchpriority: "high",
      }),
    ),
    h("h1", null, cfg.pageTitle),
    h(
      "p",
      { class: "fn-intro" },
      "A working notebook on climbing, training, neuroscience and the books I’m reading.",
    ),
    h(
      "fieldset",
      { class: "fn-lists", "aria-label": "Reading lists" },
      h(
        "div",
        { class: "fn-switch" },
        lists.map((label, index) =>
          h(
            "label",
            null,
            h("input", { type: "radio", name: "fn-list", value: index, checked: index === 0 }),
            label,
          ),
        ),
      ),
      h("div", { class: "fn-picks" }, selections(tree)),
      h("div", { class: "fn-recent" }, recent),
      h(
        "div",
        { class: "fn-sections" },
        sections.map(([key, title]) => {
          const n = notes.filter(({ slug }) => slug.startsWith(key + "/")).length
          return row("./" + key + "/", title, n + (n === 1 ? " note" : " notes"))
        }),
      ),
      h(
        "button",
        { class: "bare fn-browse", type: "button" },
        "Browse all " + notes.length + " notes",
        icon("next"),
      ),
    ),
    h(
      "details",
      { class: "fn-about" },
      h("summary", null, "About this notebook"),
      h(pageBody, componentData),
    ),
    h(
      "div",
      { class: "page-footer" },
      afterBody.map((component) => h(component, componentData)),
    ),
    footer.map((component) => h(component, componentData)),
  )
}
