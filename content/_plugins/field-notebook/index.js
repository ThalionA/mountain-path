import { readFileSync } from "node:fs"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { createHash } from "node:crypto"
import { h } from "preact"

export const manifest = {
  name: "field-notebook",
  category: "emitter",
  version: "1.0.0",
  frames: { FieldNotebook: { displayName: "Field Notebook" } },
}

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8")
const styles = ["base.css", "reader.css", "home.css"].map(read).join("\n")
const css = "notebook-" + createHash("sha256").update(styles).digest("hex").slice(0, 10) + ".css"
const engraving = read("assets/engraving.svg")
function print(ink, paper, mark) {
  return engraving
    .replaceAll("var(--ink)", ink)
    .replaceAll("var(--paper)", paper)
    .replaceAll("var(--mark)", mark)
}

export default function Notebook() {
  return {
    name: "FieldNotebook",
    externalResources() {
      return {
        additionalHead: [h("link", { rel: "stylesheet", href: "/static/" + css })],
        js: ["reader.js", "home-client.js"].map((file) => ({
          contentType: "inline",
          script: read(file),
          loadTime: "afterDOMReady",
          spaPreserve: true,
        })),
      }
    },
    async emit(ctx) {
      const outputs = [
        ["static/" + css, styles],
        ["attachments/engraving.svg", print("#162d2b", "#f8f4e8", "#ab3e20")],
        ["attachments/engraving-dark.svg", print("#ebe5cf", "#1d2926", "#ff956e")],
      ]
      for (const file of [
        "text.woff2",
        "italic.woff2",
        "sans.woff2",
        "newsreader.txt",
        "inter-tight.txt",
      ]) {
        outputs.push([
          "static/field/" + file,
          readFileSync(new URL("assets/" + file, import.meta.url)),
        ])
      }
      const files = []
      for (const [path, contents] of outputs) {
        const target = join(ctx.argv.output, path)
        await mkdir(join(target, ".."), { recursive: true })
        await writeFile(target, contents)
        files.push(target)
      }
      return files
    },
  }
}
