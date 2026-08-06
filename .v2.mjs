import { chromium } from 'playwright-core'
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const b = await chromium.launch({ executablePath: EDGE, headless: true })
const p = await b.newPage({ viewport: { width: 320, height: 900 } })
await p.goto('http://localhost:4173/G10x-Website/services', { waitUntil: 'networkidle' })
await p.waitForTimeout(6500)
const out = await p.evaluate(() => {
  const de = document.documentElement
  const res = { doc: de.scrollWidth - de.clientWidth, cw: de.clientWidth, hits: [] }
  for (const el of document.querySelectorAll('body *')) {
    if (el.scrollWidth > el.clientWidth + 1) {
      const st = getComputedStyle(el)
      if (st.overflowX === 'auto' || st.overflowX === 'scroll') continue
      res.hits.push({
        tag: el.tagName.toLowerCase(),
        cls: String(el.className.baseVal ?? el.className).slice(0, 80),
        sw: el.scrollWidth, cw: el.clientWidth,
        text: (el.textContent || '').trim().slice(0, 40),
      })
    }
  }
  return res
})
console.log('doc overflow', out.doc, 'clientWidth', out.cw)
console.log(JSON.stringify(out.hits.slice(0, 8), null, 1))
await b.close()
