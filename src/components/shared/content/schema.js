/**
 * Structured data. Types and values follow the "Schema Markup" instruction in
 * the client content document: Organization, LocalBusiness (NAP + geo),
 * WebSite (SearchAction) and FAQPage.
 */
import { company, seo, faq, services } from './site'

const ADDRESS = {
  '@type': 'PostalAddress',
  streetAddress: company.address.line1,
  addressLocality: company.address.city,
  addressRegion: company.address.region,
  postalCode: company.address.postalCode,
  addressCountry: company.address.country,
}

export const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  // Stable identity. Page-scoped graphs (the About page's Person node) point at
  // this `@id` rather than restating the organisation, so a crawler reads one
  // company with an employee instead of two companies with the same name.
  '@id': `${company.url}#organization`,
  name: company.name,
  alternateName: company.short,
  url: company.url,
  logo: `${company.url}assets/g10x-logo.png`,
  description:
    'G10X Private Limited is a digital marketing agency based in Thanjavur, Tamil Nadu, offering SEO, social media marketing, search engine marketing, branding, video editing, and website & app development services.',
  foundingDate: company.founded,
  founder: {
    '@type': 'Person',
    name: company.founder.name,
    jobTitle: company.founder.role,
  },
  address: ADDRESS,
  contactPoint: [
    {
      '@type': 'ContactPoint',
      telephone: '+91-92807-01655',
      contactType: 'customer service',
      areaServed: 'IN',
      availableLanguage: company.languages,
    },
  ],
}

export const localBusinessSchema = {
  '@context': 'https://schema.org',
  '@type': 'LocalBusiness',
  '@id': `${company.url}#localbusiness`,
  name: company.name,
  image: `${company.url}assets/g10x-logo.png`,
  url: company.url,
  telephone: '+91-92807-01655',
  email: company.email,
  priceRange: '₹₹',
  address: ADDRESS,
  geo: {
    '@type': 'GeoCoordinates',
    // Srinivasapuram, Thanjavur (613009)
    latitude: 10.7905,
    longitude: 79.1378,
  },
  areaServed: [
    { '@type': 'City', name: 'Thanjavur' },
    { '@type': 'AdministrativeArea', name: 'Tamil Nadu' },
  ],
  hasOfferCatalog: {
    '@type': 'OfferCatalog',
    name: 'Digital Marketing & Development Services',
    itemListElement: services.items.map((s) => ({
      '@type': 'Offer',
      itemOffered: { '@type': 'Service', name: s.title, description: s.body },
    })),
  },
}

export const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: company.name,
  url: company.url,
  description: seo.description,
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: `${company.url}search?q={search_term_string}`,
    },
    'query-input': 'required name=search_term_string',
  },
}

export const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faq.items.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: { '@type': 'Answer', text: item.a },
  })),
}

export const breadcrumbSchema = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: company.url },
  ],
}

/**
 * Entities that describe the *home page* specifically rather than the site.
 *
 * FAQPage is the important one: Google's structured-data policy is that the
 * questions must be visibly on the page carrying the markup. The FAQ section
 * lives on Home, so emitting this on /about-us or /services would be markup for
 * content that is not there.
 */
export const homeOnlySchemas = [faqSchema, breadcrumbSchema]

/** Site-wide identity — correct on every route. */
export const allSchemas = [
  organizationSchema,
  localBusinessSchema,
  websiteSchema,
]

/* -------------------------------------------------------------------------- */
/* Per-page graphs                                                             */
/* -------------------------------------------------------------------------- */

/**
 * About Us — the document asks for Organization (with `founder`), Person and
 * BreadcrumbList.
 *
 * Organization is already in the site-wide graph above, so it is referenced by
 * `@id` here instead of being repeated; the Person node closes the loop with
 * `worksFor`, which is what makes the founder relationship legible from either
 * direction.
 */
export const aboutSchemas = [
  {
    '@type': 'AboutPage',
    '@id': `${company.url}about-us#webpage`,
    url: `${company.url}about-us`,
    name: 'About Us | G10X Private Limited',
    description:
      'Discover the story, mission, and people behind G10X Private Limited, a digital marketing agency built on transparency, strategy, and measurable results.',
    about: { '@id': `${company.url}#organization` },
    primaryImageOfPage: `${company.url}assets/g10x-logo.png`,
  },
  {
    '@type': 'Person',
    '@id': `${company.url}#mehala-kumar`,
    name: company.founder.name,
    jobTitle: company.founder.role,
    worksFor: { '@id': `${company.url}#organization` },
    knowsAbout: [
      'Digital Growth Strategy',
      'Client Relationship & Trust',
      'SEO & Paid Media Oversight',
      'Brand Positioning',
      'Team Development',
    ],
    address: ADDRESS,
  },
  {
    '@type': 'BreadcrumbList',
    '@id': `${company.url}about-us#breadcrumb`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: company.url },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'About Us',
        item: `${company.url}about-us`,
      },
    ],
  },
]
