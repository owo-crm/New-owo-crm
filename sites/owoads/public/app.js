/* OWO Ads: strona jak prezentacja. Jeden ruch (kółko, palec, klawisz) = jeden rozdział. */
(() => {
  const deck = document.getElementById('deck')
  const secs = [...deck.querySelectorAll('.s')]
  const dots = [...document.querySelectorAll('.dots [data-go]')]
  const intro = document.getElementById('intro')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const LOCK = reduce ? 150 : 1250 // tyle trwa zmiana rozdziału, w tym czasie kolejne ruchy są ignorowane

  let cur = -1
  let busy = false
  let ready = false
  let lastWheel = 0

  /* ── efekty tekstu ── */

  // „Blur text”: każde słowo osobno, żeby wyostrzały się po kolei.
  document.querySelectorAll('[data-blur]').forEach(el => {
    el.innerHTML = el.textContent.trim().split(/\s+/).map((w, i) => `<span class="w" style="--i:${i};display:inline-block">${w}</span>`).join(' ')
  })
  document.querySelectorAll('.grid i').forEach((el, i) => el.style.setProperty('--i', i))

  // „HyperText”: litery tasują się losowo i po kolei układają w prawdziwy tekst.
  const ABC = 'ABCDEFGHIJKLMNOPRSTUWZŁŚŻ'
  const scramble = el => {
    const text = el.dataset.text || (el.dataset.text = el.textContent)
    if (reduce) { el.textContent = text; return }
    const start = performance.now() + 250
    const dur = 900
    const tick = now => {
      const p = Math.max(0, (now - start) / dur)
      const n = Math.floor(p * text.length)
      el.textContent = text.split('').map((c, i) => i < n || c === ' ' || c === '.' ? c : ABC[(Math.random() * ABC.length) | 0]).join('')
      if (p < 1 && el.closest('.s').classList.contains('on')) requestAnimationFrame(tick)
      else el.textContent = text
    }
    requestAnimationFrame(tick)
  }

  /* ── rozdział 3: kod czasowy i napisy ── */
  const tc = document.getElementById('tc')
  const sub = document.getElementById('sub')
  const subs = [...document.querySelectorAll('#subs li')].map(li => li.textContent)
  let filmRun = 0
  const film = () => {
    const run = ++filmRun
    const t0 = performance.now()
    const pad = n => String(n).padStart(2, '0')
    const clock = now => {
      if (run !== filmRun) return
      const f = Math.floor((now - t0) / (1000 / 25))
      tc.textContent = `00:${pad(Math.floor(f / 1500) % 60)}:${pad(Math.floor(f / 25) % 60)}:${pad(f % 25)}`
      requestAnimationFrame(clock)
    }
    requestAnimationFrame(clock)
    // napisy pisane jak w filmie: litera po literze, chwila na przeczytanie, następny
    let k = 0
    const type = async () => {
      await wait(1900)
      while (run === filmRun) {
        const line = subs[k++ % subs.length]
        for (let i = 1; i <= line.length && run === filmRun; i++) { sub.textContent = line.slice(0, i); await wait(reduce ? 0 : 24) }
        await wait(2600)
        if (run === filmRun) { sub.textContent = ''; await wait(350) }
      }
    }
    type()
  }
  const wait = ms => new Promise(r => setTimeout(r, ms))

  /* ── przełączanie rozdziałów ── */
  const go = (n, instant) => {
    if (n < 0 || n >= secs.length || n === cur || busy) return
    const prev = secs[cur]
    const next = secs[n]
    deck.dataset.dir = n > cur ? 'down' : 'up'
    busy = true

    if (prev) {
      prev.classList.remove('on')
      prev.classList.add('out')
      prev.inert = true
    }
    next.classList.remove('out')
    next.inert = false
    void next.offsetWidth // restart animacji wejścia
    next.classList.add('on')

    cur = n
    document.body.dataset.s = n
    dots.forEach((d, i) => d.setAttribute('aria-current', i === n ? 'true' : 'false'))
    history.replaceState(null, '', n ? '#' + next.id : location.pathname)

    if (next.classList.contains('s2')) next.querySelectorAll('[data-scramble]').forEach(scramble)
    if (next.classList.contains('s3')) film(); else { filmRun++; sub.textContent = '' }

    setTimeout(() => {
      if (prev) prev.classList.remove('out')
      busy = false
    }, instant ? 0 : LOCK)
  }
  const step = d => ready && go(cur + d)

  secs.forEach(s => { s.inert = true })

  // Kółko i touchpad: jeden gest = jeden rozdział. Bezwładność touchpada (seria małych zdarzeń) nie przewija dalej.
  addEventListener('wheel', e => {
    e.preventDefault()
    const now = performance.now()
    const quiet = now - lastWheel > 220
    lastWheel = now
    if (!ready) { if (introCanClose) closeIntro(); return }
    const d = Math.abs(e.deltaY)
    // nowy gest = po przerwie albo wyraźnie mocniejszy niż wygasająca bezwładność
    const fresh = quiet || d > lastDelta * 1.6 + 8
    lastDelta = d
    if (busy || d < 4 || !fresh) return
    step(e.deltaY > 0 ? 1 : -1)
  }, { passive: false })
  let lastDelta = 0

  // Palec: przesunięcie w górę lub w dół o co najmniej 40 px.
  let ty = null
  addEventListener('touchstart', e => { ty = e.touches[0].clientY }, { passive: true })
  addEventListener('touchmove', e => { if (e.target.closest('.deck,.intro')) e.preventDefault() }, { passive: false })
  addEventListener('touchend', e => {
    if (ty === null) return
    const dy = ty - e.changedTouches[0].clientY
    ty = null
    if (Math.abs(dy) < 40) return
    if (!ready) { if (introCanClose) closeIntro(); return }
    step(dy > 0 ? 1 : -1)
  })

  addEventListener('keydown', e => {
    if (!ready) { if (introCanClose && ['Enter', ' ', 'ArrowDown', 'PageDown'].includes(e.key)) { e.preventDefault(); closeIntro() } return }
    if (e.target.closest('input,textarea,select')) return
    const map = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 }
    if (e.key in map) { e.preventDefault(); step(map[e.key]) }
    if (e.key === 'Home') { e.preventDefault(); go(0) }
    if (e.key === 'End') { e.preventDefault(); go(secs.length - 1) }
  })

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-go]')
    if (!a || !ready) return
    e.preventDefault()
    go(+a.dataset.go)
  })

  /* ── ekran startowy ── */
  let introCanClose = false
  const seen = (() => { try { return localStorage.getItem('owo_intro') === '1' } catch { return false } })()
  const startAt = (() => { const i = secs.findIndex(s => '#' + s.id === location.hash); return i < 0 ? 0 : i })()

  const closeIntro = () => {
    if (!introCanClose || intro.classList.contains('closing')) return
    introCanClose = false
    try { localStorage.setItem('owo_intro', '1') } catch {}
    intro.classList.add('closing')
    const first = cur < 0
    if (first) go(startAt, true)
    // dziura w ekranie startowym rośnie od środka (jak na stronie Adama)
    const R = Math.hypot(innerWidth, innerHeight) / 2 + 30
    const t0 = performance.now()
    const D = reduce ? 1 : 900
    const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
    const frame = now => {
      const p = Math.min(1, (now - t0) / D)
      const r = ease(p) * R
      const m = `radial-gradient(circle ${r}px at 50% 50%, transparent ${Math.max(0, r - 1)}px, #000 ${r}px)`
      intro.style.maskImage = m
      intro.style.webkitMaskImage = m
      if (p < 1) return requestAnimationFrame(frame)
      intro.hidden = true
      intro.classList.remove('closing', 'quick')
      intro.style.maskImage = intro.style.webkitMaskImage = ''
      ready = true
      ;(secs[cur].querySelector('a,button') || document.body).focus?.({ preventScroll: true })
    }
    requestAnimationFrame(frame)
  }

  const openIntro = quick => {
    ready = false
    intro.hidden = false
    intro.classList.toggle('quick', quick)
    // odśwież animacje CSS
    intro.querySelectorAll('*').forEach(el => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '' })
    introCanClose = false
    setTimeout(() => { introCanClose = true }, quick || reduce ? 150 : 1500)
    document.getElementById('intro-go').focus({ preventScroll: true })
  }

  document.getElementById('intro-go').addEventListener('click', () => { introCanClose = true; closeIntro() })
  document.getElementById('help').addEventListener('click', e => { e.stopPropagation(); openIntro(true) })

  openIntro(seen)
  // przy kolejnej wizycie instrukcja jest już znana: logo mignie i strona się otwiera sama
  if (seen) setTimeout(() => { introCanClose = true; closeIntro() }, reduce ? 300 : 1300)
})()
