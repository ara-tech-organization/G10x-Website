import { useSyncExternalStore } from 'react'

/**
 * "A dark-ground section is currently under the header."
 *
 * The header is fixed and, at rest, has no ground of its own — it reads
 * directly against whatever is behind it. That is correct everywhere on the
 * site except over a section that sets its own ground regardless of the page
 * theme, of which there is one: the About page's creation lab. On the light
 * theme its navy wordmark and navy nav would sit on near-black.
 *
 * A store rather than a DOM attribute, because two separate things have to
 * follow it and only one of them is styleable: the bar's tokens (inherited
 * through `data-theme`) and the lockup, which is a choice between two image
 * files and cannot be reached by CSS.
 *
 * Module-level rather than a context, because the header is mounted above the
 * router and the section that drives it is mounted below — a provider spanning
 * both would have to live in App and exist solely to thread one boolean past
 * everything in between.
 */
let active = false
const listeners = new Set()

/** Called by a dark section as it enters and leaves the header's band. */
export function setDarkSectionActive(next) {
  if (active === next) return
  active = next
  for (const listener of listeners) listener()
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const getSnapshot = () => active
/* Never true during hydration: the header must render identically on the
   server and on the client's first pass, and nothing has measured yet. */
const getServerSnapshot = () => false

export function useDarkSectionActive() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
