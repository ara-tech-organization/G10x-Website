import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { scenePalette } from './geometry'
import { sampleWordmark } from './wordmark'

/**
 * The stage — one WebGL scene behind the entire page.
 *
 * This canvas mounts once and never unmounts. A single cloud of particles
 * spells G10X at the top of the page in the site's own typeface, then bursts
 * outward from the centre as you scroll — a firework, driven entirely by
 * scroll position, so it detonates as you go down and reassembles as you come
 * back up.
 *
 * Each particle keeps its own outward direction and speed, so the spray reads
 * as one shell breaking rather than a mass of dots sliding apart. The cloud
 * does not spin: it holds level and breathes vertically, so the wordmark stays
 * readable the whole time it is on screen.
 *
 * Cost is deliberately flat: one draw call, one geometry, no per-frame
 * allocation, and the whole thing sleeps when the tab is hidden.
 */
// Denser than it was. Every letter has to hold together as a solid, legible
// form rather than as a suggestion of one, and density is what buys that — the
// per-frame cost is a fixed number of flops per particle and this is still well
// inside one draw call.
const COUNT = 6200
// How far the shell throws, in world units, at full scroll.
//
// Tuned so the spray still fills the frame at the bottom of the page rather
// than clearing it: at 34 the particles were off-screen well before the last
// section and the effect simply vanished.
const BURST = 13
// The shell is thrown wider than it is tall, so the spray fills the width of
// the section below instead of stacking into a narrow column.
const SPREAD_X = 2.6
const SPREAD_Y = 1.15
const SPREAD_Z = 0.7
// Where the shell starts and finishes clearing, as a fraction of the hero's
// own scroll span. It throws through the first half and is gone by the time
// the hero is, so the section below is read against a clean ground.
const FADE_FROM = 0.42
const FADE_TO = 0.92

/* ---- Sparkle ------------------------------------------------------------
   Gold is a highlight, never the identity. The ramp still runs purple → coral
   left to right; roughly a quarter of the cloud carries a gold flash on top of
   it, and the rest a much quieter one, so the mark glitters unevenly the way
   leaf does rather than pulsing as a block.

   `SETTLE` is how far the sparkle slows by the time the hero has scrolled
   away. It is a floor rather than a stop: at zero the cloud would freeze
   mid-flight, which reads as a dropped frame, not as calm. */
const SPARK_SHARE = 0.26
const SETTLE = 0.88

/* ---- Scene -------------------------------------------------------------- */

/**
 * Teach `PointsMaterial` to read a per-particle size.
 *
 * Its own `size` is a uniform, so every point in a cloud is the same size no
 * matter what the geometry carries — the `aScale` attribute was being uploaded
 * and then ignored. Two lines of patch let the frame loop swell a particle as
 * it catches the light, which is most of what makes a sparkle read as a
 * sparkle rather than as a colour change.
 *
 * `attribute` is the right keyword even on WebGL2: three rewrites it to `in`
 * in the shader prefix it prepends.
 */
/**
 * The sprite every particle is drawn with.
 *
 * A `points` primitive with no map is a hard-edged square, and four thousand of
 * them read as pixels rather than as light — which is most of what made the
 * mark look printed instead of lit. This is a soft core with a long shoulder:
 * a bright centre that carries the colour, and a falloff wide enough that
 * neighbouring particles bleed into one another and the letterforms resolve as
 * a continuous glowing edge rather than as a dot screen.
 *
 * Built once for the life of the page and shared by every particle.
 */
function particleSprite() {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.26, 'rgba(255,255,255,0.95)')
  g.addColorStop(0.5, 'rgba(255,255,255,0.42)')
  g.addColorStop(0.78, 'rgba(255,255,255,0.08)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)

  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function usePerParticleSize(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('void main() {', 'attribute float aScale;\nvoid main() {')
    .replace('gl_PointSize = size;', 'gl_PointSize = size * aScale;')
}

function Particles({ progress, focus, pal }) {
  const { camera, size } = useThree()
  const sprite = useMemo(() => particleSprite(), [])
  useEffect(() => () => sprite.dispose(), [sprite])
  const points = useRef(null)
  // Whether the cloud has taken up its position yet. Until it has, it is held
  // hidden and snapped rather than eased, so arriving on the page never shows
  // it drifting in from wherever it happened to start.
  const placed = useRef(false)

  // A clock of its own, advanced by a scroll-scaled delta rather than read from
  // the wall. Everything with a pulse runs off it, so scrolling brings the
  // whole cloud to rest smoothly — scaling a rate against `elapsedTime`
  // instead would jump the phase on every frame the rate changed.
  const sparkClock = useRef(0)

  // Built once and never reallocated.
  const {
    base,
    burst,
    positions,
    baseColors,
    colors,
    baseSizes,
    sizes,
    spark,
    halfSpan,
  } = useMemo(() => {
    const { points: base, halfSpan } = sampleWordmark(COUNT, 'G10X')
    const positions = new Float32Array(base)

    // Every particle gets its own escape vector, aimed away from the centre of
    // the wordmark so the shell opens outward rather than drifting sideways,
    // plus a speed so the front of the spray is ragged like a real burst.
    const burst = new Float32Array(COUNT * 4)
    for (let i = 0; i < COUNT; i++) {
      const j = i * 3
      let dx = base[j]
      let dy = base[j + 1]
      let dz = base[j + 2] + (Math.random() - 0.5) * 2
      const len = Math.hypot(dx, dy, dz) || 1
      dx /= len
      dy /= len
      dz /= len
      // Jitter the aim so the letterforms do not stay legible as they fly.
      const k = i * 4
      burst[k] = (dx + (Math.random() - 0.5) * 0.55) * SPREAD_X
      burst[k + 1] = (dy + (Math.random() - 0.5) * 0.55) * SPREAD_Y
      burst[k + 2] = (dz + (Math.random() - 0.5) * 0.55) * SPREAD_Z
      burst[k + 3] = 0.45 + Math.random() * 0.9
    }
    // Two of each: the pristine value, and the buffer the frame loop writes
    // the animated one into. Twinkling in place would compound frame on frame
    // and bleach the ramp out within a few seconds.
    const baseColors = new Float32Array(COUNT * 3)
    const colors = new Float32Array(COUNT * 3)
    const baseSizes = new Float32Array(COUNT)
    const sizes = new Float32Array(COUNT)

    // Per particle: flash phase, flash rate, and how hard it flashes.
    const spark = new Float32Array(COUNT * 3)

    // Colour by horizontal position along the brand ramp, not by particle
    // index. Sampling the glyphs returns points in arbitrary order, so an
    // index ramp scattered the colours into confetti — mapping on X instead
    // reproduces the left-to-right purple → pink → coral run of the actual
    // logo lockup, so the wordmark reads as the brand rather than as noise.
    const ramp = [
      new THREE.Color('#7c2ff4'),
      new THREE.Color('#a438e8'),
      new THREE.Color('#df4a94'),
      new THREE.Color('#f0655a'),
    ]
    let minX = Infinity
    let maxX = -Infinity
    for (let i = 0; i < COUNT; i++) {
      const x = base[i * 3]
      if (x < minX) minX = x
      if (x > maxX) maxX = x
    }
    const spanX = maxX - minX || 1

    const c = new THREE.Color()
    for (let i = 0; i < COUNT; i++) {
      const t = ((base[i * 3] - minX) / spanX) * (ramp.length - 1)
      const k = Math.min(ramp.length - 2, Math.floor(t))
      c.copy(ramp[k]).lerp(ramp[k + 1], t - k)
      baseColors[i * 3] = c.r
      baseColors[i * 3 + 1] = c.g
      baseColors[i * 3 + 2] = c.b
      baseSizes[i] = 0.62 + Math.random() * 0.85

      const s = i * 3
      spark[s] = Math.random() * Math.PI * 2
      // A spread of rates, so no two flashes ever land together for long.
      spark[s + 1] = 1.5 + Math.random() * 2.6
      spark[s + 2] =
        Math.random() < SPARK_SHARE
          ? 0.62 + Math.random() * 0.38
          : 0.08 + Math.random() * 0.12
    }
    colors.set(baseColors)
    sizes.set(baseSizes)

    return {
      base,
      burst,
      positions,
      baseColors,
      colors,
      baseSizes,
      sizes,
      spark,
      halfSpan,
    }
  }, [])

  useFrame((state, delta) => {
    const geo = points.current.geometry
    const attr = geo.attributes.position
    const arr = attr.array
    const colAttr = geo.attributes.color
    const sizeAttr = geo.attributes.aScale

    const p = Math.max(0, Math.min(progress.current, 1))
    // Ease out so the shell leaves fast and the tail drifts, the way a real
    // firework decelerates rather than travelling at a constant rate.
    const throwT = (1 - Math.pow(1 - p, 2.2)) * BURST

    // The scene's own clock. Scrolling scales how fast it advances, so the
    // sparkle and the breath wind down as the hero leaves rather than running
    // at full speed over a page that has moved on. Delta is capped so a tab
    // returning from the background does not jump the phase.
    const calm = 1 - SETTLE * (p * p * (3 - 2 * p))
    sparkClock.current += Math.min(delta, 0.05) * calm
    const time = sparkClock.current

    // How much of the shell is still showing. It throws first and clears
    // second, so the spray is fully seen and then gone by the time the hero
    // has scrolled away — nothing drifts over the reading below. Smoothstepped
    // rather than linear so it does not visibly switch off.
    const t = Math.max(0, Math.min((p - FADE_FROM) / (FADE_TO - FADE_FROM), 1))
    const veil = 1 - t * t * (3 - 2 * t)

    // Once it is invisible there is nothing to move. Reversing back up the page
    // simply picks the loop up again, since every position is derived from `p`
    // rather than accumulated frame to frame.
    if (veil > 0.002) {
      const { r: gr, g: gg, b: gb } = pal.gold
      for (let i = 0; i < COUNT; i++) {
        const j = i * 3
        const k = i * 4
        const d = throwT * burst[k + 3]
        // A little flicker so the cloud is never dead still.
        const shimmer = Math.sin(time * 1.4 + i * 0.7) * 0.03
        arr[j] = base[j] + burst[k] * d + shimmer
        arr[j + 1] = base[j + 1] + burst[k + 1] * d + shimmer * 0.7
        arr[j + 2] = base[j + 2] + burst[k + 2] * d

        // The flash. Raised to a high power so each particle spends most of
        // its cycle at rest and catches for a moment — a plain sine reads as a
        // slow pulse across the whole cloud, which is the one thing a sparkle
        // must not do. The floor keeps a little gold in the highlights between
        // catches, so the metal is there even when nothing is firing.
        const wave = Math.sin(time * spark[j + 1] + spark[j])
        const flash = wave > 0 ? Math.pow(wave, 7) : 0
        const g = spark[j + 2] * (0.2 + 0.8 * flash)
        const lift = 1 + g * 0.85

        colors[j] = (baseColors[j] + (gr - baseColors[j]) * g) * lift
        colors[j + 1] = (baseColors[j + 1] + (gg - baseColors[j + 1]) * g) * lift
        colors[j + 2] = (baseColors[j + 2] + (gb - baseColors[j + 2]) * g) * lift
        sizes[i] = baseSizes[i] * (1 + g * 1.5)
      }
      attr.needsUpdate = true
      colAttr.needsUpdate = true
      sizeAttr.needsUpdate = true
    }

    // No rotation, no horizontal travel, and nothing driven by the pointer —
    // the cloud holds its place so the wordmark reads as a fixed mark rather
    // than something chasing the cursor. Its only life is a slow vertical
    // breath.
    //
    // Placement on both axes is a fraction of the visible frame, converted here
    // through the camera's own frustum, so the cloud lands on the centre of the
    // column it belongs to at any viewport size. World-space constants were
    // only ever correct at the one aspect ratio they were measured at.
    const g = points.current
    const halfH = camera.position.z * Math.tan((camera.fov * Math.PI) / 360)
    const frameH = 2 * halfH
    const frameW = frameH * camera.aspect
    const wantX = focus.current.xFraction * frameW
    // A shallow breath, deliberately small: the wordmark should look alive
    // without ever drifting far enough to crowd the top or bottom of its
    // column. ±0.13 world units is roughly ±14px on screen.
    const wantY = focus.current.yFraction * frameH + Math.sin(time * 0.5) * 0.13

    // Solve the scale against the frame rather than trusting a tuned number.
    // The wordmark is deliberately wider than its column — it bleeds left,
    // behind the opaque half — so the only real constraint is the right edge,
    // and that constraint moves with the aspect ratio: the frame's world height
    // is fixed by the camera, so a taller viewport renders the same cloud
    // larger in pixels and a hand-set scale that fitted at one size clipped the
    // X at another.
    const limit = focus.current.maxRightFraction * frameW
    const fits = (limit - wantX) / halfSpan
    const wantS = Math.max(0.2, Math.min(focus.current.scale, fits))

    if (placed.current) {
      g.position.x += (wantX - g.position.x) * 0.05
      g.position.y += (wantY - g.position.y) * 0.06
      g.scale.setScalar(g.scale.x + (wantS - g.scale.x) * 0.04)
    } else {
      // Nothing to ease towards until the page reports where the rings are, so
      // take the position outright — including on the frame the measurement
      // lands, which is the one that would otherwise start a visible slide
      // across from the middle of the viewport.
      g.position.x = wantX
      g.position.y = wantY
      g.scale.setScalar(wantS)
      placed.current = focus.current.measured
    }

    points.current.material.opacity = placed.current
      ? pal.particleOpacity * veil
      : 0

    /**
     * Publish where the mark has landed, in CSS pixels.
     *
     * The illuminated contour is DOM, not WebGL, and it has to sit exactly on
     * letters whose position and scale are solved here every frame against the
     * camera's frustum. Rather than reproduce that solve in the overlay — two
     * copies of a projection drift the moment either is touched — the scene
     * states its result and the overlay simply reads it. The canvas fills the
     * viewport, so its pixels and the page's are the same pixels.
     */
    const perUnit = size.height / frameH
    focus.current.screen = {
      x: size.width / 2 + g.position.x * perUnit,
      y: size.height / 2 - g.position.y * perUnit,
      k: g.scale.x * perUnit,
      // Only worth drawing once the cloud has been aimed, and only while it
      // still holds the word — past that the shell is open and there is no
      // letterform left to outline.
      on: placed.current ? veil * (1 - Math.min(1, p / 0.3)) : 0,
    }
  })

  return (
    <points ref={points} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        <bufferAttribute attach="attributes-aScale" args={[sizes, 1]} />
      </bufferGeometry>
      <pointsMaterial
        size={pal.particleSize}
        map={sprite}
        sizeAttenuation
        vertexColors
        transparent
        opacity={pal.particleOpacity}
        depthWrite={false}
        blending={pal.particleBlending}
        toneMapped={false}
        onBeforeCompile={usePerParticleSize}
      />
    </points>
  )
}

/** Camera pulls back as the cloud grows, so no formation ever crops. */
function Rig({ progress }) {
  const { camera } = useThree()
  useFrame(() => {
    const p = Math.max(0, Math.min(progress.current, 1))
    // Ease back a little as the shell opens so the spray stays in frame. The
    // camera is otherwise fixed — it does not follow the pointer.
    const wantZ = 7.5 + p * 1.6
    camera.position.z += (wantZ - camera.position.z) * 0.03
    camera.lookAt(0, 0, 0)
  })
  return null
}

export default function Stage({ progress, focus, isLight = false }) {
  const pal = useMemo(() => {
    const base = scenePalette(isLight)
    return {
      ...base,
      // On the light ground additive blending washes to white, so the cloud
      // switches to normal blending and leans on saturation instead.
      particleBlending: isLight ? THREE.NormalBlending : THREE.AdditiveBlending,
      // Fully opaque, and much larger than the hard squares this replaced. The
      // sprite's bright core is only about a quarter of its quad, so matching
      // the old apparent weight takes roughly twice the size — and the mark is
      // meant to read heavier than it did, standing as it now does on bare
      // ground with nothing behind it to lift it.
      particleOpacity: 1,
      particleSize: isLight ? 0.092 : 0.1,
      // Two golds. #ffd77a is right against the dark ground but measures under
      // 1.5:1 on near-white and simply disappears there, so the light theme
      // takes an amber deep enough to still read as metal.
      gold: new THREE.Color(isLight ? '#e0930c' : '#ffd77a'),
    }
  }, [isLight])

  // Stop rendering entirely when the tab is not visible.
  const visibleRef = useRef(true)
  useEffect(() => {
    const onVis = () => {
      visibleRef.current = !document.hidden
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  return (
    <Canvas
      dpr={[1, 1.6]}
      gl={{
        antialias: false,
        alpha: true,
        powerPreference: 'high-performance',
        stencil: false,
        depth: false,
      }}
      camera={{ position: [0, 0, 7.5], fov: 50, near: 0.1, far: 60 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.1
      }}
      style={{ pointerEvents: 'none' }}
    >
      <Rig progress={progress} />
      <Particles progress={progress} focus={focus} pal={pal} />
    </Canvas>
  )
}
