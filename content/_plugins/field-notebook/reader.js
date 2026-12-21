// The native Quartz router owns history and section jumps. Only intercept ordinary clicks
// on links to notes with a matching, published entry in this page's margin.
;(() => {
  const entryPath = location.pathname
  const narrow = matchMedia("(max-width: 895px)")
  const navigate = (url) => (window.spaNavigate ? window.spaNavigate(url) : location.assign(url))
  const focus = (node) => node?.focus({ preventScroll: true })

  async function randomNote() {
    const notes = Object.values(await fetchData).filter(
      ({ slug, content }) =>
        content?.trim() &&
        slug !== document.body.dataset.slug &&
        slug !== "index" &&
        !slug.startsWith("tags/") &&
        !slug.endsWith("/index"),
    )
    const selected = notes[Math.floor(Math.random() * notes.length)]
    if (selected)
      navigate(new URL(document.body.dataset.basepath + "/" + selected.slug, location.origin))
  }

  // On a cold visit Quartz attaches its listener after loading the index.
  // Keep the first click while the index is in flight, only on this page.
  let pendingSearch
  function openSearch() {
    const search = document.querySelector(".notebookTools .search")
    if (!search || pendingSearch) return
    if (search.querySelector(".ghost-text")) {
      search.querySelector(".search-button")?.click()
      return
    }
    pendingSearch = new MutationObserver(() => {
      if (!search.querySelector(".ghost-text")) return
      cancelSearch()
      search.querySelector(".search-button")?.click()
    })
    pendingSearch.observe(search, { childList: true, subtree: true })
  }
  function cancelSearch() {
    pendingSearch?.disconnect()
    pendingSearch = undefined
  }
  document.addEventListener("prenav", cancelSearch)

  // Use the same search index, shortcuts and colour preference as Quartz, on the cover too.
  document.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-act]")
    if (!button) return
    switch (button.dataset.act) {
      case "random":
        randomNote()
        break
      case "search":
        openSearch()
        break
      case "theme":
        document.querySelector(".notebookTools .darkmode")?.click()
        break
    }
  })

  // The ink circle in the Field Notebook drawing. Generate it only for the Zen margin.
  function inkCircle() {
    const ns = "http://www.w3.org/2000/svg"
    const svg = document.createElementNS(ns, "svg")
    svg.setAttribute("viewBox", "0 0 100 100")
    svg.setAttribute("class", "enso")
    svg.setAttribute("aria-hidden", "true")
    svg.setAttribute("fill", "none")
    svg.setAttribute("stroke", "currentColor")
    for (let j = 0; j < 45; j++) {
      const line = document.createElementNS(ns, "path")
      const start = 0.58 + 0.36 * Math.sin(j)
      const spread = 3.2 + 1.5 * Math.cos(j * 1.782)
      const radius = 37 + 6 * Math.cos(j * 1.971)
      const segments = []
      for (let k = 0; k <= 122; k++) {
        const angle = start + (k / 122) * (5.95 + 0.2 * Math.sin(j * 0.357))
        const r = radius + Math.cos(angle * 3) + Math.sin(angle * 2) + 0.14 * Math.cos(k * 10 + j)
        segments.push([50 + Math.sin(angle) * r, 51 - Math.cos(angle) * (r + (k / 122) * spread)])
      }
      line.setAttribute("d", "M" + segments.join("L"))
      line.setAttribute("stroke-width", j % 3 ? 0.48 : 1.3)
      line.setAttribute("opacity", 0.4 + (j % 6) / 10)
      svg.append(line)
    }
    return svg
  }

  function bindReader() {
    const label = document.querySelector(".oc-sub-label")
    if (label) label.textContent = "Subscribe to The Mountain Path by email"
    const desk = document.querySelector(".fullDesk")
    if (!desk) return
    const sheet = desk.querySelector(".sheet")
    const leaf = desk.querySelector(".leaf")
    const nav = desk.querySelector(".deskSide")
    const marginButton = sheet.querySelector('[data-act="margin"]')
    const menuButton = sheet.querySelector('[data-act="menu"]')
    const jumps = [...leaf.querySelectorAll("[data-jump]")]
    const headings = jumps.map((a) => document.getElementById(a.dataset.jump))
    const links = [...leaf.querySelectorAll("a[data-peek]")]
    const article = sheet.querySelector(".textBody > article")
    const previews = new Map(links.map((a) => [a.dataset.peek, a]))
    let fetching
    let opener

    // Folder indexes and the trek's day-by-day itinerary remain direct links.
    for (const a of article?.querySelectorAll("a.internal[data-slug]") ?? []) {
      const link = previews.get(a.dataset.slug)
      if (
        !link ||
        a.href !== link.href ||
        a.target ||
        a.hasAttribute("download") ||
        a.querySelector("img,.ico")
      )
        continue
      a.dataset.peek = a.dataset.slug
      a.classList.add("marginLink")
      a.append(link.querySelector(".ico").cloneNode(true))
    }

    function update() {
      const drawer = narrow.matches && desk.classList.contains("menuOpen")
      const overlay = narrow.matches && desk.classList.contains("phoneLeaf")
      sheet.inert = drawer || overlay
      nav.inert = overlay
      leaf.inert = drawer
      menuButton.setAttribute("aria-expanded", drawer)
      marginButton.setAttribute(
        "aria-expanded",
        narrow.matches
          ? overlay
          : desk.classList.contains("opened") && !desk.classList.contains("focusOn"),
      )
    }

    // Hold the paragraph at the top of the screen in place while the columns reflow.
    function resize(change) {
      const edge = sheet.querySelector(".readingTop").getBoundingClientRect().bottom + 15
      const marker =
        !narrow.matches &&
        scrollY > 100 &&
        [...sheet.querySelectorAll("article p, article h2, article li")].find(
          (node) => node.getBoundingClientRect().bottom > edge,
        )
      const top = marker && marker.getBoundingClientRect().top
      change()
      update()
      if (marker) window.scrollBy(0, marker.getBoundingClientRect().top - top)
    }

    function selectPeer(slug) {
      leaf.classList.toggle("asideNote", !!slug)
      leaf.classList.toggle("marginList", !slug)
      for (const el of leaf.querySelectorAll(":scope > [data-peer]")) el.hidden = !slug
      for (const el of leaf.querySelectorAll(":scope > [data-index]")) el.hidden = !!slug
      for (const a of desk.querySelectorAll(".marginLink"))
        a.classList.toggle("selectedLink", a.dataset.peek === slug)
      leaf.scrollTop = 0
    }

    function show() {
      resize(() => {
        desk.classList.add("opened")
        desk.classList.remove("focusOn")
        desk.classList.toggle("phoneLeaf", narrow.matches)
      })
    }

    function close() {
      fetching?.abort()
      resize(() => desk.classList.remove("phoneLeaf", "opened"))
      selectPeer()
      focus(opener?.closest(".sheet") ? opener : marginButton)
    }

    async function peek(link, automatic = false) {
      const url = new URL(link.href)
      if (url.origin !== location.origin || url.hash || url.search) return
      fetching?.abort()
      const request = new AbortController()
      fetching = request
      try {
        const response = await fetch(url, { signal: request.signal, mode: "same-origin" })
        if (!response.ok) throw new Error("Missing note")
        // Keep the fetched document inert. Import only the note and resolve its paths
        // against its own URL, so images and cross-links still work in another section.
        const template = document.createElement("template")
        template.innerHTML = await response.text()
        if (request.signal.aborted) return
        const page = template.content.querySelector(".sheet .textBody")
        const body = page?.querySelector("article")
        if (!body || body.querySelector("iframe, form, object, embed, script"))
          throw new Error("Open directly")
        body.querySelectorAll("style, link").forEach((el) => el.remove())
        body.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"))
        for (const attr of ["src", "href", "poster"]) {
          for (const el of body.querySelectorAll("[" + attr + "]")) {
            el.setAttribute(attr, new URL(el.getAttribute(attr), response.url).href)
          }
        }
        const heading = document.createElement("h2")
        heading.className = "parallelTitle"
        heading.textContent = page.querySelector("h1").textContent
        const stamp = page.querySelector(".stamp")
        const target = leaf.querySelector("[data-preview-body]")
        target.replaceChildren(heading, ...(stamp ? [stamp] : []), body)
        if (link.dataset.peek === "musings/zen") target.prepend(inkCircle())
        for (const a of leaf.querySelectorAll(".openFull")) a.href = url.href
        selectPeer(link.dataset.peek)
        if (!automatic) {
          opener = link
          show()
          focus(leaf.querySelector(narrow.matches ? "[data-peer] .mobileOnly" : ".openFull"))
        }
      } catch {
        if (!request.signal.aborted && !automatic) navigate(url)
      }
    }

    function menu(show) {
      desk.classList.toggle("menuOpen", show)
      update()
      focus(show ? nav.querySelector("[data-act=closeMenu]") : menuButton)
    }

    function click(event) {
      const el = event.target.closest("button,a")
      if (
        !el ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return
      if (el.dataset.peek && !el.classList.contains("selectedLink")) {
        event.preventDefault()
        event.stopPropagation()
        peek(el)
        return
      }
      if (el.dataset.jump && narrow.matches) close()
      switch (el.dataset.act) {
        case "back":
          if (
            location.pathname !== entryPath ||
            document.referrer.startsWith(location.origin + "/")
          ) {
            event.preventDefault()
            event.stopPropagation()
            history.back()
          }
          break
        case "menu":
          menu(true)
          break
        case "closeMenu":
          menu(false)
          break
        case "search":
          if (narrow.matches) menu(false)
          break
        case "closeSide":
          close()
          break
        case "contents":
          selectPeer()
          focus(leaf.querySelector("[data-index] a"))
          break
        case "margin":
          if (
            !narrow.matches &&
            desk.classList.contains("opened") &&
            !desk.classList.contains("focusOn")
          )
            close()
          else {
            opener = el
            selectPeer()
            show()
            if (narrow.matches) focus(leaf.querySelector("[data-index] .mobileOnly"))
          }
          break
        case "focus":
          resize(() => desk.classList.toggle("focusOn"))
          el.setAttribute("aria-pressed", desk.classList.contains("focusOn"))
          break
      }
    }

    function escape(event) {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        document.querySelector(".search-container.active")
      )
        return
      if (desk.classList.contains("menuOpen")) menu(false)
      else if (desk.classList.contains("phoneLeaf") || leaf.classList.contains("asideNote")) close()
    }

    function highlight() {
      const current = headings.findLastIndex((el) => el && el.getBoundingClientRect().top <= 110)
      const previous = leaf.querySelector("[aria-current]")
      if (previous !== jumps[current]) {
        previous?.removeAttribute("aria-current")
        jumps[current]?.setAttribute("aria-current", "location")
      }
    }

    function breakpoint() {
      desk.classList.remove("menuOpen", "phoneLeaf")
      if (narrow.matches) {
        fetching?.abort()
        desk.classList.remove("focusOn")
        selectPeer()
      }
      update()
    }

    update()
    highlight()
    desk.addEventListener("click", click)
    document.addEventListener("keydown", escape)
    narrow.addEventListener("change", breakpoint)
    window.addEventListener("scroll", highlight, { passive: true })
    window.addCleanup(() => {
      fetching?.abort()
      desk.removeEventListener("click", click)
      document.removeEventListener("keydown", escape)
      narrow.removeEventListener("change", breakpoint)
      window.removeEventListener("scroll", highlight)
    })
    if (!narrow.matches && !jumps.length && article?.querySelectorAll(".marginLink").length === 1)
      peek(article.querySelector(".marginLink"), true)
  }

  document.addEventListener("nav", bindReader)
  if (window.addCleanup) bindReader()
})()
