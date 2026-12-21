;(() => {
  // Restore the chosen list before Quartz restores the scroll position on Back.
  function restore() {
    const home = document.querySelector(".fn-home")
    if (!home) return
    const radios = home.querySelectorAll(".fn-switch input")
    const selected = radios[history.state?.fnList ?? 0]
    if (selected) selected.checked = true
    if (home.querySelector(".fn-about :target")) home.querySelector(".fn-about").open = true
  }

  document.addEventListener("nav", restore)
  document.addEventListener("change", (event) => {
    if (event.target.matches(".fn-home .fn-switch input")) {
      history.replaceState({ ...history.state, fnList: event.target.value }, "")
    }
  })
  document.addEventListener("click", (event) => {
    const menu = document.querySelector(".fn-home .fn-menu[open]")
    if (menu && !menu.contains(event.target)) menu.open = false
    if (event.target.closest(".fn-home .fn-browse")) {
      const byDate = document.querySelector('.fn-home input[name=fn-list][value="1"]')
      byDate.click()
      byDate.focus({ preventScroll: true })
      byDate.closest(".fn-switch").scrollIntoView({ block: "start" })
    }
  })
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return
    const menu = document.querySelector(".fn-home .fn-menu[open]")
    if (!menu) return
    menu.open = false
    menu.querySelector("summary").focus()
  })
  restore()
})()
