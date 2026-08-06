import { Hero } from '@/components/home/Hero'
import { AboutSection } from '@/components/home/AboutSection'
import { Services } from '@/components/home/Services'
import { WhyUs } from '@/components/home/WhyUs'
import { Industries } from '@/components/home/Industries'
import { Process } from '@/components/home/Process'
import { Telemetry } from '@/components/home/Telemetry'
import { Toolstack } from '@/components/home/Toolstack'
import { Promises } from '@/components/home/Promises'
import { Work } from '@/components/home/Work'
import { Testimonials } from '@/components/home/Testimonials'
import { Pricing } from '@/components/home/Pricing'
import { Faq } from '@/components/home/Faq'
import { Contact } from '@/components/home/Contact'

/**
 * Home.
 *
 * The page is only a running order — every section owns its own layout and
 * lives in `components/home`, one file each, so a change to the sequence never
 * touches a section and a change to a section never touches the sequence.
 *
 * That order is the client document's Home content, resequenced into a
 * narrative arc rather than the order it happens to be written in:
 *
 *   who we are → what we do → why us → who we serve → how we work →
 *   what we can prove → what we use → what we promise → the work →
 *   what clients say → what it costs → answers → contact
 *
 * The "about" section here is the home page's introduction to the company, not
 * the About page — hence `AboutSection`, so the two never read as the same
 * thing at an import site.
 */
export function Home() {
  return (
    <>
      <Hero />
      <AboutSection />
      <Services />
      <WhyUs />
      <Industries />
      <Process />
      <Telemetry />
      <Toolstack />
      <Promises />
      <Work />
      <Testimonials />
      <Pricing />
      <Faq />
      <Contact />
    </>
  )
}
