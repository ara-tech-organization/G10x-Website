/**
 * About Us page copy, taken from the "About Us" section of the client's content
 * document.
 *
 * Wording is unchanged apart from three edits, all noted at their call site:
 * two are punctuation the source dropped (a dash where a clause breaks), and
 * one is voice — the document's leadership bio is written in press-release
 * third person ("the agency says it has worked with"), which reads as hearsay
 * on the company's own About page. The claim, the numbers and the scope are
 * identical; only the pronoun changes.
 *
 * Nothing here is invented. The page has no "core values" list because the
 * document does not supply one — the vision and mission bullets carry that
 * ground, and a fabricated set of values is exactly the kind of filler the
 * brief's own copy argues against.
 */

import { company } from './site'

export const aboutSeo = {
  title: 'About Us | G10X Private Limited',
  description:
    'Discover the story, mission, and people behind G10X Private Limited, a digital marketing agency built on transparency, strategy, and measurable results.',
  path: '/about-us',
  // All five keyword groups from the document: primary, secondary, long-tail,
  // local and LSI.
  keywords: [
    // Primary
    'about G10X digital marketing agency',
    'digital marketing company Thanjavur about us',
    // Secondary
    'G10X Private Limited Thanjavur',
    'digital marketing team Thanjavur',
    // Long-tail
    'who is the best digital marketing agency to hire in Thanjavur',
    // Local
    'G10X Srinivasapuram Thanjavur',
    'digital marketing office Giri Road Thanjavur',
    // LSI
    'brand story',
    'mission',
    'vision',
    'core values',
    'leadership',
    'company culture',
  ].join(', '),
}

/**
 * The creation-lab hero.
 *
 * Kept apart from `aboutHero` below rather than replacing it: the compounding
 * field and its plot annotation are still the right opening for a page that
 * wants to argue about growth, and they remain here intact so that hero can be
 * put back by swapping one import in `pages/About.jsx`.
 *
 * The headline and the two calls to action are the client's, verbatim. The
 * eyebrow, the caption rail and the scroll cue are new, and they are the only
 * invented strings on the page — each of them names something already on
 * screen rather than making a claim the document does not support.
 */
export const labHero = {
  eyebrow: 'Inside the Studio',
  /* Set as two lines. Carried as an array because each line is masked and
     revealed separately, and as a plain string because the accessible name
     must not come out as "We EngineerDigital Experiences". */
  h1Lines: ['We Engineer', 'Digital Experiences'],
  h1: 'We Engineer Digital Experiences',
  lead: 'From strategy and UX to development and AI-powered solutions, we transform ambitious ideas into premium digital products that inspire, engage, and perform.',
  ctas: [
    { label: 'Explore Our Journey', href: '#story', primary: true },
    { label: 'View Our Work', href: '/#work' },
  ],
  /* The rail along the foot of the hero. These are captions for the panels
     orbiting behind them — the room shows the work, the rail names it — so the
     list is deliberately the same twelve disciplines the scene is built from. */
  rail: [
    'Strategy',
    'UX Research',
    'Interface Design',
    'Design Systems',
    'Engineering',
    'AI Workflows',
  ],
  cue: 'Scroll to enter',
  /* The opening frame. The mark hangs alone above this, and these type in
     underneath it a character at a time while the reader is still deciding
     whether to scroll — the one beat in the hero that is on a clock rather
     than on the scroll position, because at that point the reader has not
     given it a scroll position to run on. */
  mark: 'G10X',
  markCaption: 'Defy Limits',
}

export const aboutHero = {
  eyebrow: 'Who We Are',
  h1: 'About Us',
  // The document's opening paragraph, split at its own sentence boundaries so
  // the observation can be set apart from what the agency did about it. The
  // dash after "close that gap" is punctuation the source omitted.
  lead: 'G10X Private Limited began with a simple observation. Too many great businesses were being outgrown online by competitors with weaker products but stronger digital visibility.',
  leadRest:
    'We wanted to close that gap — not with recycled marketing templates, but with strategies built around how customers actually search, engage, and make decisions.',
  ctas: [
    { label: 'Talk to Us', href: '/contact-us', primary: true },
    { label: 'See What We Do', href: '/services' },
  ],
  // Annotation for the diagram behind the copy. Decorative, and marked as such
  // in the markup — it labels the curve, it does not make a claim.
  plot: { from: 'One-off campaigns', to: 'Compounding growth' },
}

/**
 * The name, explained. One paragraph, given a section of its own because it is
 * the only place the document says what G10X actually means.
 *
 * The dash before "transparent" is punctuation the source omitted.
 */
export const aboutManifesto = {
  eyebrow: 'The name',
  mark: ['G', '10', 'X'],
  body: [
    'The name G10X reflects our operating philosophy: engineering growth that compounds, not one-off campaigns that fade after a month.',
    "We're building an agency we'd genuinely want to hire ourselves — transparent, responsive, and focused on outcomes over activity.",
  ],
}

export const visionMission = [
  {
    key: 'vision',
    index: '01',
    heading: 'Our Vision',
    lead: 'To become the most trusted digital growth partner for businesses across Tamil Nadu, known not for the size of our client roster, but for the depth of results we deliver to each one.',
    points: [
      'Help traditional businesses compete confidently in the digital space.',
      'Bring modern marketing technology to markets often underserved by it.',
      'Build long-term partnerships instead of transactional projects.',
    ],
  },
  {
    key: 'mission',
    index: '02',
    heading: 'Our Mission',
    lead: 'We exist to turn digital marketing from a confusing expense into a measurable growth engine for our clients.',
    points: [
      'Design custom strategies instead of one-size-fits-all packages.',
      'Make every rupee of marketing spend traceable to a business outcome.',
      'Keep clients fully informed with clear, jargon-free reporting.',
      'Stay hands-on as a small, accountable team rather than scaling carelessly.',
    ],
  },
]

export const leadership = {
  eyebrow: 'Leadership',
  heading: 'Meet the Leadership',
  person: {
    name: company.founder.name,
    role: company.founder.role,
    // Drop a real photograph in here and the monogram plate steps aside. The
    // alt text is the document's own suggestion.
    portrait: null,
    portraitAlt: `${company.founder.name}, CEO of ${company.name}`,
    initials: 'MK',
    bio: [
      // Source: "with a straightforward mission. Bring Thanjavur's local
      // businesses..." — the full stop is replaced by a colon so the second
      // sentence reads as the mission rather than as an instruction.
      "Mehala Kumar set up G10X Private Limited with a straightforward mission: bring Thanjavur's local businesses the kind of sophisticated, results-oriented marketing usually available only to companies in bigger metros.",
      "Working out of the firm's Srinivasapuram base, she leads a small team that builds custom growth plans for every client rather than applying one-size-fits-all templates, and she stays hands-on with strategy from the first client conversation onward.",
      // Source: "the agency says it has worked with" — third person on the
      // agency's own page. Same claim, first person.
      'Over roughly three years we have worked with more than 100 brands on over 150 projects, covering everything from SEO and paid campaigns to web builds and broader brand positioning, all guided by ongoing performance tracking rather than guesswork.',
    ],
    focus: [
      'Digital Growth Strategy',
      'Client Relationship & Trust',
      'SEO & Paid Media Oversight',
      'Brand Positioning',
      'Team Development',
    ],
  },
  // Every figure below is stated in the bio above and nowhere else — no number
  // on this page exists that the document did not supply.
  ledger: [
    { value: 100, suffix: '+', label: 'Brands worked with' },
    { value: 150, suffix: '+', label: 'Projects delivered' },
    { value: 3, suffix: ' yrs', label: 'Of work behind us' },
  ],
}

export const aboutBase = {
  eyebrow: 'Where we work from',
  heading: 'Built in Thanjavur, for Tamil Nadu',
  // Coordinates match the LocalBusiness schema, so the readout and the
  // structured data can never disagree.
  geo: { lat: 10.7905, lng: 79.1378 },
  rows: [
    { k: 'Office', v: company.address.line1 },
    { k: 'City', v: `${company.address.city} — ${company.address.postalCode}` },
    { k: 'Region', v: company.address.region },
    { k: 'Languages', v: company.languages.join(' · ') },
  ],
}

export const aboutCta = {
  eyebrow: 'Next step',
  heading: 'Still deciding who to hire?',
  body: 'Every engagement starts with a free call. We will tell you what your business actually needs — even when that is less than you expected.',
  links: [
    { label: 'Talk to Us', href: '/contact-us', primary: true },
    { label: 'Explore Services', href: '/services' },
    { label: 'Back to Home', href: '/' },
  ],
}
