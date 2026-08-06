import './CreationLabHero.css'
import { useEffect, useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { EASE, fadeUp, stagger, wordReveal } from '@/components/shared/motion'
import { labHero } from '@/components/shared/content/aboutPage'
import { Button } from '@/components/ui/Button'
import { ArrowGlyph } from '@/components/ui/ArrowGlyph'
import { LabCanvas } from '@/components/layout/LabCanvas'
import { setDarkSectionActive } from '@/components/shared/hooks/useDarkSection'

/**
 * The creation lab — the About page's hero.
 *
 * One screen tall, and built as a room rather than as a banner. The G10X mark
 * hangs in chrome and glass over a holographic platform, twelve interfaces the
 * studio actually produces orbit it at three depths, and the copy sits in the
 * clearing between them. Scrolling walks the camera in; the cursor turns the
 * room. The scene itself is in `components/three/CreationLab.jsx`.
 *
 * Three decisions carry the whole composition:
 *
 *   It is laid out as three rows — room, writing, rail — rather than as an
 *   overlay. The mark is aimed at the space the first row reserves and the copy
 *   takes exactly the height it needs, which is what makes the hero identical
 *   on a 390px phone and a 1920px desktop without a single fixed offset. An
 *   absolutely-positioned centre would have put the headline through the middle
 *   of the mark on one of the two.
 *
 *   It is dark on both themes. The room is lit from two sources and has fog in
 *   it; there is no light-ground version of that, only a different scene. So
 *   the section declares `data-theme="dark"` over itself — the mechanism the
 *   token file was written for — and every token underneath resolves to its
 *   dark value, copy included, whatever the visitor has chosen elsewhere.
 *
 *   Nothing here depends on WebGL. The ground, its pooled light, the vignette
 *   and the grain are all painted in CSS, and the scene is deferred to idle and
 *   never mounted at all under `prefers-reduced-motion`. What is left when the
 *   scene is absent is still a finished hero rather than a hole.
 */
export function CreationLabHero() {
  const heroRef = useRef(null)
  useDarkHeaderWhile(heroRef)

  const reduceMotion = useReducedMotion()

  /**
   * The hand-over.
   *
   * The scene's camera flies forward into the platform's light as the hero
   * scrolls; these three transforms are the DOM's half of that same shot, and
   * they are what turn a hero scrolling away into the site opening.
   *
   *   The copy releases first and fast. It has to be gone before the flight
   *   accelerates — type still sitting over the frame while the room rushes
   *   past it is the single thing that would break the illusion.
   *
   *   The light then takes the frame. Not a white flash, which on a dark
   *   premium ground reads as a fault: it is the platform's own glow, in the
   *   mark's own colours, growing until it is all there is. The scene is
   *   flying *into* that light, so the overlay and the geometry are describing
   *   the same event from two sides.
   *
   * Driven by `useScroll`/`useTransform` rather than by the frame loop — these
   * are composited transforms on three elements, and running them off the
   * scroll position directly means they cost nothing per frame and stay in
   * lockstep with the scene, which reads the very same progress.
   */
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })
  /* Every window here is set against one hard constraint: the hero is exactly
     one screen tall, so its whole scroll range is one screen, and by the time
     progress reaches 0.6 more than half of it is already above the fold. A
     flight staged across 0→1 would therefore play out almost entirely off
     screen. Everything is consequently pulled forward — the copy is gone by a
     quarter, the light has taken the frame by two thirds, and nothing
     important happens after that. */
  /* Every range below is carried out to 1 with a repeated final value, and that
     is not padding. A two-stop `useTransform` here does not hold its endpoint
     past the end of its input range — it reflects, so a copy block scheduled to
     be gone by 0.26 came back to 46% by 0.6 and the light that had taken the
     frame receded again on the way out. Measured, not assumed: opacity ran
     1 → 0 → 0.12 → 0.26 → 0.46 across the scroll. Naming the value at 1
     explicitly makes the plateau part of the curve rather than a property of
     the interpolator. */
  const copyOpacity = useTransform(scrollYProgress, [0, 0.26, 1], [1, 0, 0])
  const copyScale = useTransform(scrollYProgress, [0, 0.26, 1], [1, 0.93, 0.93])
  // The rail goes a beat after the copy: it is the last piece of the page's
  // furniture still in the frame, so letting it linger is what makes the copy's
  // exit read as staged rather than as a single fade.
  const railOpacity = useTransform(scrollYProgress, [0.06, 0.32, 1], [1, 0, 0])
  const lightOpacity = useTransform(scrollYProgress, [0.3, 0.62, 1], [0, 1, 1])
  const lightScale = useTransform(scrollYProgress, [0.3, 0.62, 1], [0.35, 2.4, 2.4])

  return (
    <section
      id="top"
      ref={heroRef}
      data-theme="dark"
      aria-labelledby="lab-h1"
      // `grid-rows-[minmax(…,1fr)_auto_auto]` is the entire layout. The writing
      // and the rail take what they need and the room gets the remainder, so
      // the mark can never be squeezed out of the first screen nor push the
      // copy past it. The floor on the first row is what stops a 320×640 phone
      // from collapsing the room to nothing, and it is also what holds the copy
      // clear of the mark, which is aimed at that band.
      //
      // `grid-cols-[minmax(0,1fr)]` is not decoration. A grid's implicit column
      // is an `auto` track, and an `auto` track may not be sized below the
      // min-content of what it holds — so the horizontally-scrolling rail in
      // row 3 sized the column to its full 681px on a 390px phone and pushed
      // every line of copy off the right edge. `minmax(0, …)` gives the track
      // permission to be narrower than its contents, which is what lets the
      // rail scroll instead of the page.
      //
      // `100svh` rather than `100vh`: on iOS the large viewport unit is the
      // height *without* the browser chrome, so a `100vh` hero is cropped by
      // about 90px on arrival — on this one that is the platform and the rail.
      className="g-lab-ground g-noise relative isolate grid min-h-[100svh] grid-cols-[minmax(0,1fr)] grid-rows-[minmax(12.5rem,1fr)_auto_auto] overflow-hidden text-chalk"
    >
      <LabCanvas
        target={heroRef}
        className="pointer-events-none absolute inset-0 -z-10"
      />

      {/* Legibility, and the only thing between the copy and the room.
          Bottom-weighted rather than a flat wash: the panels are dimmed toward
          the centre of the frame by the scene itself, so all this has to do is
          settle the lower third where the beam lands. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(4,6,15,0.5)_0%,transparent_24%,transparent_46%,rgba(4,6,15,0.58)_76%,rgba(4,6,15,0.74)_100%)]"
      />

      {/* Vignette. Drops the corners so the eye is held in the middle of the
          room — the same job a lens does, and the reason the far panels read as
          being deeper rather than merely smaller. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(78%_66%_at_50%_46%,transparent_38%,rgba(2,3,10,0.5)_86%,rgba(2,3,10,0.8)_100%)]"
      />

      {/* The light the flight ends in. Above the scene and above the copy, but
          below nothing else — it is the last thing the hero shows.
          `will-change` is load-bearing here: this is a very large, very soft
          gradient being scaled, and without its own layer it repaints the
          whole hero on every scroll tick. */}
      {!reduceMotion && (
        <motion.div
          aria-hidden="true"
          style={{ opacity: lightOpacity, scale: lightScale }}
          className="pointer-events-none absolute inset-0 z-20 origin-[50%_78%] will-change-[opacity,transform] bg-[radial-gradient(50%_50%_at_50%_78%,rgba(255,157,132,0.95)_0%,rgba(240,101,90,0.7)_26%,rgba(223,74,148,0.4)_50%,rgba(124,47,244,0.14)_74%,transparent_100%)]"
        />
      )}

      {/* ---- Row 1: the room -------------------------------------------- */}
      {/* Deliberately empty. The mark is aimed at this band, and the one thing
          a hero like this must never do is put type where the light is. */}
      <div aria-hidden="true" />

      {/* ---- Row 2: the writing ------------------------------------------ */}
      <motion.div
        style={reduceMotion ? undefined : { opacity: copyOpacity, scale: copyScale }}
        className="relative z-10 mx-auto w-full max-w-[86rem] px-6 will-change-[opacity,transform] md:px-10 lg:px-14"
      >
        <motion.div
          initial="hidden"
          animate="show"
          variants={stagger(0.09, 0.35)}
          className="mx-auto max-w-[52rem] text-center"
        >
          <motion.span
            variants={fadeUp}
            className="g-label inline-flex items-center gap-3 text-accent"
          >
            <ArrowGlyph className="size-3" />
            {labHero.eyebrow}
          </motion.span>

          {/* Each line is masked by its own overflow box so the words rise out
              of the baseline rather than fading in on the spot. They are
              separate block elements, which means there is no whitespace text
              node between them and the accessible name would come out as "We
              EngineerDigital Experiences" — so the visual pair is hidden and
              the real string carried alongside it. */}
          <h1
            id="lab-h1"
            className="mt-6 text-[clamp(2.25rem,5.6vw,5rem)] leading-[1.02] font-extrabold tracking-[-0.045em] text-balance sm:leading-[0.98] lg:leading-[0.94]"
          >
            <span className="sr-only">{labHero.h1}</span>
            {labHero.h1Lines.map((lineText, i) => (
              <span
                key={lineText}
                aria-hidden="true"
                className="block overflow-hidden pb-[0.06em]"
              >
                <motion.span
                  variants={wordReveal}
                  // The second line takes the ramp. Running it across both
                  // would have spent the white end on "We" — the two words the
                  // reader needs least — and left the phrase that names the
                  // work in the blue.
                  className={i === 1 ? 'g-gradient-text block' : 'block'}
                >
                  {lineText}
                </motion.span>
              </span>
            ))}
          </h1>

          {/* Hairline drawn out from under the headline once the words have
              landed. Centred, because the whole column is. */}
          <motion.span
            aria-hidden="true"
            variants={{
              hidden: { scaleX: 0 },
              show: {
                scaleX: 1,
                transition: { duration: 1.4, ease: EASE.expo, delay: 0.3 },
              },
            }}
            className="mx-auto mt-7 block h-px w-full max-w-[26rem] bg-[linear-gradient(90deg,transparent,var(--color-brand-purple)_24%,var(--color-brand-pink)_54%,var(--color-brand-coral)_78%,transparent)]"
          />

          <motion.p
            variants={fadeUp}
            className="mx-auto mt-7 max-w-[44rem] text-lead leading-relaxed font-medium text-balance text-mist"
          >
            {labHero.lead}
          </motion.p>

          <motion.div
            variants={fadeUp}
            className="mt-9 flex flex-wrap items-center justify-center gap-3"
          >
            {labHero.ctas.map((cta) => (
              <Button
                key={cta.label}
                href={cta.href}
                size="md"
                variant={cta.primary ? 'primary' : 'outline'}
              >
                {cta.label}
              </Button>
            ))}
          </motion.div>
        </motion.div>
      </motion.div>

      {/* ---- Row 3: the rail --------------------------------------------- */}
      <Rail
        reduceMotion={reduceMotion}
        style={reduceMotion ? undefined : { opacity: railOpacity }}
      />
    </section>
  )
}

/**
 * The caption rail along the foot of the room.
 *
 * It names what is orbiting overhead, which is the one thing the scene cannot
 * say for itself — a reader who never looks up from the copy still leaves
 * knowing the six disciplines. It makes no claim of its own beyond the list, so
 * the rule and the cue beside it are hidden from assistive technology rather
 * than read out as stray fragments.
 */
function Rail({ reduceMotion, style }) {
  return (
    <motion.div style={style} className="relative z-10 will-change-[opacity]">
      <div className="mx-auto w-full max-w-[86rem] px-6 pb-8 md:px-10 lg:px-14 lg:pb-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.1, ease: EASE.expo, delay: 1.15 }}
          className="flex flex-col gap-4"
        >
          <span
            aria-hidden="true"
            className="block h-px w-full bg-[linear-gradient(90deg,transparent,rgba(229,176,98,0.34)_22%,rgba(157,186,255,0.28)_78%,transparent)]"
          />

          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            {/* Scrolls rather than wraps below `sm`: six labels at label
                tracking are wider than a 320px gutter allows, and a wrapped
                rail is two ragged rows where a scrolled one is still a rail.
                The edge fade is what tells the reader there is more. */}
            <ul className="max-sm:g-edge-fade-x flex min-w-0 flex-1 items-center gap-x-5 gap-y-2 overflow-x-auto text-[0.625rem] tracking-[0.2em] [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:text-[0.6875rem] sm:tracking-[0.3em] [&::-webkit-scrollbar]:hidden">
              {labHero.rail.map((item, i) => (
                <li
                  key={item}
                  className="g-label flex shrink-0 items-center gap-5 text-[inherit] tracking-[inherit] text-dim"
                >
                  {i > 0 && (
                    <span
                      aria-hidden="true"
                      className="size-[3px] rounded-full bg-brand-pink/55"
                    />
                  )}
                  {item}
                </li>
              ))}
            </ul>

            <ScrollCue reduceMotion={reduceMotion} />
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}

/**
 * The cue.
 *
 * A line that falls, pauses and falls again inside its own clipped track. The
 * gap between repeats is the point — a cue that runs continuously reads as a
 * loading bar, and one that runs once is missed. Held still, and left as a
 * plain rule, under `prefers-reduced-motion`.
 */
function ScrollCue({ reduceMotion }) {
  return (
    <div
      aria-hidden="true"
      className="hidden shrink-0 items-center gap-3 sm:flex"
    >
      <span className="g-label text-[0.625rem] tracking-[0.3em] text-dim">
        {labHero.cue}
      </span>
      <span className="relative block h-8 w-px overflow-hidden bg-ink/12">
        {!reduceMotion && (
          <motion.span
            className="absolute inset-x-0 top-0 block h-3 bg-[linear-gradient(180deg,transparent,var(--color-brand-coral))]"
            animate={{ y: ['-100%', '320%'] }}
            transition={{
              duration: 1.9,
              ease: EASE.expo,
              repeat: Infinity,
              repeatDelay: 0.7,
            }}
          />
        )}
      </span>
    </div>
  )
}

/**
 * Keep the fixed header readable over the dark room.
 *
 * The header lives outside this section, so it does not inherit the dark
 * subtree the hero declares — and on the light theme its navy nav and navy
 * wordmark would sit on near-black, because at rest the bar has no ground of
 * its own. So the hero reports that it is the thing underneath the bar, and
 * the header draws itself accordingly for exactly as long as that is true.
 *
 * The observer watches only the top sliver of the hero rather than the whole
 * section: the handover has to happen when the hero stops being what is behind
 * the bar, which is when its bottom edge passes under it — not when its last
 * pixel leaves the viewport, a screen's height later.
 */
function useDarkHeaderWhile(ref) {
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined

    const io = new IntersectionObserver(
      ([entry]) => setDarkSectionActive(entry.isIntersecting),
      { rootMargin: '0px 0px -92% 0px' },
    )
    io.observe(el)

    return () => {
      io.disconnect()
      // Leaving the route while the hero is still on screen would otherwise
      // strand the header in its dark state on the page after it.
      setDarkSectionActive(false)
    }
  }, [ref])
}
