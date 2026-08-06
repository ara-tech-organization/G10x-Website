import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Route, Routes, useLocation } from 'react-router-dom'
import { Home } from '@/pages/Home'
import { About } from '@/pages/About'
import { Services } from '@/pages/Services'
import { PageStub } from '@/pages/PageStub'
import { allRoutes } from '@/components/shared/content/navigation'
import {
  Header,
  Footer,
  Preloader,
  SeoHead,
  PageTransition,
  ThemeProvider,
  StageCanvas,
} from '@/components/layout'
import {
  CursorGlow,
  ScrollProgress,
} from '@/components/ui'
import { useLenis, scrollToTarget } from '@/components/shared/hooks/useLenis'

/** Routes with a real page behind them. Everything else falls to the stub. */
const BUILT = new Set(['/', '/about-us', '/services'])

export default function App() {
  const location = useLocation()
  const [booted, setBooted] = useState(false)

  // Smooth scroll starts only once the ignition sequence has handed over,
  // otherwise Lenis fights the preloader's scroll lock.
  useLenis({ enabled: booted })

  /**
   * Every route change starts at the top — unless the link named a section.
   *
   * `/#work` is a link from one page to a section of another, and there are
   * several across the site. Without the hash branch below they all landed at
   * the top of the destination and left the reader to find the section
   * themselves, which reads as a broken link rather than as a scroll.
   *
   * The frame's delay is not cosmetic: the destination page has not rendered
   * when this effect runs on the navigation, so the anchor does not exist yet.
   * One frame later it does, and Lenis takes it from there — falling back to
   * the top if the id turns out not to be on the page after all.
   */
  useEffect(() => {
    const jump = () => {
      window.__lenis?.scrollTo(0, { immediate: true })
      window.scrollTo(0, 0)
    }

    if (!location.hash) {
      jump()
      return undefined
    }

    const frame = requestAnimationFrame(() => {
      const el = document.querySelector(location.hash)
      if (el) scrollToTarget(el)
      else jump()
    })
    return () => cancelAnimationFrame(frame)
  }, [location.pathname, location.hash])

  return (
    <ThemeProvider>
      <SeoHead />

      {/* Skip link — first tab stop, visible only when focused. Painted in
          chalk-on-void rather than white-on-dark so it inverts with the theme
          and stays the highest-contrast thing on screen in both. */}
      <a
        href="#main"
        className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-4 focus-visible:left-4 focus-visible:z-[300] focus-visible:rounded-full focus-visible:bg-chalk focus-visible:px-5 focus-visible:py-3 focus-visible:text-sm focus-visible:font-semibold focus-visible:text-void"
      >
        Skip to main content
      </a>

      <Preloader onComplete={() => setBooted(true)} />

      {/* One WebGL scene for the whole visit, behind everything. Mounted here
          rather than inside a page so it survives route changes. */}
      <StageCanvas />

      <ScrollProgress />
      <CursorGlow />
      <Header />

      <main id="main" className="relative z-10">
        <AnimatePresence mode="wait" initial={false}>
          <PageTransition key={location.pathname}>
            {/* Routes are generated from the page structure in
                content/navigation.js, so the router, the header menu and the
                footer sitemap are all driven by one list and cannot drift.
                Pages that are built are listed explicitly; the rest resolve to
                a stub that names the page and offers a way through, rather than
                silently rendering Home under a URL that promises something
                else. `BUILT` keeps the stub filter and the routes above it from
                drifting apart when the next page lands. */}
            <Routes location={location}>
              <Route path="/" element={<Home />} />
              <Route path="/about-us" element={<About />} />
              <Route path="/services" element={<Services />} />
              {allRoutes
                .filter((r) => !BUILT.has(r.href))
                .map((r) => (
                  <Route
                    key={r.href}
                    path={r.href}
                    element={<PageStub title={r.title} label={r.label} />}
                  />
                ))}
              <Route
                path="*"
                element={<PageStub title="Page not found" label="404" />}
              />
            </Routes>
          </PageTransition>
        </AnimatePresence>
      </main>

      <Footer />
    </ThemeProvider>
  )
}
