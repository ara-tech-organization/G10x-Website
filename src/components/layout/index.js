/* Barrel for `components/layout`.
 *
   Chrome that wraps every route: the bar, the footer, the boot sequence,
   the route transition and the page-wide WebGL mounts.
 *
   Re-exported here so a page can pull its sections in one import block
   instead of one line per file. Add a file, add a line. */

export * from './Footer'
export * from './GrowthCanvas'
export * from './Header'
export * from './LabCanvas'
export * from './PageTransition'
export * from './Preloader'
export * from './SeoHead'
export * from './StageCanvas'
export * from './ThemeProvider'
