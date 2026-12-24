import { useBridge } from "@/bridge"

const MARK = `<svg viewBox="0 0 92 84" aria-hidden="true"><g transform="translate(-1 -8)"><path d="M22.01 8L74.01 8Q98.01 8 93.02 28Q90.53 38 82.03 44L10.04 56Z"/><path d="M8.04 64L85.28 51Q91.29 59 88.3 71Q83.06 92 57.06 92L1.06 92Z"/></g></svg>`

const CSS = `
:host { position: fixed; inset: 0; z-index: 900; pointer-events: none; --u: calc(100vh / 1080); font: 500 calc(20 * var(--u))/1.35 Saira, sans-serif; color: #eaf3ff; user-select: none; }
* { box-sizing: border-box; margin: 0; }
button, input { font: inherit; color: inherit; }
svg { display: block; fill: #4da3ff; }
[hidden] { display: none !important; }

/* Moments: what just happened, on the left, never over the road */
.moment { position: absolute; left: 0; top: 26%; padding: calc(40 * var(--u)) calc(190 * var(--u)) calc(40 * var(--u)) calc(56 * var(--u)); opacity: 0; transition: opacity .3s; }
.moment::before { content: ""; position: absolute; inset: calc(-150 * var(--u)) 0; background: radial-gradient(ellipse 100% 50% at 0 50%, rgb(5 7 12 / .98), rgb(5 7 12 / .95) 42%, rgb(5 7 12 / .5) 68%, rgb(5 7 12 / 0) 100%); }
.moment > * { position: relative; }
.moment.on { opacity: 1; transition-duration: .1s; }
.speed { display: flex; align-items: baseline; gap: calc(12 * var(--u)); font-weight: 700; font-size: calc(132 * var(--u)); line-height: .95; font-stretch: 112%; font-variant-numeric: tabular-nums; }
.speed small { font-size: calc(30 * var(--u)); font-weight: 600; font-stretch: 100%; }
.facts { margin-top: calc(10 * var(--u)); font-size: calc(26 * var(--u)); font-weight: 600; font-variant-numeric: tabular-nums; }
.record { color: #4da3ff; }
.hint { margin-top: calc(22 * var(--u)); color: #c0cfe4; }
kbd { font: inherit; font-weight: 700; color: #05070c; background: #eaf3ff; padding: 0 calc(10 * var(--u)); margin-right: calc(8 * var(--u)); border-radius: calc(3 * var(--u)); }
.hint span + span { margin-left: calc(26 * var(--u)); }

.hello { display: flex; gap: calc(28 * var(--u)); align-items: center; }
.hello svg { width: calc(92 * var(--u)); }
.hello path { opacity: .12; }
.hello.on path { animation: light .5s .25s both; }
.hello.on path + path { animation-delay: .5s; }
.hello strong { display: block; font-size: calc(46 * var(--u)); line-height: 1.1; font-weight: 700; font-stretch: 108%; max-width: 40vw; overflow-wrap: anywhere; }
.hello .hint { margin-top: calc(14 * var(--u)); }
@keyframes light { 0% { opacity: .12 } 20% { opacity: .9 } 35% { opacity: .3 } 100% { opacity: 1 } }

/* The beam: one line of light over the screen */
.beam { position: absolute; left: -10%; right: -10%; top: 50%; height: calc(3 * var(--u)); background: linear-gradient(90deg, transparent, #4da3ff 30%, #eaf3ff 50%, #4da3ff 70%, transparent); box-shadow: 0 0 calc(40 * var(--u)) calc(6 * var(--u)) rgb(18 87 230 / .6); rotate: -9.5deg; opacity: 0; }
.beam.go { animation: beam .55s cubic-bezier(.2, .7, .2, 1); }
.beam.back { animation-direction: reverse; animation-duration: .4s; }
@keyframes beam { 0% { opacity: 1; clip-path: inset(-60px 100% -60px 0) } 45% { opacity: 1; clip-path: inset(-60px 0 -60px 0) } 100% { opacity: 0; clip-path: inset(-60px 0 -60px 100%) } }

.say { position: absolute; left: 50%; bottom: 16%; translate: -50% 0; padding: calc(10 * var(--u)) calc(24 * var(--u)); background: rgb(12 17 27 / .94); font-weight: 600; opacity: 0; transition: opacity .2s; }
.say.on { opacity: 1; }

/* Menu */
.menu { position: absolute; inset: 0 0 0 auto; width: calc(520 * var(--u)); display: flex; flex-direction: column; background: rgb(8 12 20 / .95); pointer-events: auto; translate: 100% 0; visibility: hidden; transition: translate .22s cubic-bezier(.2, .8, .2, 1), visibility 0s .22s; }
.menu.on { translate: 0 0; visibility: visible; transition-delay: 0s; }
header { display: flex; align-items: center; gap: calc(18 * var(--u)); padding: calc(32 * var(--u)) calc(20 * var(--u)) calc(24 * var(--u)) calc(32 * var(--u)); }
header svg { width: calc(46 * var(--u)); flex: none; }
header div { flex: 1; min-width: 0; }
header strong { display: block; font-size: calc(28 * var(--u)); line-height: 1.15; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.soft { color: #93a3bb; }
button { border: 0; padding: 0; background: none; cursor: pointer; text-align: left; outline: 0; }
.close { width: calc(48 * var(--u)); height: calc(48 * var(--u)); display: grid; place-items: center; }
.close::before { content: "×"; font-size: calc(34 * var(--u)); line-height: 1; color: #93a3bb; }
.close:hover::before { color: #eaf3ff; }
.do { display: flex; height: calc(68 * var(--u)); flex: none; background: #151d2b; }
.do button { flex: 1; text-align: center; font-weight: 600; transition: background-color .12s; }
.do button:hover { background: #212c3f; }
.do .main { flex: 1.35; background: #4da3ff; color: #05070c; font-weight: 700; font-size: calc(23 * var(--u)); clip-path: polygon(calc(20 * var(--u)) 0, 100% 0, 100% 100%, 0 100%); order: 1; }
.do .main:hover { background: #7cbcff; }
.do button:active { background: #1257e6; color: #eaf3ff; }
.do .lit { color: #4da3ff; }
.body { flex: 1; min-height: 0; overflow-y: auto; padding: calc(26 * var(--u)) calc(32 * var(--u)); scrollbar-width: thin; scrollbar-color: #212c3f transparent; }
h2 { display: flex; justify-content: space-between; font-size: calc(22 * var(--u)); font-weight: 700; margin-bottom: calc(10 * var(--u)); }
h2 span { font-weight: 500; font-variant-numeric: tabular-nums; }
section + section { margin-top: calc(32 * var(--u)); }
input[type=range] { -webkit-appearance: none; appearance: none; width: 100%; height: calc(36 * var(--u)); background: none; cursor: pointer; outline: 0; }
input[type=range]::-webkit-slider-runnable-track { height: calc(8 * var(--u)); background: linear-gradient(90deg, #151d2b 18%, #4da3ff 34%, #eaf3ff 50%, #4da3ff 66%, #151d2b 82%); }
input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: calc(12 * var(--u)); height: calc(30 * var(--u)); margin-top: calc(-11 * var(--u)); background: #eaf3ff; transform: skewX(-14deg); box-shadow: 0 0 0 calc(4 * var(--u)) #080c14; }
.cars { display: grid; grid-template-columns: 1fr 1fr; gap: calc(12 * var(--u)); }
.cars button { background: #151d2b; min-width: 0; }
.cars i { display: block; aspect-ratio: 16 / 9; background: #0c111b center / cover; }
.cars span { display: block; padding: calc(8 * var(--u)) calc(12 * var(--u)); font-weight: 600; font-size: calc(18 * var(--u)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.all { min-height: calc(48 * var(--u)); color: #4da3ff; font-weight: 600; }
.all:hover { color: #eaf3ff; }
.cars button:hover { background: #4da3ff; color: #05070c; }
.switch { display: flex; width: 100%; align-items: center; justify-content: space-between; min-height: calc(48 * var(--u)); }
.switch::after { content: ""; flex: none; width: calc(46 * var(--u)); height: calc(24 * var(--u)); background: linear-gradient(#93a3bb, #93a3bb) calc(4 * var(--u)) 50% / calc(18 * var(--u)) calc(16 * var(--u)) no-repeat #212c3f; }
.switch.lit::after { background: linear-gradient(#05070c, #05070c) calc(100% - 4 * var(--u)) 50% / calc(18 * var(--u)) calc(16 * var(--u)) no-repeat #4da3ff; }
table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
th { font-weight: 500; color: #93a3bb; text-align: right; }
th:first-child { text-align: left; }
td { text-align: right; font-weight: 600; padding: calc(5 * var(--u)) 0; }
.off { padding: calc(18 * var(--u)) calc(32 * var(--u)); background: #151d2b; }
@media (prefers-reduced-motion: reduce) { .beam { display: none } .menu, .moment { transition: none } .hello.on path { animation: none; opacity: 1 } }
`

const HTML = `
<div class="beam"></div>
<div class="moment crash"><div class="speed"><span></span><small></small></div><p class="facts"></p><p class="hint"></p></div>
<div class="moment hello">${MARK}<div><strong></strong><p class="soft"></p><p class="hint"></p></div></div>
<p class="say" role="status"></p>
<aside class="menu">
  <header>${MARK}<div><strong></strong><p class="soft"></p></div><button class="close" data-do="close" aria-label="Close"></button></header>
  <p class="off">Rewind, repair and time work in single player freeroam</p>
  <div class="do"><button class="main" data-do="rewind">Rewind</button><button data-do="repair">Repair</button><button data-do="slow">Slow motion</button></div>
  <div class="body">
    <section class="time"><h2>Time of day <span></span></h2><input type="range" min="0" max="1" step="0.005" aria-label="Time of day"></section>
    <section class="cars-part"><h2>Cars from your mods</h2><div class="cars"></div><button class="all"></button><p class="soft none">No cars in this profile. Add some in Beamlore and start again</p></section>
    <section><h2>When you crash</h2><button class="switch" data-do="option" data-value="slowmo">Slow motion</button><button class="switch" data-do="option" data-value="card">Show the impact</button></section>
    <section><h2>Your driving</h2><table></table></section>
  </div>
</aside>`

let stop = () => {}

export function onLoad() {
  stop()
  const { api, events } = useBridge()
  const base = "/ui/ui-vue/mods/beamlore/"
  const font = new FontFace("Saira", `url(${base}saira.ttf)`, { weight: "100 900", stretch: "50% 125%" })
  font.load().then(f => document.fonts.add(f), () => {})

  const host = document.createElement("div")
  host.id = "beamlore"
  const root = host.attachShadow({ mode: "open" })
  root.innerHTML = `<style>${CSS}</style>${HTML}`
  document.body.append(host)

  const $ = q => root.querySelector(q)
  const act = (name, value) => api.engineLua(`extensions.beamlore_drive.act(${JSON.stringify(name)}${value === undefined ? "" : `, ${JSON.stringify(value)}`})`)
  const timers = {}
  const later = (name, ms, fn) => { clearTimeout(timers[name]); timers[name] = setTimeout(fn, ms) }
  const nice = key => key.split(/[ -]/).map(k => k[0].toUpperCase() + k.slice(1)).join(" ")
  const key = (name, text) => { const s = document.createElement("span"), k = document.createElement("kbd"); k.textContent = nice(name); s.append(k, text); return s }
  let state = { keys: { menu: "F6", rewind: "Backspace" }, options: {}, session: {}, records: {}, mods: 0 }
  let shownCars = ""
  let dragging = false
  let showAll = false

  const speed = kmh => Math.round(state.imperial ? kmh * 0.621371 : kmh)
  const unit = () => (state.imperial ? "mph" : "km/h")
  const mods = () => `${state.mods} ${state.mods === 1 ? "mod" : "mods"} on`

  function beam(back) {
    const b = $(".beam")
    b.className = "beam"
    void b.offsetWidth
    b.className = back ? "beam go back" : "beam go"
  }

  function onCrash(d) {
    const card = $(".crash")
    if (!card.classList.contains("on")) {
      $(".hello").classList.remove("on")
      card.classList.add("on")
      beam()
    }
    $(".speed span").textContent = speed(d.speed)
    $(".speed small").textContent = unit()
    const facts = $(".facts")
    facts.textContent = d.g >= 1 ? `${Math.round(d.g)} g` : ""
    if (d.record) {
      const r = document.createElement("span")
      r.className = "record"
      r.textContent = `${d.g >= 1 ? ", " : ""}your hardest hit yet`
      facts.append(r)
    } else if (d.best > d.speed) facts.append(`${d.g >= 1 ? ", " : ""}hardest hit ${speed(d.best)} ${unit()}`)
    $(".crash .hint").replaceChildren(key(state.keys.rewind, "Rewind"))
    later("crash", 15000, onCrashEnd)
  }
  const onCrashEnd = () => $(".crash").classList.remove("on")

  function onRewind() {
    onCrashEnd()
    beam(true)
  }

  function onHello() {
    $(".hello strong").textContent = state.profile || "Beamlore"
    $(".hello .soft").textContent = state.profile ? mods() : ""
    $(".hello .hint").replaceChildren(key(state.keys.rewind, "Rewind"), key(state.keys.menu, "Cars and more"))
    $(".hello").classList.add("on")
    later("hello", 7000, () => $(".hello").classList.remove("on"))
  }

  function onSay(d) {
    $(".say").textContent = d.text
    $(".say").classList.add("on")
    later("say", 2600, () => $(".say").classList.remove("on"))
  }

  const clockText = t => { const m = Math.round(((t * 24 + 12) % 24) * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}` }

  function onState(d) {
    state = { ...state, ...d }
    host.style.display = d.playing === false ? "none" : ""
    $(".menu").classList.toggle("on", !!d.open)
    if (!d.open) return
    $(".hello").classList.remove("on")
    $("header strong").textContent = state.profile || "Beamlore"
    $("header .soft").textContent = state.profile ? mods() : ""
    $(".off").hidden = d.freeroam
    $(".do").hidden = !d.freeroam
    $("[data-do=slow]").classList.toggle("lit", !!d.slow)
    $(".time").hidden = !d.freeroam || d.time == null
    if (d.time != null && !dragging) {
      $(".time input").value = (d.time + 0.5) % 1
      $(".time h2 span").textContent = clockText(d.time)
    }
    for (const b of root.querySelectorAll(".switch")) b.classList.toggle("lit", !!d.options[b.dataset.value])

    const cars = Array.isArray(d.cars) ? d.cars : []
    $(".cars-part").hidden = !d.freeroam
    $(".none").hidden = cars.length > 0
    $(".all").hidden = showAll || cars.length <= 6
    $(".all").textContent = `Show all ${cars.length}`
    const same = showAll + JSON.stringify(cars)
    if (same !== shownCars) {
      shownCars = same
      $(".cars").replaceChildren(...(showAll ? cars : cars.slice(0, 6)).map((c, i) => {
        const b = document.createElement("button"), img = document.createElement("i"), name = document.createElement("span")
        b.dataset.do = "car"
        b.dataset.value = i + 1
        b.title = name.textContent = c.name
        if (c.image) img.style.backgroundImage = `url("${encodeURI(c.image).replace(/"/g, "%22")}")`
        b.append(img, name)
        return b
      }))
    }
    const s = d.session, r = d.records
    const far = state.imperial ? `${(s.distance / 1609.34).toFixed(1)} mi` : `${(s.distance / 1000).toFixed(1)} km`
    const rows = [["", "Session", "Best"], ["Top speed", `${speed(s.topSpeed)} ${unit()}`, `${speed(r.topSpeed)} ${unit()}`], ["Hardest hit", `${speed(s.hardest)} ${unit()}`, `${speed(r.hardest)} ${unit()}`], ["Crashes", s.crashes, ""], ["Driven", far, ""]]
    $("table").innerHTML = rows.map((x, i) => `<tr>${x.map((c, n) => (i && n ? `<td>${c}</td>` : `<th>${c}</th>`)).join("")}</tr>`).join("")
  }

  // Clicks must not take the keyboard away from the car
  root.addEventListener("mousedown", e => { if (e.target.closest("button")) e.preventDefault() })
  root.addEventListener("click", e => {
    const b = e.target.closest("[data-do]")
    if (b) act(b.dataset.do, b.dataset.value)
    if (e.target.closest(".all")) {
      showAll = true
      act("state")
    }
  })
  const slider = $(".time input")
  let sent = 0
  slider.addEventListener("input", () => {
    const t = (Number(slider.value) + 0.5) % 1
    dragging = true
    $(".time h2 span").textContent = clockText(t)
    clearTimeout(timers.time)
    const send = () => { sent = Date.now(); act("time", t) }
    if (Date.now() - sent > 80) send()
    else timers.time = setTimeout(send, 80)
  })
  slider.addEventListener("change", () => { dragging = false; slider.blur() })

  const heard = { BeamloreState: onState, BeamloreCrash: onCrash, BeamloreCrashEnd: onCrashEnd, BeamloreRewind: onRewind, BeamloreHello: onHello, BeamloreSay: onSay }
  for (const [name, fn] of Object.entries(heard)) events.on(name, fn)
  act("state")

  stop = () => {
    for (const [name, fn] of Object.entries(heard)) events.off(name, fn)
    Object.values(timers).forEach(clearTimeout)
    host.remove()
    stop = () => {}
  }
}

export function onUnload() {
  stop()
}
