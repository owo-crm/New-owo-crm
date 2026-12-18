// Ciąg dalszy strony głównej (pod hero): oszczędność, kalkulator, jak to działa, opinie, FAQ, kontakt.
// Ten sam styl co hero: kremowe tło, czerwony akcent, Inter 900 w nagłówkach, animacje przy przewijaniu.

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { animate, AnimatePresence, domMax, LazyMotion, m, useInView, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { ArrowUpRightIcon, PhoneIcon, PlusIcon } from 'lucide-react'
import { FAQ, PHONE, REVIEWS, STEPS, ABOUT, COMPANY } from './content'

const EASE = [0.16, 1, 0.3, 1] as const

const pln = (value: number) => `${Math.round(value).toLocaleString('pl-PL')} zł`

// Rata równa (annuitetowa) — ten sam wzór co kalkulatory na stronie głównej.
const annuity = (balance: number, ratePct: number, months: number) => {
  const r = ratePct / 100 / 12

  return r === 0 ? balance / months : (balance * r) / (1 - Math.pow(1 + r, -months))
}

const Rich = ({ text }: { text: string }) => (
  <>
    {text.split('**').map((part, index) => (index % 2 ? <b key={index}>{part}</b> : <Fragment key={index}>{part}</Fragment>))}
  </>
)

/* Tekst z wyróżnieniami: **czerwone** i __zielone__ podkreślenie. */
const Marked = ({ text }: { text: string }) => (
  <>
    {text.split(/(\*\*[^*]+\*\*|__[^_]+__)/).map((part, index) =>
      part.startsWith('**') ? <b key={index} className='lp-hl'>{part.slice(2, -2)}</b>
        : part.startsWith('__') ? <b key={index} className='lp-hl is-green'>{part.slice(2, -2)}</b>
          : <Fragment key={index}>{part}</Fragment>)}
  </>
)

/* Nagłówek sekcji: słowa wjeżdżają spod maski, jak imię w hero. */
const Title = ({ lines, accent }: { lines: string[]; accent?: number }) => {
  const ref = useRef< HTMLHeadingElement >(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -12% 0px' })
  const reduce = useReducedMotion()

  return (
    <h2 ref={ref} className='lp-title'>
      {lines.map((line, row) => (
        <span key={line} className={row === accent ? 'lp-title-line is-accent' : 'lp-title-line'}>
          {line.split(' ').map((word, index) => (
            <Fragment key={index}>
            {index > 0 && ' '}
            <span className='lp-mask'>
              <m.span
                className='lp-word'
                initial={{ y: '110%' }}
                animate={inView ? { y: '0%' } : undefined}
                transition={reduce ? { duration: 0 } : { delay: row * 0.12 + index * 0.06, duration: 0.9, ease: EASE }}
              >
                {word}
              </m.span>
            </span>
            </Fragment>
          ))}
        </span>
      ))}
    </h2>
  )
}

const Eyebrow = ({ children }: { children: ReactNode }) => (
  <m.p
    className='lp-eyebrow'
    initial={{ opacity: 0, x: -12 }}
    whileInView={{ opacity: 1, x: 0 }}
    viewport={{ once: true }}
    transition={{ duration: 0.7, ease: EASE }}
  >
    <span aria-hidden className='lp-dot' />
    {children}
  </m.p>
)

const Rise = ({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) => (
  <m.div
    className={className}
    initial={{ opacity: 0, y: 28 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: '0px 0px -8% 0px' }}
    transition={{ delay, duration: 0.9, ease: EASE }}
  >
    {children}
  </m.div>
)

/* Liczba, która „dolicza się” do wartości (przy wejściu w widok i przy każdej zmianie). */
const Counter = ({ value, format = pln, steady }: { value: number; format?: (v: number) => string; steady?: boolean }) => {
  const ref = useRef< HTMLSpanElement >(null)
  const inView = useInView(ref, { once: true })
  const last = useRef(0)
  const reduce = useReducedMotion()

  // steady: w HTML (prerender) od razu wartość końcowa; w przeglądarce blokujemy jej szerokość
  // i liczymy od zera — licznik nie przesuwa układu (zdjęcie obok nie drga).
  useLayoutEffect(() => {
    const node = ref.current

    if (!steady || !node || reduce) return
    node.style.minWidth = `${node.getBoundingClientRect().width}px`
    node.textContent = format(0)
  }, [steady, reduce, format])

  useEffect(() => {
    const node = ref.current

    if (!node || !inView) return

    if (reduce) {
      node.textContent = format(value)
      return
    }

    const controls = animate(last.current, value, {
      duration: 1.1,
      ease: EASE,
      onUpdate: latest => {
        last.current = latest
        node.textContent = format(latest)
      }
    })

    return () => controls.stop()
  }, [value, inView, reduce, format])

  if (!steady) return <span ref={ref}>{format(0)}</span>

  return <span ref={ref} className='lp-counter'>{format(value)}</span>
}

const CallButton = ({ dark, label = 'Zostaw telefon' }: { dark?: boolean; label?: string }) => (
  <a href={PHONE.href} className={dark ? 'lp-btn is-dark' : 'lp-btn'}>
    <span className='lp-btn-icon'>
      <PhoneIcon size={16} strokeWidth={2.2} />
    </span>
    <span className='lp-btn-roll'>
      <span>{label}</span>
      <span aria-hidden>{label}</span>
    </span>
  </a>
)

/* ---------------------------- Pasek ---------------------------- */

const TICKER = ['Niższa rata', 'Krótszy kredyt', '0 zł za moją pomoc', 'Spotkanie w Gdańsku lub Gdyni', 'Trójmiasto']

const Ticker = () => (
  <div className='lp-ticker' aria-hidden>
    <div className='lp-ticker-track'>
      {[0, 1].map(copy => (
        <span key={copy} className='lp-ticker-group'>
          {TICKER.map(item => (
            <Fragment key={item}>
              <span>{item}</span>
              <span className='lp-ticker-star'>✦</span>
            </Fragment>
          ))}
        </span>
      ))}
    </div>
  </div>
)

/* -------------------------- Kalkulator -------------------------- */

/* Najniższe oprocentowanie na rynku to ok. 4,5%. Wg Adama: przy 5,5–6% po zmianie liczymy 4,5%, powyżej 6% — 5%. */
const rateAfter = (from: number) => (Math.round(from * 10) <= 60 ? 4.5 : 5)
const pct = (v: number) => `${v.toFixed(1).replace('.', ',')}%`

type Field = { key: 'balance' | 'years' | 'from'; label: string; min: number; max: number; step: number; format: (v: number) => string }

const FIELDS: Field[] = [
  { key: 'balance', label: 'Zostało do spłaty', min: 100000, max: 1200000, step: 10000, format: pln },
  { key: 'years', label: 'Zostało lat', min: 5, max: 35, step: 1, format: v => `${v} lat` },
  { key: 'from', label: 'Twoje obecne oprocentowanie', min: 5.5, max: 11, step: 0.1, format: pct }
]

const Savings = () => {
  const [state, setState] = useState({ balance: 400000, years: 25, from: 8 })
  const months = state.years * 12
  const before = annuity(state.balance, state.from, months)
  const after = annuity(state.balance, rateAfter(state.from), months)
  const monthly = Math.max(0, before - after)
  const total = monthly * months
  const share = before > 0 ? after / before : 1

  const update = (key: Field['key'], value: number) => setState(current => ({ ...current, [key]: value }))

  return (
    <section id='oszczednosc' className='lp-section lp-savings'>
      <div className='lp-wrap'>
        <Eyebrow>Kalkulator oszczędności</Eyebrow>
        <Title lines={['Ile zostaje', 'w Twojej kieszeni?']} accent={1} />

        <div className='lp-calc'>
          <Rise className='lp-calc-form'>
            {FIELDS.map(field => {
              const value = state[field.key]
              const percent = ((value - field.min) / (field.max - field.min)) * 100

              return (
                <label key={field.key} className='lp-range'>
                  <span className='lp-range-head'>
                    <span>{field.label}</span>
                    <b>{field.format(value)}</b>
                  </span>
                  <input
                    type='range'
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    value={value}
                    style={{ '--lp-fill': `${percent}%` } as CSSProperties}
                    onChange={event => update(field.key, Number(event.target.value))}
                  />
                </label>
              )
            })}
          </Rise>

          <Rise className='lp-calc-result' delay={0.12}>
            <p className='lp-calc-label'>Możesz zaoszczędzić łącznie</p>
            <p className='lp-calc-total'>
              <Counter value={total} />
            </p>
            <p className='lp-calc-monthly'>
              to <b><Counter value={monthly} /></b> mniej co miesiąc
            </p>
            <p className='lp-calc-assume'>
              Szacunkowe obniżenie oprocentowania: od <b>1</b> do nawet <b>6 punktów procentowych</b> i więcej, w zależności od Twojego obecnego oprocentowania.
            </p>

            <div className='lp-bars' aria-hidden>
              <div className='lp-bar'>
                <span>Dziś</span>
                <m.i className='is-before' initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.1, ease: EASE }} />
                <em>{pln(before)}</em>
              </div>
              <div className='lp-bar'>
                <span>Po zmianie</span>
                <m.i className='is-after' animate={{ scaleX: share }} initial={{ scaleX: 0 }} transition={{ duration: 0.9, ease: EASE }} />
                <em>{pln(after)}</em>
              </div>
            </div>

            <CallButton dark label='Chcę poznać dokładną kwotę' />
            <p className='lp-note'>
              Wyliczenie orientacyjne: raty równe, stałe oprocentowanie, bez kosztów zmiany banku. Wiążącą ofertę i decyzję kredytową przygotowuje bank.
            </p>
          </Rise>
        </div>
      </div>
    </section>
  )
}

const SOCIAL: [string, string, string][] = [
  [COMPANY.instagram, 'Instagram', '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6"/>'],
  [COMPANY.otodom, 'Otodom', '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><circle cx="12" cy="14.5" r="2.2"/>'],
  [COMPANY.maps, 'Google Maps', '<path d="M12 21s-7-6.2-7-11.2a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.6"/>']
]

/* ---------------------------- Liczby ---------------------------- */

const FACTS = [
  { value: 550000, format: (v: number) => `≈ ${(Math.round(v / 1000) * 1000).toLocaleString('pl-PL')} zł`, label: 'zaoszczędzili moi klienci', wide: true },
  { value: 5, format: (v: number) => `${Math.round(v)} lat`, label: 'doświadczenia w Trójmieście' },
  { value: 100, format: (v: number) => `${Math.round(v)}%`, label: 'gwarancji przy prawidłowych warunkach' }
]

const Facts = () => (
  <section className='lp-facts' aria-label='Najważniejsze liczby'>
    <div className='lp-wrap lp-facts-split'>
      <div className='lp-facts-grid'>
        {FACTS.map((fact, index) => (
          <Rise key={fact.label} delay={index * 0.08} className={fact.wide ? 'lp-fact is-wide' : 'lp-fact'}>
            <b>
              <Counter value={fact.value} format={fact.format} steady />
            </b>
            <span>{fact.label}</span>
          </Rise>
        ))}
      </div>
      <Rise className='lp-facts-photo'>
        <img src='/nowa/adam-garnitur.webp' width={820} height={1398} alt='Adam Dąbrówka w garniturze i kapeluszu' loading='lazy' />
      </Rise>
    </div>
  </section>
)

/* ------------------------- Jak to działa ------------------------- */

const Steps = () => {
  const ref = useRef< HTMLOListElement >(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 55%'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24 })
  const scale = useTransform(progress, [0, 1], [0, 1])

  return (
    <section id='jak' className='lp-section lp-dark'>
      <div className='lp-wrap'>
        <Eyebrow>Jak to działa</Eyebrow>
        <Title lines={['Od telefonu', 'do niższej raty.']} accent={1} />

        <ol ref={ref} className='lp-steps'>
          <m.span aria-hidden className='lp-steps-line is-x' style={{ scaleX: scale }} />
          <m.span aria-hidden className='lp-steps-line is-y' style={{ scaleY: scale }} />
          {STEPS.map((step, index) => (
            <Rise key={step.title} delay={index * 0.1} className='lp-step'>
              <span className='lp-step-num'>{String(index + 1).padStart(2, '0')}</span>
              <span className='lp-step-tag'>{step.tag}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </Rise>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ----------------------------- Opinie ----------------------------- */

const Reviews = () => (
  <section id='opinie' className='lp-section'>
    <div className='lp-wrap'>
      <Eyebrow>Opinie klientów</Eyebrow>
      <Title lines={['Mówią to', 'moi klienci.']} accent={1} />

      <div className='lp-reviews'>
        {REVIEWS.map((review, index) => (
          <m.figure
            key={review.author}
            className='lp-review'
            initial={{ opacity: 0, y: 40, rotate: index % 2 ? 1.6 : -1.6 }}
            whileInView={{ opacity: 1, y: 0, rotate: index % 2 ? 0.6 : -0.6 }}
            whileHover={{ rotate: 0, y: -6 }}
            viewport={{ once: true, margin: '0px 0px -10% 0px' }}
            transition={{ delay: index * 0.12, duration: 0.9, ease: EASE }}
          >
            <span className='lp-review-stars' role='img' aria-label='5 na 5 gwiazdek'>
              {[0, 1, 2, 3, 4].map(star => (
                <m.svg
                  key={star}
                  viewBox='0 0 24 24'
                  initial={{ scale: 0, rotate: -40 }}
                  whileInView={{ scale: 1, rotate: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.5 + index * 0.12 + star * 0.08, type: 'spring', stiffness: 320, damping: 14 }}
                >
                  <path d='M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z' />
                </m.svg>
              ))}
            </span>
            <blockquote>
              <Rich text={review.text} />
            </blockquote>
            <figcaption>
              <span aria-hidden className='lp-review-seal'>{review.author[0]}</span>
              <b>{review.author}</b>
              <span className='lp-review-meta'>
                <small>refinansowanie kredytu</small>
                <em>{review.saved} raty zaoszczędzone</em>
              </span>
            </figcaption>
          </m.figure>
        ))}
      </div>
    </div>
  </section>
)

/* ------------------------------ FAQ ------------------------------ */

const Faq = () => {
  const [open, setOpen] = useState< number | null >(0)

  return (
    <section className='lp-section lp-faq-section'>
      <div className='lp-wrap lp-faq-grid'>
        <div>
          <Eyebrow>Pytania</Eyebrow>
          <Title lines={['Zanim', 'zadzwonisz.']} accent={1} />
        </div>
        <div className='lp-faq'>
          {FAQ.map(([question, answer], index) => {
            const active = open === index

            return (
              <Rise key={question} delay={index * 0.06} className='lp-faq-item'>
                <button type='button' aria-expanded={active} onClick={() => setOpen(active ? null : index)}>
                  <span>{question}</span>
                  <m.span className='lp-faq-icon' animate={{ rotate: active ? 45 : 0 }} transition={{ duration: 0.4, ease: EASE }}>
                    <PlusIcon size={18} strokeWidth={2.2} />
                  </m.span>
                </button>
                <AnimatePresence initial={false}>
                  {active && (
                    <m.div
                      key='answer'
                      className='lp-faq-answer'
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.5, ease: EASE }}
                    >
                      <p>{answer}</p>
                    </m.div>
                  )}
                </AnimatePresence>
              </Rise>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ---------------------------- Kontakt ---------------------------- */

/* Formularz: imię i nazwisko, telefon, e-mail. Wysyłkę obsługuje /nowa/widgets.js (zasoby zostają w /nowa/) (do CRM). */
export const LeadForm = () => (
  <form className='nw-form' data-nw-form data-src='strona główna' noValidate>
    <p className='nw-form-k'>Oddzwonię jak najszybciej</p>
    <input type='text' name='website' tabIndex={-1} autoComplete='off' className='nw-hp' aria-hidden />
    <div className='nw-form-row'>
      <label className='nw-cb-f'>
        <span>Imię i nazwisko</span>
        <input type='text' name='name' autoComplete='name' placeholder='np. Anna Kowalska' required />
      </label>
      <label className='nw-cb-f'>
        <span>Telefon</span>
        <input type='tel' name='phone' inputMode='tel' autoComplete='tel' placeholder='np. 500 600 700' required />
      </label>
      <label className='nw-cb-f nw-cb-wide'>
        <span>E-mail</span>
        <input type='email' name='email' inputMode='email' autoComplete='email' placeholder='np. anna@gmail.com' required />
      </label>
      <button type='submit' className='nw-b'>Oddzwoń do mnie</button>
    </div>
    <label className='nw-cb-c'>
      <input type='checkbox' name='consent' required />
      <span>
        Zgadzam się na kontakt telefoniczny w sprawie mojego zapytania. <a href='/polityka-prywatnosci'>Polityka prywatności</a>
      </span>
    </label>
    <p className='nw-cb-e' role='alert' />
  </form>
)

/* ---------------------- Refinansowanie w skrócie ---------------------- */

const About = () => (
  <section id='refinansowanie' className='lp-section lp-about'>
    <div className='lp-wrap'>
      <div className='lp-about-grid'>
        {[ABOUT.what, ABOUT.catch].map((block, index) => (
          <Rise key={block.title} delay={index * 0.1} className='lp-about-col'>
            <Eyebrow>{block.tag}</Eyebrow>
            <h2 className='lp-about-h'>{block.title}</h2>
            {block.text.map(par => <p key={par}><Marked text={par} /></p>)}
          </Rise>
        ))}
      </div>
      <Rise className='lp-about-why'>
        <h3 className='lp-about-why-h'>Czy Twój kredyt mógłby być tańszy?</h3>
        <p className='lp-about-why-lead'>Po podpisaniu umowy rzadko wracamy do jej warunków. A banki regularnie przygotowują nowe oferty, również dla osób, które już spłacają kredyt.</p>
        <ul>
          {ABOUT.why.map(item => (
            <li key={item.title}><b>{item.title}</b><span>{item.text}</span></li>
          ))}
        </ul>
        <a href='#kontakt' className='lp-btn is-dark'>
          <span className='lp-btn-icon'><ArrowUpRightIcon size={16} strokeWidth={2.2} /></span>
          <span className='lp-btn-roll'><span>Sprawdź, czy to Twój przypadek</span><span aria-hidden>Sprawdź, czy to Twój przypadek</span></span>
        </a>
      </Rise>
    </div>
  </section>
)

const Final = () => (
  <section id='kontakt' className='lp-final'>
    <div className='lp-wrap'>
      <Eyebrow>Jeden telefon</Eyebrow>
      <Title lines={['Sprawdźmy, ile', 'możesz zyskać.']} accent={1} />
      <Rise delay={0.2} className='lp-final-row'>
        <p>Zostaw numer, a zadzwonię i powiem, czy zmiana kredytu ma sens. Bez zobowiązań.</p>
        <div className='lp-final-cta'>
          <a href='#oszczednosc' className='lp-link'>
            Najpierw policzę sam <ArrowUpRightIcon size={16} />
          </a>
        </div>
      </Rise>
      <Rise delay={0.3}>
        <LeadForm />
      </Rise>
    </div>
    <footer className='lp-wrap lp-footer'>
      <p>© 2026 Adam Dąbrówka · Trójmiasto</p>
      <p>Jestem pośrednikiem firmy Expander. Decyzję kredytową podejmuje bank.</p>
      <p>
        <a href='/polityka-prywatnosci'>Polityka prywatności</a> · <a href='/rodo'>RODO</a>
      </p>
      <p className='np-foot-links'>
        <a href='/o-mnie'>O mnie</a> · Refinansowanie: <a href='/refinansowanie-kredytu-hipotecznego-trojmiasto'>Trójmiasto</a> ·{' '}
        <a href='/refinansowanie-kredytu-hipotecznego-gdansk'>Gdańsk</a> · <a href='/refinansowanie-kredytu-hipotecznego-gdynia'>Gdynia</a> ·{' '}
        <a href='/refinansowanie-kredytu-hipotecznego-sopot'>Sopot</a>
      </p>
      <p className='np-foot-firm'>
        {COMPANY.name} · NIP {COMPANY.nip} · REGON {COMPANY.regon} · {COMPANY.address}
      </p>
      <p className='np-social'>
        {SOCIAL.map(([href, name, d]) => (
          <a key={name} href={href} target='_blank' rel='noopener' aria-label={name} title={name}>
            <svg viewBox='0 0 24 24' width={20} height={20} fill='none' stroke='currentColor' strokeWidth={1.8} strokeLinecap='round' strokeLinejoin='round' aria-hidden dangerouslySetInnerHTML={{ __html: d }} />
          </a>
        ))}
      </p>
    </footer>
  </section>
)

/* Pasek „Zadzwoń” na telefonie — pojawia się po zjechaniu z hero. */
const StickyCall = () => {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    // Chowamy pasek, gdy formularz jest na ekranie — nie zasłania przycisku wysyłki.
    const onScroll = () => {
      const form = document.getElementById('kontakt')?.getBoundingClientRect()
      const formVisible = form ? form.top < window.innerHeight && form.bottom > 0 : false
      setShown(window.scrollY > window.innerHeight * 0.9 && !formVisible)
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <AnimatePresence>
      {shown && (
        <m.a
          href={PHONE.href}
          className='lp-sticky'
          initial={{ y: '140%' }}
          animate={{ y: '0%' }}
          exit={{ y: '140%' }}
          transition={{ duration: 0.6, ease: EASE }}
        >
          <PhoneIcon size={18} strokeWidth={2.2} />
          <span>Zostaw telefon i sprawdź, ile zaoszczędzisz</span>
        </m.a>
      )}
    </AnimatePresence>
  )
}

/* ----------------------------- Wideo ----------------------------- */

const VIDEOS = [
  { src: '/video/hero.mp4', poster: '/video/hero.webp', label: 'Adam Dąbrówka: czy wiesz, że możesz płacić mniej za kredyt hipoteczny' },
  { src: '/video/refi.mp4', poster: '/video/refi.webp', label: 'Adam Dąbrówka: błąd, którym jest niewiedza, czym jest refinansowanie' }
]

/* Jedna karta filmu: przycisk Play, odtwarzanie dopiero po kliknięciu. */
const VideoCard = ({ video, active }: { video: (typeof VIDEOS)[number]; active: boolean }) => {
  const ref = useRef< HTMLVideoElement >(null)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!active) ref.current?.pause()
  }, [active])

  const play = () => {
    const node = ref.current

    if (!node) return
    node.muted = false
    node.controls = true
    node.play().catch(() => {})
  }

  return (
    <>
      <video ref={ref} src={video.src} poster={video.poster} width={540} height={960} playsInline preload='metadata'
        onPause={() => setPlaying(false)} onPlay={() => setPlaying(true)} aria-label={video.label} tabIndex={active ? 0 : -1} />
      <AnimatePresence>
        {!playing && active && (
          <m.button
            type='button'
            className='lp-video-play'
            aria-label='Odtwórz film'
            onClick={play}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.4 }}
            transition={{ duration: 0.45, ease: EASE }}
          >
            <svg viewBox='0 0 24 24' width='64' height='64' aria-hidden><path d='M7 5v14l12-7z' fill='currentColor' stroke='currentColor' strokeWidth='3' strokeLinejoin='round' /></svg>
          </m.button>
        )}
      </AnimatePresence>
    </>
  )
}

const VideoBlock = () => {
  const [front, setFront] = useState(0)
  const reduce = useReducedMotion()
  const titleRef = useRef< HTMLHeadingElement >(null)
  const titleIn = useInView(titleRef, { once: true, margin: '0px 0px -10% 0px' })
  const swap = () => setFront(current => (current + 1) % VIDEOS.length)

  const draw = (delay: number, duration: number) =>
    reduce ? { duration: 0 } : { delay, duration, ease: [0.65, 0, 0.35, 1] as const }

  return (
    <section className='lp-section lp-video'>
      <div className='lp-wrap'>
        <div className='lp-video-box'>
          <Rise className='lp-video-stack'>
            {VIDEOS.map((video, index) => {
              const isFront = index === front

              return (
                <m.div
                  key={video.src}
                  className='lp-video-card'
                  style={{ zIndex: isFront ? 2 : 1 }}
                  animate={isFront ? { x: 0, rotate: 0, scale: 1 } : { x: '7%', rotate: 4, scale: 0.92 }}
                  transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 220, damping: 26 }}
                  drag={isFront ? 'x' : false}
                  dragSnapToOrigin
                  dragElastic={0.35}
                  onDragEnd={(_, info) => {
                    if (Math.abs(info.offset.x) > 60) swap()
                  }}
                  aria-hidden={!isFront}
                >
                  <VideoCard video={video} active={isFront} />
                </m.div>
              )
            })}
            <button type='button' className='lp-video-next' onClick={swap} aria-label='Następny film'>
              <svg viewBox='0 0 24 24' width='20' height='20' fill='none' stroke='currentColor' strokeWidth='2.4' strokeLinecap='round' strokeLinejoin='round' aria-hidden><path d='M5 12h14M13 6l6 6-6 6' /></svg>
            </button>
            <p className='lp-video-count' aria-live='polite'>{front + 1} / {VIDEOS.length}</p>
          </Rise>

          <div className='lp-video-copy'>
            <h2 ref={titleRef} className='lp-video-title'>
              <span className='lp-mask'>
                <m.span className='lp-word' initial={{ y: '110%' }} animate={titleIn ? { y: '0%' } : undefined} transition={{ duration: 0.9, ease: EASE }}>
                  Co ty
                </m.span>
              </span>
              <span className='lp-mask is-accent'>
                <m.span className='lp-word' initial={{ y: '110%' }} animate={titleIn ? { y: '0%' } : undefined} transition={{ delay: 0.12, duration: 0.9, ease: EASE }}>
                  gadasz!?
                </m.span>
              </span>
            </h2>
            <svg className='lp-video-arrow' viewBox='0 0 200 260' fill='none' aria-hidden>
              <m.path
                d='M150 8 C 185 40, 150 70, 120 92 C 80 120, 150 150, 120 185 C 100 210, 60 225, 22 228'
                stroke='currentColor' strokeWidth='7' strokeLinecap='round'
                initial={{ pathLength: 0, opacity: 0 }} whileInView={{ pathLength: 1, opacity: 1 }} viewport={{ once: true, margin: '0px 0px -15% 0px' }}
                transition={{ ...draw(0.2, 0.9), opacity: { delay: reduce ? 0 : 0.2, duration: 0.01 } }}
              />
              <m.path
                d='M48 204 L20 228 L52 246'
                stroke='currentColor' strokeWidth='7' strokeLinecap='round' strokeLinejoin='round'
                initial={{ pathLength: 0, opacity: 0 }} whileInView={{ pathLength: 1, opacity: 1 }} viewport={{ once: true, margin: '0px 0px -15% 0px' }}
                transition={{ ...draw(1.1, 0.3), opacity: { delay: reduce ? 0 : 1.1, duration: 0.01 } }}
              />
            </svg>
          </div>
        </div>

        <Rise delay={0.15} className='lp-video-foot'>
          <p className='lp-video-lead'>Tak, rata Twojego kredytu może być niższa. W minutę wyjaśniam, jak to możliwe i od czego zacząć.</p>
          <CallButton />
        </Rise>
      </div>
    </section>
  )
}

/* Wejście z innej strony na /#kontakt: sekcja renderuje się po starcie Reacta i intro, więc przewijamy sami. */
const useHashScroll = () => {
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1))
    if (!id) return
    const timers = [400, 1600, 3200].map(ms => window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), ms))
    return () => timers.forEach(clearTimeout)
  }, [])
}

const Landing = () => {
  useHashScroll()
  return (
  <LazyMotion features={domMax}>
    <div className='lp'>
      <Ticker />
      <VideoBlock />
      <About />
      <Savings />
      <Facts />
      <Steps />
      <Reviews />
      <Faq />
      <Final />
      <StickyCall />
    </div>
  </LazyMotion>
  )
}

export default Landing
