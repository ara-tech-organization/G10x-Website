import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * The compounding field — the About page's hero scene.
 *
 * It draws the one idea the page is actually about. The document says the name
 * G10X stands for "engineering growth that compounds, not one-off campaigns
 * that fade after a month", so the hero is that sentence as geometry, in two
 * states the reader moves between:
 *
 *   Arrival — several thousand particles rain out of a scattered cloud and
 *   settle into a single dead-flat line running the width of the frame. That is
 *   the one-off campaign: activity, no altitude.
 *
 *   First scroll — the line lifts into an exponential ramp, coloured along the
 *   brand's own purple → coral run as it climbs. The payoff belongs to the
 *   reader's own scroll rather than to a timer, which is the difference between
 *   an animation someone watches and one they feel they caused.
 *
 * The lift finishes well before the hero leaves, so the curve is read at full
 * height rather than glimpsed on its way off screen.
 *
 * Cost is deliberately flat. One geometry, one draw call, and every vertex is
 * displaced on the GPU — nothing is recomputed in JavaScript per frame, so the
 * whole field costs a handful of uniform writes. The page never mounts it at
 * all under `prefers-reduced-motion`.
 */

/* Grid resolution. 168 × 44 is dense enough that the surface reads as a
   continuous sheet rather than as scattered dots, and still one draw call. */
const GX = 168
const GZ = 44
const COUNT = GX * GZ

const X_HALF = 7.4
const Z_NEAR = 2.9
const Z_FAR = -3.7

/** How high the crest climbs above the baseline, in world units, at scale 1. */
const HEIGHT = 5.2
/** Steepness of the compounding curve. */
const K = 3.6
/** Vertical room the composition reserves, so nothing jumps as the field lifts. */
const RESERVE = HEIGHT + 3.1

const VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uIntro;
  uniform float uLift;
  uniform float uHeight;
  uniform float uSize;
  uniform float uPixelRatio;

  attribute float aU;
  attribute float aScale;
  attribute float aSeed;
  attribute vec3 aScatter;
  attribute vec3 color;

  varying vec3 vColor;
  varying float vDepth;
  varying float vClimb;
  varying float vSettle;

  void main() {
    vec3 pos = position;

    // ---- Arrival ---------------------------------------------------------
    // Each particle starts somewhere in a loose cloud and settles onto its slot
    // on the baseline. The per-particle delay is what turns a uniform fade into
    // a cascade — the field arrives as rain rather than as a cross-dissolve.
    float t = clamp((uIntro - aSeed * 0.34) / 0.66, 0.0, 1.0);
    float settle = 1.0 - pow(1.0 - t, 3.0);
    pos += aScatter * (1.0 - settle);

    // ---- Lift ------------------------------------------------------------
    // The compounding curve, normalised so it spans exactly 0..1.
    float curve = (exp(${K.toFixed(1)} * aU) - 1.0) / (exp(${K.toFixed(1)}) - 1.0);

    // Travelling swell. A trace of it survives at rest so the flat line is
    // alive; the rest is weighted by height, because a real growth curve is
    // noisiest where the numbers are big.
    float swell = sin(aU * 8.4 - uTime * 1.05 + pos.z * 0.44)
                  * (0.05 + 0.17 * curve * uLift);
    float shimmer = sin(uTime * 0.85 + aSeed * 6.2831853) * 0.022;

    pos.y += (curve * uHeight * uLift + swell + shimmer) * settle;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    float dist = -mv.z;
    // Points grow as they climb, so the crest gains weight as well as height.
    gl_PointSize = uSize * aScale * (0.62 + curve * uLift * 1.15) * uPixelRatio / dist;
    // Nothing may bloom into a blob at the near edge.
    gl_PointSize = min(gl_PointSize, 13.0 * uPixelRatio);

    vColor = color;
    vDepth = smoothstep(27.0, 7.5, dist);
    vClimb = curve * uLift;
    vSettle = settle;
  }
`

const FRAGMENT = /* glsl */ `
  uniform float uOpacity;

  varying vec3 vColor;
  varying float vDepth;
  varying float vClimb;
  varying float vSettle;

  void main() {
    // Round, soft-edged points. The default square sprite is what makes most
    // particle fields look cheap at any size above a couple of pixels.
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = smoothstep(0.5, 0.06, d);

    // The flat state keeps real presence — it is half of what the diagram says.
    gl_FragColor = vec4(
      vColor,
      alpha * uOpacity * vDepth * vSettle * (0.6 + vClimb * 0.4)
    );
  }
`

function Field({ scroll, pointer, pal }) {
  const material = useRef(null)
  const group = useRef(null)
  // Eased by hand rather than through a spring: the arrival runs exactly once
  // and must finish, so a monotonic ramp is all it needs.
  const intro = useRef(0)

  const geometry = useMemo(() => {
    const positions = new Float32Array(COUNT * 3)
    const colors = new Float32Array(COUNT * 3)
    const scatter = new Float32Array(COUNT * 3)
    const us = new Float32Array(COUNT)
    const scales = new Float32Array(COUNT)
    const seeds = new Float32Array(COUNT)

    const stepX = (X_HALF * 2) / (GX - 1)
    const stepZ = (Z_NEAR - Z_FAR) / (GZ - 1)

    // Sampled along the ramp rather than at random, so the colour run matches
    // the logo lockup's left-to-right order exactly the way the wordmark on the
    // Services page does.
    const ramp = [
      new THREE.Color('#7c2ff4'),
      new THREE.Color('#a438e8'),
      new THREE.Color('#df4a94'),
      new THREE.Color('#f0655a'),
    ]
    const c = new THREE.Color()

    let i = 0
    for (let ix = 0; ix < GX; ix++) {
      for (let iz = 0; iz < GZ; iz++) {
        // A perfectly regular lattice moirés badly once it recedes, so each
        // point is nudged inside its own cell. Well under half a step, which
        // keeps the rows readable as rows.
        const x = -X_HALF + ix * stepX + (Math.random() - 0.5) * stepX * 0.75
        const z = Z_FAR + iz * stepZ + (Math.random() - 0.5) * stepZ * 0.75
        const u = Math.min(1, Math.max(0, (x + X_HALF) / (X_HALF * 2)))

        const j = i * 3
        positions[j] = x
        positions[j + 1] = 0
        positions[j + 2] = z

        // Weighted upward, so the field rains down onto the line instead of
        // imploding toward it from every direction at once.
        scatter[j] = (Math.random() - 0.5) * 3.4
        scatter[j + 1] = 2.2 + Math.random() * 6.5
        scatter[j + 2] = (Math.random() - 0.5) * 3.4

        const t = u * (ramp.length - 1)
        const k = Math.min(ramp.length - 2, Math.floor(t))
        c.copy(ramp[k]).lerp(ramp[k + 1], t - k)
        colors[j] = c.r
        colors[j + 1] = c.g
        colors[j + 2] = c.b

        us[i] = u
        scales[i] = 0.7 + Math.random() * 0.6
        seeds[i] = Math.random()
        i++
      }
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3))
    geo.setAttribute('aU', new THREE.BufferAttribute(us, 1))
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1))
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
    // The field is displaced entirely in the vertex shader, so three.js cannot
    // know its real bounds and would cull it the moment the crest left the
    // undisplaced box.
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 24)
    return geo
  }, [])

  // The geometry is built once and owned by this component, so it has to be
  // released by hand — r3f only disposes what it created.
  useEffect(() => () => geometry.dispose(), [geometry])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntro: { value: 0 },
      uLift: { value: 0 },
      uHeight: { value: HEIGHT },
      uSize: { value: 34 },
      uPixelRatio: { value: 1 },
      uOpacity: { value: pal.opacity },
    }),
    // Built once; the palette is written through in the frame loop below so a
    // theme change never rebuilds the material.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const { camera } = useThree()

  useFrame((state, delta) => {
    const u = material.current?.uniforms
    const g = group.current
    if (!u || !g) return

    u.uTime.value = state.clock.elapsedTime
    u.uPixelRatio.value = state.gl.getPixelRatio()
    u.uOpacity.value = pal.opacity

    intro.current = Math.min(1, intro.current + delta / 2.2)
    u.uIntro.value = intro.current

    /**
     * Scroll drives the lift, and it completes at half the hero's height.
     *
     * The remaining scroll is what lets the finished curve be looked at. Mapped
     * to the full hero span it only ever reached full height as the hero left
     * the screen, which is the one moment nobody is looking at it.
     *
     * The last of the arrival also lifts it a third of the way on its own. A
     * visitor who never scrolls would otherwise be left looking at a bare rule,
     * and the first thing this page has to do is be worth scrolling.
     */
    const a = Math.max(0, Math.min(1, (intro.current - 0.7) / 0.3))
    const auto = a * a * (3 - 2 * a) * 0.34
    const p = Math.min(1, Math.max(0, scroll.current) / 0.5)
    const want = Math.max(auto, p * p * (3 - 2 * p))
    u.uLift.value += (want - u.uLift.value) * 0.09
    const lift = u.uLift.value

    /**
     * Fit the field to the frame rather than to a tuned constant.
     *
     * The scene lives in a band whose aspect ratio is decided by whatever
     * height the copy above it left over — anywhere from 1.4 on a phone to 3.5
     * on a wide desktop. A world-space scale measured at one of those simply
     * crops at the others, so both dimensions are solved from the camera's own
     * frustum every frame.
     *
     * The vertical fit reserves room for the *lifted* crest even while the
     * field is still flat, so the composition does not rescale under the reader
     * as it rises.
     *
     * Width and height are fitted independently. A single uniform scale has to
     * satisfy whichever axis is tighter, and on a wide band that is the height
     * — which left the curve spanning barely half the width with a corridor of
     * nothing on either side. Stretching a diagram horizontally to fill its
     * plot area is what a chart does; the shape still reads as the same curve.
     */
    const halfH = camera.position.z * Math.tan((camera.fov * Math.PI) / 360)
    const frameW = 2 * halfH * camera.aspect
    const sx = Math.min(1.75, (frameW * 0.94) / (X_HALF * 2))
    // Capped against the horizontal scale so a narrow band cannot render the
    // curve as a near-vertical spike.
    const sy = Math.min(1, (halfH * 2 * 0.94) / RESERVE, sx * 1.3)
    g.scale.x += (sx - g.scale.x) * 0.09
    g.scale.y += (sy - g.scale.y) * 0.09
    g.scale.z = g.scale.y
    const s = g.scale.y

    // The baseline sits below centre and the camera pans up as the curve fills
    // in, so the flat line opens low in the band and the crest arrives into
    // room that was already there.
    const base = -RESERVE * s * 0.18
    g.position.y += (base - g.position.y) * 0.09

    const wantRotY = -0.19 + pointer.current.x * 0.07
    const wantRotX = 0.03 + pointer.current.y * 0.035
    g.rotation.y += (wantRotY - g.rotation.y) * 0.04
    g.rotation.x += (wantRotX - g.rotation.x) * 0.04

    const lookY = base + HEIGHT * s * lift * 0.5
    camera.position.y += (lookY + 0.6 - pointer.current.y * 0.2 - camera.position.y) * 0.04
    camera.position.x += (pointer.current.x * 0.45 - camera.position.x) * 0.03
    camera.lookAt(0, lookY, 0)
  })

  return (
    <group ref={group} position={[0, -1.6, 0]} scale={[1, 1, 1]}>
      <points geometry={geometry} frustumCulled={false}>
        <shaderMaterial
          ref={material}
          uniforms={uniforms}
          vertexShader={VERTEX}
          fragmentShader={FRAGMENT}
          transparent
          depthWrite={false}
          blending={pal.blending}
        />
      </points>
    </group>
  )
}

export default function GrowthField({ scroll, pointer, isLight = false }) {
  const pal = useMemo(
    () =>
      isLight
        ? {
            // Additive blending washes straight to white on the light ground,
            // so the field switches to normal blending and leans on saturation.
            blending: THREE.NormalBlending,
            opacity: 0.9,
          }
        : { blending: THREE.AdditiveBlending, opacity: 0.78 },
    [isLight],
  )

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
      camera={{ position: [0, 1, 12.4], fov: 40, near: 0.1, far: 70 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.08
      }}
      style={{ pointerEvents: 'none' }}
    >
      <Field scroll={scroll} pointer={pointer} pal={pal} />
    </Canvas>
  )
}
