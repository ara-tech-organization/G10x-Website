import './CreationLabHero.css'
import { useEffect, useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { labHero } from '@/components/shared/content/aboutPage'
import { Button } from '@/components/ui/Button'
import { ArrowGlyph } from '@/components/ui/ArrowGlyph'
import { LabCanvas } from '@/components/layout/LabCanvas'
import { setDarkSectionActive } from '@/components/shared/hooks/useDarkSection'

/**
 * The creation lab — the About page's hero.
 *
 * Built as a room rather than a banner, and staged as a shot rather than a
 * layout. The G10X mark opens filling the frame, alone; scrolling pushes it
 * back into the room until it is suspended at its resting size below the
 * header, and the writing assembles a word at a time as it goes. The interfaces
 * this studio produces orbit it at three depths, and the last of the scroll
 * flies the camera forward between them. The scene itself is in
 * `components/shared/three/CreationLab.jsx`.
 *
 * Four decisions carry the whole thing:
 *
 *   The section is taller than the screen and its contents are pinned to it.
 *   That is the only reason the sequence exists: the opening alone — mark
 *   retreating, room resolving, four words arriving in turn — needs more scroll
 *   than one viewport can supply, and compressing it into 100vh turned every
 *   beat into a flicker. The extra height buys the shot its time back, and
 *   `position: sticky` means it costs no scroll-jacking to do it.
 *
 *   Every beat is scroll-driven, not timed. Nothing here animates on a clock,
 *   so a reader who scrolls slowly gets a slow shot and one who flicks past
 *   gets a fast one, and neither ever sees a half-finished state.
 *
 *   It is dark on both themes. The room is lit from two sources and has fog in
 *   it; there is no light-ground version of that, only a different scene. So
 *   the section declares `data-theme="dark"` over itself — the mechanism the
 *   token file was written for — and every token underneath resolves to its
 *   dark value, copy included, whatever the visitor has chosen elsewhere.
 *
 *   Nothing depends on WebGL. The ground, its pooled light, the vignette and
 *   the grain are painted in CSS, and the scene is deferred to idle and never
 *   mounted at all under `prefers-reduced-motion` — where the copy is simply
 *   present from the start rather than assembling.
 */

/**
 * The shot, as a list of cues.
 *
 * Every number in the hero's choreography is here rather than scattered over
 * the file, because the only thing that actually matters about them is their
 * order relative to one another. They are fractions of the pinned scroll range,
 * which is 120svh — a little over one screen.
 */
const CUE = {
  /** The mark travels from filling the frame to its resting place. */
  markSettle: [0.02, 0.3],
  /** The room resolves behind it, a beat later so the mark is never crowded. */
  roomReveal: [0.06, 0.34],
  /** The first word lands here; each subsequent word follows by `wordStep`. */
  firstWord: 0.16,
  wordSpan: 0.13,
  wordStep: 0.055,
  /** Then the supporting copy, in the order it is read. */
  lead: [0.4, 0.5],
  ctas: [0.46, 0.56],
  rail: [0.5, 0.6],
  /** Everything holds, and is simply looked at, from here. */
  release: [0.74, 0.86],
}

export function CreationLabHero() {
  const heroRef = useRef(null)
  const stickyRef = useRef(null)
  useDarkHeaderWhile(stickyRef)

  const reduceMotion = useReducedMotion()

  /**
   * `['start start', 'end end']` — not `'end start'`.
   *
   * The pinned frame is released when the section's bottom edge reaches the
   * bottom of the viewport, so that, and not the section leaving entirely, is
   * where progress has to reach 1. With the usual `'end start'` the last third
   * of the choreography would have been scheduled for scroll positions at which
   * the frame had already unpinned and was travelling away up the page.
   */
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end end'],
  })

  /* Ranges are written out to 1 with a repeated final value. A two-stop
     `useTransform` does not hold its endpoint past the end of its input range —
     it reflects, so copy scheduled to be gone by 0.86 came back to 46% before
     the hero left. Measured, not assumed. Naming the value at 1 makes the
     plateau part of the curve rather than a property of the interpolator. */
  const copyOpacity = useTransform(scrollYProgress, [...CUE.release, 1], [1, 0, 0])
  const copyScale = useTransform(scrollYProgress, [...CUE.release, 1], [1, 0.93, 0.93])

  /* Under reduced motion there is no shot: the scene never mounts, so there is
     nothing for the copy to be choreographed against. It is simply there. */
  const staged = !reduceMotion

  return (
    <section
      id="top"
      ref={heroRef}
      // Taller than the screen, so the pinned frame inside it has scroll to
      // spend. 220svh gives 120svh of pinned range — enough for the mark to
      // retreat, the room to resolve, four words to arrive and the camera to
      // fly out, without any of them stepping on the next.
      className="relative h-[220svh]"
    >
      <div
        ref={stickyRef}
        data-theme="dark"
        aria-labelledby="lab-h1"
        // `grid-rows-[minmax(…,1fr)_auto_auto]` is the layout inside the frame.
        // The writing and the rail take what they need and the room gets the
        // remainder, so the mark can never be squeezed out nor push the copy
        // past the fold. The floor on the first row is what stops a 320×640
        // phone from collapsing the room to nothing, and it is also what holds
        // the copy clear of the mark, which is aimed at that band.
        //
        // `grid-cols-[minmax(0,1fr)]` is not decoration. A grid's implicit
        // column is an `auto` track, and an `auto` track may not be sized below
        // the min-content of what it holds — so the horizontally-scrolling rail
        // in row 3 sized the column to its full 681px on a 390px phone and
        // pushed every line of copy off the right edge. `minmax(0, …)` gives
        // the track permission to be narrower than its contents, which is what
        // lets the rail scroll instead of the page.
        //
        // `100svh` rather than `100vh`: on iOS the large viewport unit is the
        // height *without* the browser chrome, so a `100vh` frame is cropped by
        // about 90px on arrival — here that is the platform and the rail.
        className="g-lab-ground g-noise sticky top-0 grid h-[100svh] grid-cols-[minmax(0,1fr)] grid-rows-[minmax(12.5rem,1fr)_auto_auto] items-center overflow-hidden text-chalk"
      >
        <LabCanvas
          target={heroRef}
          className="pointer-events-none absolute inset-0 -z-10"
        />

        {/* Legibility, and the only thing between the copy and the room.
            Bottom-weighted rather than a flat wash: the panels are dimmed
            toward the centre of the frame by the scene itself, so all this has
            to do is settle the lower third where the beam lands. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(4,6,15,0.5)_0%,transparent_24%,transparent_46%,rgba(4,6,15,0.58)_76%,rgba(4,6,15,0.74)_100%)]"
        />

        {/* Vignette. Drops the corners so the eye is held in the middle of the
            room — the same job a lens does, and the reason the far panels read
            as being deeper rather than merely smaller. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(78%_66%_at_50%_46%,transparent_38%,rgba(2,3,10,0.5)_86%,rgba(2,3,10,0.8)_100%)]"
        />

        {/* The opening title, typed under the mark. Positioned rather than
            placed in the grid, because it has to sit directly beneath the
            arrow — which is aimed at row 1 — and because it must be able to
            leave without the layout it left behind shifting by a pixel. */}
        <TypedMark progress={scrollYProgress} staged={staged} />

        {/* ---- Row 1: the room ------------------------------------------- */}
        {/* Deliberately empty. The mark is aimed at this band, and the one
            thing a hero like this must never do is put type where the light
            is. */}
        <div aria-hidden="true" />

        {/* ---- Row 2: the writing ---------------------------------------- */}
        <motion.div
          style={staged ? { opacity: copyOpacity, scale: copyScale } : undefined}
          className="relative z-10 mx-auto w-full max-w-[86rem] px-6 will-change-[opacity,transform] md:px-10 lg:px-14"
        >
          <div className="mx-auto max-w-[52rem] text-center">
            <Cue progress={scrollYProgress} at={CUE.firstWord - 0.06} staged={staged}>
              <span className="g-label inline-flex items-center gap-3 text-accent">
                <ArrowGlyph className="size-3" />
                {labHero.eyebrow}
              </span>
            </Cue>

            {/* The words arrive one at a time, each masked by its own overflow
                box so it rises out of the baseline rather than fading in on the
                spot. They are separate elements, which means there is no
                whitespace text node between them and the accessible name would
                come out as "WeEngineerDigitalExperiences" — so the visual set
                is hidden and the real string carried alongside it. */}
            <h1
              id="lab-h1"
              className="mt-6 text-[clamp(2.25rem,5.6vw,5rem)] leading-[1.02] font-extrabold tracking-[-0.045em] text-balance sm:leading-[0.98] lg:leading-[0.94]"
            >
              <span className="sr-only">{labHero.h1}</span>
              {labHero.h1Lines.map((lineText, lineIndex) => (
                <span key={lineText} aria-hidden="true" className="block">
                  {lineText.split(' ').map((word, wordIndex) => (
                    <Word
                      key={word}
                      progress={scrollYProgress}
                      staged={staged}
                      // Words are numbered across the whole headline, not per
                      // line, so the cadence carries over the line break
                      // instead of restarting at it.
                      index={lineIndex * 2 + wordIndex}
                      // The second line takes the ramp. Running it across both
                      // would have spent the white end on "We" — the two words
                      // the reader needs least — and left the phrase that names
                      // the work in the purple.
                      accent={lineIndex === 1}
                    >
                      {word}
                    </Word>
                  ))}
                </span>
              ))}
            </h1>

            <Cue progress={scrollYProgress} at={CUE.lead[0] - 0.03} staged={staged}>
              {/* Hairline under the headline, drawn once the words have landed. */}
              <span
                aria-hidden="true"
                className="mx-auto mt-7 block h-px w-full max-w-[26rem] bg-[linear-gradient(90deg,transparent,var(--color-brand-purple)_24%,var(--color-brand-pink)_54%,var(--color-brand-coral)_78%,transparent)]"
              />
            </Cue>

            <Cue progress={scrollYProgress} at={CUE.lead[0]} staged={staged}>
              <p className="mx-auto mt-7 max-w-[44rem] text-lead leading-relaxed font-medium text-balance text-mist">
                {labHero.lead}
              </p>
            </Cue>

            <Cue progress={scrollYProgress} at={CUE.ctas[0]} staged={staged}>
              <span className="mt-9 flex flex-wrap items-center justify-center gap-3">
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
              </span>
            </Cue>
          </div>
        </motion.div>

        {/* ---- Row 3: the rail ------------------------------------------- */}
        <Rail
          progress={scrollYProgress}
          staged={staged}
          reduceMotion={reduceMotion}
        />
      </div>
    </section>
  )
}

/**
 * The opening title — "G10X", typed.
 *
 * This is the only thing in the hero that runs on a clock instead of on the
 * scroll position, and it has to be: it plays in the opening frame, where the
 * reader has not yet supplied a scroll position for anything to run on. It is
 * what gives the first screen something to do besides a turning arrow.
 *
 * Typed rather than faded. Each character is switched on in one frame — a
 * character that eases in reads as a fade applied per letter, where the whole
 * point is that a machine is setting them one at a time. The caret is the other
 * half of that: it blinks on a rhythm of its own, so the line reads as being
 * written rather than as being revealed.
 *
 * It leaves before the headline arrives, on scroll, so the two never share the
 * frame — the mark's name and the sentence about the work are two different
 * statements and stacking them would have made one a subtitle of the other.
 */
function TypedMark({ progress, staged }) {
  const opacity = useTransform(progress, [0, CUE.firstWord * 0.8, 1], [1, 0, 0])
  const y = useTransform(progress, [0, CUE.firstWord * 0.8, 1], [0, -34, -34])

  return (
    <motion.div
      aria-hidden="true"
      style={staged ? { opacity, y } : undefined}
      // `top-[46%]` puts it just under the arrow, which the rig aims at the
      // upper third. Centred by translation rather than by flex, so it cannot
      // interact with the grid rows it is layered over.
      className="pointer-events-none absolute inset-x-0 top-[46%] z-10 flex flex-col items-center will-change-[opacity,transform]"
    >
      <motion.div
        initial="hidden"
        animate="show"
        // Nothing starts until the scene has had a moment to fade up — the
        // title typing itself over an empty frame reads as a loading state.
        variants={{ show: { transition: { staggerChildren: 0.14, delayChildren: 1.2 } } }}
        className="flex items-baseline"
      >
        {labHero.mark.split('').map((char, i) => (
          <motion.span
            key={`${char}-${i}`}
            variants={{
              hidden: { opacity: 0 },
              // One frame, not a transition. This is a key being pressed.
              show: { opacity: 1, transition: { duration: 0.001 } },
            }}
            className="g-gradient-text block text-[clamp(2.5rem,6vw,4.5rem)] leading-none font-black tracking-[-0.03em]"
          >
            {char}
          </motion.span>
        ))}

        {/* The caret. Sized to the type rather than to a pixel value, so it
            stays proportionate across the whole clamp range. */}
        <motion.span
          animate={{ opacity: [1, 1, 0, 0] }}
          transition={{ duration: 1.1, times: [0, 0.5, 0.5, 1], repeat: Infinity }}
          className="ml-[0.12em] block h-[0.86em] w-[0.07em] self-center bg-brand-coral"
        />
      </motion.div>

      <motion.span
        variants={{
          hidden: { opacity: 0 },
          show: { opacity: 1, transition: { duration: 0.9, delay: 1.95 } },
        }}
        initial="hidden"
        animate="show"
        className="g-label mt-4 text-[0.625rem] tracking-[0.42em] text-dim"
      >
        {labHero.markCaption}
      </motion.span>
    </motion.div>
  )
}

/**
 * One word of the headline, arriving on its own cue.
 *
 * Rendered `inline-block` inside its own clipping box so it can be translated
 * without the line reflowing, and given a real trailing space rather than a
 * margin — a margin would have been the tidier choice and would also have set
 * the word spacing independently of the type size, which at a `clamp()`
 * headline means the gaps grow wrong.
 */
function Word({ children, progress, index, accent, staged }) {
  const start = CUE.firstWord + index * CUE.wordStep
  const end = start + CUE.wordSpan
  const opacity = useTransform(progress, [start, end, 1], [0, 1, 1])
  const y = useTransform(progress, [start, end, 1], ['115%', '0%', '0%'])

  return (
    <span className="inline-block overflow-hidden pb-[0.06em] align-bottom">
      <motion.span
        style={staged ? { opacity, y } : undefined}
        className={accent ? 'g-gradient-text inline-block' : 'inline-block'}
      >
        {children}
      </motion.span>
      {/* The space between words. Inside the clip box it would be clipped; on
          the outside it keeps its natural width at every step of the scale. */}
      <span className="sr-only"> </span>
      <span aria-hidden="true">&nbsp;</span>
    </span>
  )
}

/**
 * A block that arrives on a cue.
 *
 * A component rather than a hook call at each site, because the number of cues
 * differs between the staged and reduced-motion paths and hooks may not be
 * called conditionally. Here the branch is on which element gets rendered, not
 * on which hooks run.
 */
function Cue({ children, progress, at, staged, span = 0.1 }) {
  const opacity = useTransform(progress, [at, at + span, 1], [0, 1, 1])
  const y = useTransform(progress, [at, at + span, 1], [26, 0, 0])

  return (
    <motion.span
      style={staged ? { opacity, y } : undefined}
      className="block will-change-[opacity,transform]"
    >
      {children}
    </motion.span>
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
function Rail({ progress, staged, reduceMotion }) {
  const opacity = useTransform(
    progress,
    [CUE.rail[0], CUE.rail[1], CUE.release[0], CUE.release[1], 1],
    [0, 1, 1, 0, 0],
  )

  return (
    <motion.div
      style={staged ? { opacity } : undefined}
      className="relative z-10 will-change-[opacity]"
    >
      <div className="mx-auto w-full max-w-[86rem] px-6 pb-8 md:px-10 lg:px-14 lg:pb-10">
        <div className="flex flex-col gap-4">
          <span
            aria-hidden="true"
            className="block h-px w-full bg-[linear-gradient(90deg,transparent,rgba(240,101,90,0.34)_22%,rgba(124,47,244,0.3)_78%,transparent)]"
          />

          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            {/* Scrolls rather than wraps below `sm`: six labels at label
                tracking are wider than a 320px gutter allows, and a wrapped
                rail is two ragged rows where a scrolled one is still a rail.

                The mask is written out rather than reusing `.g-edge-fade-x`,
                because it has to be switched off from `sm` and that class is a
                plain rule in the utilities layer — Tailwind variants only apply
                to registered utilities, so `sm:` on it silently does nothing
                and the fade stayed on at every width, eating the S of
                "Strategy" on desktop where the rail does not scroll at all.

                It fades on the right only. A symmetrical fade is the reflex,
                and it is wrong here: the rail opens at scroll position zero, so
                there is nothing hidden on the left and a soft left edge reads
                as a clipped word rather than as an affordance. */}
            <ul className="flex min-w-0 flex-1 items-center gap-x-5 gap-y-2 overflow-x-auto text-[0.625rem] tracking-[0.2em] [mask-image:linear-gradient(90deg,#000_0%,#000_86%,transparent_100%)] [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:text-[0.6875rem] sm:tracking-[0.3em] sm:[mask-image:none] [&::-webkit-scrollbar]:hidden">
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
        </div>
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
              ease: [0.16, 1, 0.3, 1],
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
 * its own. So the hero reports that it is the thing underneath the bar, and the
 * header draws itself accordingly for exactly as long as that is true.
 *
 * It watches the pinned frame rather than the section: the section is two and a
 * bit screens tall and its last screen is empty scroll, so observing it would
 * have kept the bar dark long after the room had gone.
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
