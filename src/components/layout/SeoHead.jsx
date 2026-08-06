import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { allSchemas, homeOnlySchemas } from '@/components/shared/content/schema'

/**
 * Structured data.
 *
 * The title/description/OG/Twitter/geo tags this component used to render are
 * now stamped into index.html at build time by the `g10x-head-meta` plugin —
 * link-preview scrapers do not execute JS, so React-hoisted og: tags never
 * reached them. Emitting both would duplicate every tag, so nothing static is
 * rendered here any more.
 *
 * JSON-LD stays on the client: Google renders JS before parsing structured
 * data, and React treats <script> children as a hydration hazard and will not
 * hoist them anyway.
 *
 * The graph is route-aware. Site-wide identity (Organization, LocalBusiness,
 * WebSite) is correct everywhere; the FAQPage and the root BreadcrumbList
 * describe the home page's own content, and markup for questions that are not
 * on the rendered page is a policy violation rather than a missed opportunity.
 * Pages that carry their own entities add them with `usePageSchema`.
 */
export function SeoHead() {
  const { pathname } = useLocation()
  const isHome = pathname === '/'

  useEffect(() => {
    const node = document.createElement('script')
    node.type = 'application/ld+json'
    node.dataset.g10x = 'schema'
    // A @graph keeps the entities in one block, which is what Google prefers —
    // so the per-entity @context is hoisted to the wrapper.
    node.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [...allSchemas, ...(isHome ? homeOnlySchemas : [])].map(
        (entity) => {
          const rest = { ...entity }
          delete rest['@context']
          return rest
        },
      ),
    })
    document.head.appendChild(node)
    return () => node.remove()
  }, [isHome])

  return null
}
