import { chromium } from 'playwright-core'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const BASE = 'http://localhost:4173/G10x-Website'
const b = await chromium.launch({ executablePath: EDGE, headless: true })

const WIDTHS = [320, 360, 390, 480, 640, 768, 834, 1024, 1280, 1440, 1920]
console.log('width  docOverflow  links  nodeΔ  inGroupGap')
for (const w of WIDTHS) {
  const p = await b.newPage({ viewport: { width: w, height: 900 } })
  await p.goto(`${BASE}/services`, { waitUntil: 'networkidle' })
  await p.waitForTimeout(6500)

  const r = await p.evaluate(() => {
    const de = document.documentElement
    const rows = [...document.querySelectorAll('main a[href*="/services/"]')]

    let nodeD = 0
    for (const a of rows) {
      const dot = a.querySelector('span.rounded-full.border')
      const title = a.querySelector('span.font-bold')
      if (!dot || !title) continue
      const d = dot.getBoundingClientRect()
      const t = title.getBoundingClientRect()
      const lh = parseFloat(getComputedStyle(title).lineHeight)
      nodeD = Math.max(nodeD, Math.abs(d.top + d.height / 2 - (t.top + lh / 2)))
    }

    let gap = 0
    for (const s of document.querySelectorAll('section[aria-labelledby^="group-"]')) {
      const rr = [...s.querySelectorAll('a[href*="/services/"]')]
      for (let i = 0; i < rr.length - 1; i++) {
        const A = [...rr[i].querySelectorAll('span.w-px')].map((x) => x.getBoundingClientRect())
        const B = [...rr[i + 1].querySelectorAll('span.w-px')].map((x) => x.getBoundingClientRect())
        if (!A.length || !B.length) continue
        gap = Math.max(
          gap,
          Math.abs(Math.min(...B.map((x) => x.top)) - Math.max(...A.map((x) => x.bottom))),
        )
      }
    }

    return {
      over: de.scrollWidth - de.clientWidth,
      links: rows.length,
      nodeD: Math.round(nodeD * 10) / 10,
      gap: Math.round(gap * 10) / 10,
    }
  })

  const bad = r.over > 0 || r.links !== 12 || r.nodeD > 3 || r.gap > 1
  console.log(
    `${String(w).padStart(5)}  ${String(r.over).padStart(11)}  ${String(r.links).padStart(5)}  ` +
      `${String(r.nodeD).padStart(5)}  ${String(r.gap).padStart(10)}${bad ? '   <-- CHECK' : ''}`,
  )

  if ([390, 768, 1440].includes(w)) {
    await p.evaluate(() => {
      const h = [...document.querySelectorAll('h2')].find((e) =>
        e.textContent.includes('Digital Marketing'),
      )
      h?.scrollIntoView({ block: 'start' })
      window.scrollBy(0, -150)
    })
    await p.waitForTimeout(1400)
    await p.screenshot({ path: `.shots/register-${w}.png` })
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight - 1550))
    await p.waitForTimeout(1400)
    await p.screenshot({ path: `.shots/cta-${w}.png` })
  }
  await p.close()
}
await b.close()
