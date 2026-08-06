import { useEffect } from 'react'

/**
 * Page-scoped JSON-LD.
 *
 * `SeoHead` emits the site-wide graph once for the whole visit; this adds the
 * entities that only make sense on one route (a WebPage node, a Person, that
 * page's breadcrumb trail) and removes them again on navigation, so a crawler
 * never sees the About page's markup attached to some other URL.
 *
 * Entities are written as a second `@graph` block rather than merged into the
 * first. Google reads every `application/ld+json` script on the page, and two
 * blocks joined by `@id` reference describe exactly the same thing as one — but
 * this way neither script has to know when the other mounts.
 *
 * `entities` must be a module-level constant, not built inline at the call
 * site: a fresh array each render would tear the script down and rebuild it on
 * every commit.
 */
export function usePageSchema(entities, id = 'page') {
  useEffect(() => {
    if (!entities?.length) return undefined

    const node = document.createElement('script')
    node.type = 'application/ld+json'
    node.dataset.g10x = `schema-${id}`
    node.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': entities.map((entity) => {
        const rest = { ...entity }
        delete rest['@context']
        return rest
      }),
    })
    document.head.appendChild(node)
    return () => node.remove()
  }, [entities, id])
}
