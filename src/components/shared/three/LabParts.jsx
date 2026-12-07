import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Grid, MeshReflectorMaterial } from '@react-three/drei'
import * as THREE from 'three'
import {
  LAB,
  buildPanelTextures,
  disposePanelTextures,
  smoothstep,
} from './labKit'

/**
 * Everything inside the creation lab, one export per object in the room.
 *
 * Each part reads the same mutable `env` object — `{ p, mx, my, t, anchors }` —
 * written once per frame by the rig in `CreationLab`. Nothing here holds React
 * state and nothing here re-renders: a hero that re-rendered on pointer move
 * would drop frames on the one screen that cannot afford to.
 */

const WARM = new THREE.Color(LAB.warm)
const WARM_BRIGHT = new THREE.Color(LAB.warmBright)
const COOL = new THREE.Color(LAB.cool)
const WHITE = new THREE.Color(LAB.white)
const FOG = new THREE.Color(LAB.fog)

/**
 * Where the mark hangs, and where the platform sits under it.
 *
 * These are not free parameters. The hero's DOM reserves its first grid row for
 * the room and puts the copy in the row below, and `LOGO_Y` is what aims the
 * mark at that reserved band: at the rig's framing it lands between roughly a
 * quarter and a half of the way down the viewport, clear of the headline on
 * every screen from a 320px phone to a 2560px display. Move it and the mark
 * moves onto the type.
 */
export const LOGO_Y = 3.45
export const FLOOR_Y = -3.45

/**
 * Where the mark and its gimbal open, on the z axis.
 *
 * Shared, because they travel as one object: the rings are the mark's own
 * furniture and a gimbal that stayed behind while the arrow came forward would
 * read as two unrelated things. At 9.6 the group sits about 4.6 units off the
 * lens, which is close enough for the outermost ring to reach the edges of the
 * frame and still be whole.
 */
export const NEAR_Z = 9.6

/* ========================================================================== */
/*  Floating interface panels                                                 */
/* ========================================================================== */

/**
 * The panel surface.
 *
 * One material does five jobs the brief asks for separately, which is why it is
 * written by hand rather than assembled out of stock materials:
 *
 *   Glassmorphism — the body is a rounded-box SDF evaluated in the fragment
 *   shader, not a texture cut-out, so the corner radius is exact at every depth
 *   and the rim can be lit independently of the artwork.
 *
 *   The wireframe→interface morph — two textures, one mix factor. The reader's
 *   scroll drives `uMorph`, so the room resolves as they descend into it.
 *
 *   Depth of field — `uBlur` is a mip bias on both texture reads. Because the
 *   panel artwork is mipmapped, biasing the lookup is real defocus rather than
 *   a fade, and it costs one extra float.
 *
 *   Volumetric fade — panels dissolve into the fog colour with distance instead
 *   of being clipped by the far plane, which is what gives the room its depth.
 *
 *   A travelling sheen, so a panel at rest is never a static rectangle.
 */
const PANEL_VERT = /* glsl */ `
  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const PANEL_FRAG = /* glsl */ `
  uniform sampler2D uWire;
  uniform sampler2D uReal;
  uniform float uMorph;
  uniform float uOpacity;
  uniform float uBlur;
  uniform float uTime;
  uniform float uAspect;
  uniform float uRadius;
  uniform vec3 uRim;
  uniform vec3 uFog;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uSeed;
  uniform float uMode;

  varying vec2 vUv;
  varying float vDepth;

  /** Signed distance to a rounded box, in the panel's own aspect-corrected space.

      The extent parameter is NOT called 'half'. That is a reserved word in
      GLSL ES 3.00 — reserved for future use, so it compiles nowhere and fails
      at shader-compile time rather than at build time, which is a long way to
      travel for a variable name. */
  float roundedBox(vec2 p, vec2 extent, float r) {
    vec2 d = abs(p) - extent + r;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
  }

  /* ---- The panels are running, not paused ---------------------------------
     A still screenshot of an interface reads as a picture of software. What
     makes it read as software is that something in it is happening — so every
     panel is driven, and all of it is computed here rather than redrawn into a
     canvas each frame. Twenty-four textures repainted per frame on the CPU
     would cost more than the whole rest of the scene; this costs a few dozen
     instructions per pixel of panel.

     Deterministic from 'uSeed' alone, which means no state, no timers, and no
     two panels ever in step. */

  float hash11(float n) {
    return fract(sin(n * 127.1) * 43758.5453123);
  }
  vec2 hash21(float n) {
    return vec2(hash11(n), hash11(n + 31.7));
  }

  /** Distance to a line segment — the primitive both the cursor and the caret
      are built from. */
  float segment(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    float sd = roundedBox(p, vec2(0.5 * uAspect, 0.5), uRadius);

    // Antialiased edge from the SDF's own gradient — correct at any distance,
    // where a fixed smoothstep width would crawl as the panel recedes.
    float aa = fwidth(sd) * 1.1;
    float body = 1.0 - smoothstep(-aa, aa, sd);
    if (body <= 0.001) discard;

    // A band sitting just inside the edge. This is the lit rim that makes the
    // panel read as a pane of glass rather than as a decal.
    float rim = 1.0 - smoothstep(0.0, 0.016, abs(sd + 0.008));

    /* The wireframe is lifted hard and the finished screen only a little. Both
       are drawn on a near-black ground so they sit in a dark room without a
       halo, but that ground is also the fog's colour — at depth, unlifted, a
       wireframe panel is literally indistinguishable from the air around it.
       The lift is applied here rather than in the artwork so the two states can
       be balanced against each other rather than against the canvas. */
    vec3 wireArt = texture2D(uWire, vUv, uBlur).rgb * 2.3;
    vec3 realArt = texture2D(uReal, vUv, uBlur).rgb * 1.22;
    vec3 art = mix(wireArt, realArt, uMorph);

    /* The pane itself. A panel has to read as a piece of lit glass before it
       reads as a picture — this is the body light in it, cooler at the bottom
       where the platform is not reaching. */
    art += mix(vec3(0.052, 0.046, 0.105), vec3(0.016, 0.018, 0.046), vUv.y);

    /* ---- Build sweep (mode 0) --------------------------------------------
       A slow pass across the panel with the content dim ahead of it and lit
       behind, so the interface reads as drawing itself in. Nine seconds a
       cycle and only a quarter-stop of dimming: the panel should look like it
       is being rendered, not like it is buffering. */
    float sweepAt = fract(uTime * 0.11 + uSeed);
    float built = smoothstep(sweepAt + 0.07, sweepAt - 0.03, vUv.x);
    float sweepEdge = exp(-pow((vUv.x - sweepAt) * 34.0, 2.0));
    float sweeping = step(uMode, 0.5);
    art *= mix(1.0, mix(0.74, 1.0, built), sweeping);

    /* ---- Caret (mode 1) ---------------------------------------------------
       For the code panel. Steps down the rows, blinks, and dims whatever sits
       to its right on the row it is on — a line being typed rather than a line
       that exists. The row pitch matches the artwork's own 23px leading. */
    float typing = step(0.5, uMode) * step(uMode, 1.5);
    float row = floor(mod(uTime * 0.6 + uSeed * 9.0, 9.0));
    float caretY = 0.885 - row * 0.082;
    float caretX = 0.10 + hash11(row + uSeed * 17.0) * 0.62;
    float onRow = 1.0 - smoothstep(0.0, 0.036, abs(vUv.y - caretY));
    art *= mix(1.0, mix(1.0, 0.18, onRow * step(caretX, vUv.x)), typing);
    float caret =
      (1.0 - smoothstep(0.0, 0.006, segment(vUv, vec2(caretX, caretY - 0.03), vec2(caretX, caretY + 0.03))))
      * step(0.5, fract(uTime * 1.5));

    /* ---- Row scan (mode 2) -----------------------------------------------
       For the list-shaped panels. A highlight resting on one row at a time, as
       though something were being selected. */
    float scanning = step(1.5, uMode);
    float scanRow = floor(mod(uTime * 0.42 + uSeed * 5.0, 4.0));
    float scanBand = exp(-pow((vUv.y - (0.30 + scanRow * 0.15)) * 22.0, 2.0));

    /* ---- The cursor -------------------------------------------------------
       Universal, and the single thing that does most of the work: a pointer
       travelling between waypoints, settling at each one and clicking. The
       easing is the tell — it leaves fast and arrives slow, the way a hand
       does, where a linear tween reads immediately as a machine. */
    float ct = uTime * 0.34 + uSeed * 11.0;
    float leg = floor(ct);
    float f = fract(ct);
    vec2 from = hash21(leg);
    vec2 to = hash21(leg + 1.0);
    // Kept off the panel's edges, so the pointer never sits half outside it.
    from = from * vec2(0.72, 0.66) + vec2(0.12, 0.16);
    to = to * vec2(0.72, 0.66) + vec2(0.12, 0.16);
    vec2 cur = mix(from, to, smoothstep(0.0, 0.58, f));

    // The arrow: a spine and a shorter barb, both thick lines. At the size a
    // panel is read on screen this carries better than a filled glyph, and it
    // costs two segment distances.
    vec2 q = vUv - cur;
    q.x *= uAspect;
    float arrow = min(
      segment(q, vec2(0.0), vec2(0.016, 0.030)),
      segment(q, vec2(0.004, 0.020), vec2(0.014, 0.021))
    );
    float pointer = 1.0 - smoothstep(0.004, 0.008, arrow);
    // A dark outline under it, so the cursor stays visible over light content.
    float pointerEdge = 1.0 - smoothstep(0.008, 0.012, arrow);

    // The click, and the ring it leaves. Fired just before the pointer sets off
    // again, which is what makes the next move read as a consequence of it.
    float clickT = smoothstep(0.80, 0.86, f);
    float ring = clickT * (1.0 - smoothstep(0.86, 1.0, f));
    float rd = length(q);
    float ripple = ring * exp(-pow((rd - clickT * 0.075) * 46.0, 2.0));

    // Sheen: one soft diagonal band crossing the panel, plus a slow holographic
    // banding. Both are deliberately under the threshold of "effect" — they
    // register as the surface being alive, not as something happening.
    float sheen = smoothstep(0.55, 1.0, sin(vUv.x * 2.6 - vUv.y * 1.4 + uTime * 0.42));
    art += vec3(0.55, 0.66, 1.0) * sheen * 0.05;
    art += uRim * 0.016 * sin(vUv.y * 34.0 - uTime * 1.1);

    vec3 col = art + uRim * rim * (1.1 + 0.5 * uMorph);

    /* Everything that is *running* is composited last, and all of it is scaled
       by uMorph: a wireframe has no cursor in it and nothing is being typed
       into a placeholder. The panels come to life as they resolve, which is the
       same beat the scroll is already driving. */
    col += uRim * sweepEdge * sweeping * uMorph * 0.55;
    col += uRim * scanBand * scanning * uMorph * 0.20;
    col *= mix(1.0, 1.0 - pointerEdge * 0.7, uMorph);
    col += vec3(1.0) * pointer * uMorph * 0.95;
    col += uRim * (caret * typing + ripple * 1.4) * uMorph;

    float fogF = smoothstep(uFogNear, uFogFar, vDepth);
    col = mix(col, uFog, fogF * 0.92);

    gl_FragColor = vec4(col, body * uOpacity * (1.0 - fogF * 0.8));
  }
`

/**
 * The room's contents, in orbit.
 *
 * Three rings at three depths, each turning at its own rate — that difference
 * in rate is the entire parallax effect; nothing is offset by hand. Radii are
 * elliptical (wider than deep) because the frame is, so a circular orbit would
 * have spent most of its time outside the near edges of a widescreen viewport.
 *
 * `appear` staggers the second half of the set in as the reader scrolls, which
 * is the brief's "additional floating cards appear" — they arrive on the
 * reader's own descent rather than on a timer.
 */
const RINGS = [
  { rx: 6.3, rz: 3.9, speed: 0.052, scale: 1.0, blurBase: 0.08 },
  { rx: 8.4, rz: 5.4, speed: -0.037, scale: 0.86, blurBase: 0.3 },
  { rx: 10.2, rz: 6.8, speed: 0.026, scale: 0.72, blurBase: 0.62 },
]

/**
 * How each kind behaves once it is running.
 *
 *   0 — build sweep. For the layout-shaped panels, where what you would
 *       actually watch happen is the page composing itself.
 *   1 — caret. The code panel only; nothing else has a text cursor in it.
 *   2 — row scan. For the list-shaped panels, where the thing that happens is
 *       a selection moving.
 *
 * The pointer runs on all twelve regardless — every one of these is a screen
 * someone is using.
 */
const MODE = { SWEEP: 0, CARET: 1, SCAN: 2 }

/** Slot layout. Ring, start angle, height, tilt, behaviour, and arrival. */
const SLOTS = [
  { kind: 'site', ring: 0, a: 0.35, y: 0.55, tilt: -0.1, mode: MODE.SWEEP, appear: 0 },
  { kind: 'code', ring: 0, a: 2.45, y: -0.75, tilt: 0.12, mode: MODE.CARET, appear: 0 },
  { kind: 'dash', ring: 0, a: 4.35, y: 1.15, tilt: -0.06, mode: MODE.SWEEP, appear: 0 },
  { kind: 'figma', ring: 1, a: 1.15, y: 1.95, tilt: 0.14, mode: MODE.SWEEP, appear: 0 },
  { kind: 'app', ring: 1, a: 3.05, y: -1.35, tilt: -0.16, mode: MODE.SCAN, appear: 0 },
  { kind: 'analytics', ring: 1, a: 5.05, y: 0.15, tilt: 0.08, mode: MODE.SWEEP, appear: 0 },
  { kind: 'system', ring: 2, a: 2.15, y: 2.75, tilt: -0.14, mode: MODE.SCAN, appear: 0.26 },
  { kind: 'ai', ring: 2, a: 3.55, y: -0.45, tilt: 0.16, mode: MODE.SCAN, appear: 0.34 },
  { kind: 'palette', ring: 2, a: 4.75, y: 1.65, tilt: -0.08, mode: MODE.SCAN, appear: 0.42 },
]

/** Aspect of the drawn artwork, carried through so panels are never stretched. */
const PANEL_ASPECT = 448 / 280
const PANEL_W = 2.62

export function HoloPanels({ env, quality }) {
  const { camera, size } = useThree()
  const group = useRef(null)

  const textures = useMemo(
    () => buildPanelTextures(quality.texWidth),
    [quality.texWidth],
  )
  useEffect(() => () => disposePanelTextures(textures), [textures])

  const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1), [])
  useEffect(() => () => geometry.dispose(), [geometry])

  /* On a phone the far ring is three postage stamps in a fog bank — it costs
     three draw calls and three texture uploads to say nothing. */
  const slots = useMemo(
    () => (quality.rings < 3 ? SLOTS.filter((s) => s.ring < quality.rings) : SLOTS),
    [quality.rings],
  )

  const items = useMemo(
    () =>
      slots.map((slot) => {
        const ring = RINGS[slot.ring]
        const pair = textures[slot.kind]
        const rim = slot.ring === 0 ? WARM : slot.ring === 1 ? COOL : WHITE
        return {
          slot,
          ring,
          material: new THREE.ShaderMaterial({
            vertexShader: PANEL_VERT,
            fragmentShader: PANEL_FRAG,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            uniforms: {
              uWire: { value: pair.wire },
              uReal: { value: pair.real },
              uMorph: { value: 0 },
              uOpacity: { value: 0 },
              uBlur: { value: ring.blurBase },
              uTime: { value: 0 },
              uAspect: { value: PANEL_ASPECT },
              uRadius: { value: 0.055 },
              // The panel's whole personality: which of the three behaviours
              // it runs, and the phase that keeps it out of step with its
              // eleven neighbours. Derived from the slot rather than random,
              // so a panel looks the same on every load.
              uMode: { value: slot.mode },
              uSeed: { value: (slot.a * 3.7 + slot.ring * 1.9) % 1 },
              uRim: { value: rim.clone().multiplyScalar(0.5) },
              uFog: { value: FOG.clone() },
              uFogNear: { value: 9 },
              uFogFar: { value: 34 },
            },
          }),
        }
      }),
    [slots, textures],
  )

  useEffect(
    () => () => items.forEach((it) => it.material.dispose()),
    [items],
  )

  /* Reused across the frame loop so the panels allocate nothing per frame. */
  const scratch = useMemo(
    () => ({ v: new THREE.Vector3(), look: new THREE.Vector3() }),
    [],
  )

  useFrame(() => {
    const g = group.current
    if (!g) return
    const { p, flight: fly, reveal, mx, my, t } = env

    /* The composition's focal plane sits on the mark. Everything the brief
       calls depth of field falls out of the distance from it. */
    const focal = camera.position.distanceTo(scratch.v.set(0, LOGO_Y, 0))

    /* The slots are laid out for a widescreen frame. On a narrow one the
       orbits are drawn in rather than the group being scaled — the panels'
       own positions have to stay in world space, because the legibility term
       below projects them through the camera. */
    const spread = size.width < 720 ? 0.74 : size.width < 1100 ? 0.88 : 1

    for (let i = 0; i < items.length; i++) {
      const { slot, ring, material } = items[i]
      const mesh = g.children[i]
      if (!mesh) continue

      /* ---- Orbit ------------------------------------------------------- */
      // Scroll contracts the rings and spreads them vertically — the "gentle
      // rearrangement" — while the pointer adds a small lateral lean so the
      // whole formation banks with the cursor rather than each card doing so
      // on its own.
      const angle = slot.a + t * ring.speed + p * 0.55 * Math.sign(ring.speed)

      /* Then the room opens. Up to the midpoint the rings draw in, which is
         what makes the composition tighten as the reader settles into it; past
         it they blow outward faster than the camera closes, so the flight goes
         *between* the panels rather than through them. Getting this wrong is
         the difference between flying into a studio and driving into a wall. */
      const gather = 1 - p * 0.3 + Math.pow(fly, 2.1) * 2.4
      const rx = ring.rx * gather
      const rz = ring.rz * gather

      const x =
        (Math.cos(angle) * rx + mx * 0.5 * (slot.ring + 1) * 0.4) * spread
      const z = Math.sin(angle) * rz * spread
      const y =
        (slot.y * (1 + p * 0.45) +
          Math.sin(t * 0.35 + slot.a * 2.1) * 0.22 +
          my * 0.34 * (slot.ring + 1) * 0.3) *
        spread

      mesh.position.set(x, y, z)

      /* ---- Facing ------------------------------------------------------- */
      // Aimed at a point short of the camera rather than at the camera itself.
      // Panels that face the lens exactly read as stickers on the glass; this
      // fans them slightly, so the room has a geometry you can feel.
      scratch.look.copy(camera.position).multiplyScalar(0.62)
      mesh.lookAt(scratch.look)
      mesh.rotateZ(slot.tilt + mx * 0.06)
      mesh.rotateX(my * 0.09)

      const s = PANEL_W * ring.scale * (1 + p * 0.08) * spread
      mesh.scale.set(s, s / PANEL_ASPECT, 1)

      /* ---- Presence ----------------------------------------------------- */
      const u = material.uniforms
      u.uTime.value = t

      // Wireframes resolve into finished interfaces across the first two
      // thirds of the hero's scroll, each ring a beat behind the one inside it
      // so the room resolves outward instead of all at once.
      const morphStart = 0.06 + slot.ring * 0.07
      u.uMorph.value = smoothstep(morphStart, morphStart + 0.42, p)

      // Arrival. `appear` cards scale up out of nothing as they fade in.
      const born = slot.appear === 0 ? 1 : smoothstep(slot.appear, slot.appear + 0.14, p)

      /* Legibility, and the reason the copy never needs a plate behind it: a
         panel is dimmed and defocused by how close it lands to the centre of
         the frame, where the reader is looking. It is measured in screen space
         rather than world space, so it holds at every aspect ratio — and
         because the same term also drives the blur, it reads as the camera
         being focused on the words rather than as a panel being hidden. */
      scratch.v.copy(mesh.position).project(camera)
      const centre =
        1 -
        Math.min(
          1,
          Math.hypot(scratch.v.x / 0.62, scratch.v.y / 0.78),
        )
      // Squared, so the falloff is concentrated where the type actually is
      // rather than dimming the whole near ring. The coefficient was 0.82,
      // which cleared the copy beautifully and left the room looking empty —
      // the panels are the argument this hero is making and they have to be
      // legible as interfaces, not merely present as shapes.
      const clearing = 1 - centre * centre * 0.72

      u.uOpacity.value = born * clearing * (0.9 - slot.ring * 0.06) * reveal

      // Distance from the focal plane, in metres, mapped onto the mip chain.
      const dist = Math.abs(mesh.position.distanceTo(camera.position) - focal)
      // Capped at 2.2 rather than 3.2: past about two mip levels a 448px panel
      // is a coloured smudge, which is defocus rather than depth of field.
      u.uBlur.value = Math.min(2.2, ring.blurBase + dist * 0.055 + centre * 0.7)

      /* Anchors for the connection lines, in world space. Written into vectors
         the panels own, never allocated per frame. `alive` travels alongside so
         a run into a card that has not arrived yet stays dark. */
      const anchor =
        env.anchors[i] || (env.anchors[i] = new THREE.Vector3())
      anchor.copy(mesh.position)
      env.alive[i] = born * clearing
    }
  })

  return (
    <group ref={group}>
      {items.map(({ slot, material }) => (
        <mesh
          key={slot.kind}
          geometry={geometry}
          material={material}
          frustumCulled={false}
        />
      ))}
    </group>
  )
}

/* ========================================================================== */
/*  The mark                                                                  */
/* ========================================================================== */

/**
 * The G10X arrow, in chrome under glass, above its own pool of light.
 *
 * Three shells rather than one material, because "glass and chrome" is two
 * materials and pretending otherwise reads as plastic:
 *
 *   The core is polished metal. It carries the reflections, so it is the only
 *   thing in the scene that actually needs the environment.
 *
 *   The shell is a slightly larger, barely-there gold glass, drawn without
 *   depth writes so the chrome reads through it.
 *
 *   The halo is an additive sprite behind both. It stands in for bloom — the
 *   scene ships no post-processing pass, because a full-screen composite at
 *   100vh costs more than everything else in this file put together, and a
 *   correctly falling-off sprite behind the one emissive object is
 *   indistinguishable from it at this scale.
 */
export function LogoCore({ env, geometry, glow }) {
  const core = useRef(null)
  const shell = useRef(null)
  const halo = useRef(null)

  useFrame(() => {
    const { settle, flight: fly, fit, aimX, aimBaseY, t } = env
    const g = core.current
    if (!g) return

    /* One slow turn, and nothing else.
       The cursor used to bias the spin and add a lean. It is gone: the mark is
       the one fixed thing in the composition and a logo that swings toward the
       pointer reads as a toy rather than as an object suspended in a room. The
       room still answers the cursor — the panels lean, the rings gimbal, the
       motes drift — so the parallax is intact around a mark that does not move.

       It turns faster while it is still close, which is what stops the opening
       frame from reading as a still. */
    const spin = t * (0.24 + (1 - settle) * 0.34)
    const lean = Math.sin(t * 0.5) * 0.05

    g.rotation.y += (spin - g.rotation.y) * 0.06
    g.rotation.x += (lean - g.rotation.x) * 0.06

    /**
     * The mark's whole journey, on one axis.
     *
     * It opens at `NEAR_Z`, close enough to the lens that it and its rings fill
     * the frame, and travels back to the origin as the reader scrolls, arriving
     * at its resting height above the writing just as the writing finishes
     * assembling. Nothing is scaled: it is the same object the whole way,
     * moving, which is why it reads as a camera move rather than as a logo
     * being resized.
     *
     * Then the flight lifts it out of the top of the frame, so the camera
     * passes beneath it rather than into it. It is the object the reader has
     * been looking at for the whole hero — the shot has to release it
     * deliberately, not clip through it.
     *
     * X and Y are hung off the camera's own aim rather than fixed in world
     * space, which is what nails the mark to one spot on screen. The camera
     * still parallaxes with the pointer; the mark rides along with it, so it
     * stays dead centre while everything around it slides.
     */
    g.position.z = (1 - settle) * NEAR_Z
    g.position.x = aimX
    g.position.y =
      aimBaseY +
      (LOGO_Y - LOGO_Y * 0.3) * settle +
      Math.sin(t * 0.62) * 0.14 * settle +
      fly * 2.6

    if (shell.current) {
      shell.current.rotation.copy(g.rotation)
      shell.current.position.copy(g.position)
    }
    if (halo.current) {
      // Travels with the mark, half a unit behind it, so the glow stays behind
      // the object rather than swelling past it as the mark comes forward.
      halo.current.position.set(g.position.x, g.position.y, g.position.z - 0.5)
      // The halo swells as the reader arrives, which is what sells the mark as
      // a light source rather than as a lit object.
      /* Sized against the mark, not against the frame. At 7.4 the halo was six
         times the arrow and the arrow read as a bright smear inside it — the
         glow has to say "this is lit" without becoming the thing you see. */
      const s = (5.2 + Math.sin(t * 0.8) * 0.2 + fly * 4.2) * fit
      halo.current.scale.set(s, s, 1)
      halo.current.material.opacity = 0.42 + fly * 0.34
    }
  })

  return (
    <group>
      <mesh ref={halo} renderOrder={-1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={glow}
          transparent
          opacity={0.5}
          depthWrite={false}
          depthTest={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      <mesh ref={core} geometry={geometry} castShadow={false}>
        {/* Not metalness 1. Fully metallic means zero diffuse, so the mark can
            only ever be as bright as what surrounds it — and what surrounds it
            is a dark room, which rendered it as a black silhouette with a lit
            edge. Backing off to 0.82 lets the ambient and the key reach it, and
            a low emissive keeps it from ever going fully dark as it turns away
            from the lightformers. It still reads as chrome; it just reads as
            chrome that is switched on. */}
        <meshPhysicalMaterial
          color="#e6e2f4"
          metalness={0.82}
          roughness={0.11}
          envMapIntensity={3.2}
          emissive={LAB.warm}
          emissiveIntensity={0.1}
          clearcoat={1}
          clearcoatRoughness={0.06}
        />
      </mesh>

      <mesh ref={shell} geometry={geometry} scale={1.16}>
        <meshPhysicalMaterial
          color={LAB.warmBright}
          transparent
          opacity={0.14}
          metalness={0.2}
          roughness={0.05}
          transmission={0}
          clearcoat={1}
          side={THREE.DoubleSide}
          depthWrite={false}
          envMapIntensity={2.6}
        />
      </mesh>
    </group>
  )
}

/**
 * The shaft of light the mark stands in.
 *
 * An open cylinder with an additive shader: brightest where you look through
 * the most of it and softest at the silhouette, which is how a real volume of
 * lit air behaves and the reason this reads as a beam rather than as a cone of
 * plastic. It stretches as the platform expands, so the two move as one object.
 */
const SHAFT_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`

const SHAFT_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    float facing = abs(dot(normalize(vNormal), normalize(vView)));
    // Optical depth: longest through the middle of the volume, nothing at the
    // silhouette. Raised to a power so the falloff has a shoulder.
    float body = pow(facing, 1.35);
    // Bright at the source, gone by the floor.
    float fall = pow(vUv.y, 1.9);
    // Slow banding, so the beam has motes in it.
    float drift = 0.86 + 0.14 * sin(vUv.y * 22.0 - uTime * 0.9);

    float a = body * fall * drift * uIntensity;
    gl_FragColor = vec4(uColor * a, a);
  }
`

export function LightShaft({ env }) {
  const mesh = useRef(null)
  const material = useRef(null)

  useFrame(() => {
    if (!material.current) return
    material.current.uniforms.uTime.value = env.t
    // The beam widens and brightens into the flight — by the end the camera is
    // inside it, which is what the light filling the frame actually is.
    material.current.uniforms.uIntensity.value =
      (0.5 + env.flight * 1.1) * env.reveal
    if (mesh.current) {
      const s = 1 + env.flight * 2.6
      mesh.current.scale.set(s, 1, s)
    }
  })

  const height = LOGO_Y - FLOOR_Y

  return (
    <mesh
      ref={mesh}
      position={[0, FLOOR_Y + height / 2, 0]}
      renderOrder={-1}
    >
      {/* Open-ended: a capped cylinder would show its lid as a hard disc. */}
      <cylinderGeometry args={[0.55, 2.6, height, 48, 1, true]} />
      <shaderMaterial
        ref={material}
        vertexShader={SHAFT_VERT}
        fragmentShader={SHAFT_FRAG}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
        uniforms={{
          uColor: { value: WARM_BRIGHT.clone() },
          uIntensity: { value: 0.5 },
          uTime: { value: 0 },
        }}
      />
    </mesh>
  )
}

/* ========================================================================== */
/*  The platform                                                              */
/* ========================================================================== */

/**
 * The holographic disc the mark is suspended over.
 *
 * Rings and spokes are drawn into one texture rather than built as geometry —
 * sixty hairlines for one draw call. It turns slowly against the mark's own
 * rotation, and expands as the reader scrolls, which is the single clearest
 * signal that the room is opening up rather than merely being flown through.
 */
export function Platform({ env, platformTex, glow }) {
  const disc = useRef(null)
  const rim = useRef(null)
  const pool = useRef(null)

  useFrame(() => {
    const { p, flight: fly, reveal, t } = env
    /* The platform opens with the flight rather than with raw scroll, so the
       floor rushes outward at the same rate the camera falls toward it. By the
       end it is wider than the frame and the reader is inside it. */
    const open = 1 + p * 0.35 + Math.pow(fly, 1.8) * 2.2
    if (disc.current) {
      disc.current.rotation.z = -t * 0.06
      disc.current.scale.set(open, open, 1)
      disc.current.material.opacity = (0.72 + fly * 0.24) * reveal
    }
    if (rim.current) {
      rim.current.rotation.z = t * 0.11
      rim.current.scale.set(open, open, 1)
      rim.current.material.opacity = 0.9 * reveal
    }
    if (pool.current) {
      const s = 13 + fly * 22
      pool.current.scale.set(s, s, 1)
      pool.current.material.opacity = 0.42 * reveal
    }
  })

  return (
    <group position={[0, FLOOR_Y + 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      {/* Light pooled on the floor, under everything else. */}
      <mesh ref={pool} position={[0, 0, -0.02]} renderOrder={-3}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={glow}
          transparent
          opacity={0.42}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      <mesh ref={disc} renderOrder={-2}>
        <planeGeometry args={[11.6, 11.6]} />
        <meshBasicMaterial
          map={platformTex}
          transparent
          opacity={0.72}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      {/* Machined outer rim. The one piece of real metal at floor level, so the
          disc has a physical edge instead of dissolving into its own glow. */}
      <mesh ref={rim} position={[0, 0, 0.01]}>
        <ringGeometry args={[5.62, 5.72, 128]} />
        <meshStandardMaterial
          color={LAB.warmBright}
          metalness={1}
          roughness={0.2}
          emissive={LAB.warm}
          emissiveIntensity={0.55}
          side={THREE.DoubleSide}
          transparent
          opacity={0.9}
        />
      </mesh>
    </group>
  )
}

/* ========================================================================== */
/*  Chrome rings                                                              */
/* ========================================================================== */

/**
 * Three metal rings around the mark, on three axes.
 *
 * They are the part of the room that answers the cursor most directly: each
 * takes the pointer at a different weight and sign, so moving the mouse turns
 * them against one another like a gimbal rather than sliding them all the same
 * way. Damped, so they carry inertia and never snap.
 */
const RING_SPECS = [
  { r: 1.05, tube: 0.013, tilt: [1.35, 0, 0.2], gain: 0.5, spin: 0.09, color: LAB.warmBright },
  { r: 1.36, tube: 0.0095, tilt: [1.1, 0.5, -0.35], gain: -0.34, spin: -0.06, color: LAB.white },
  { r: 0.78, tube: 0.016, tilt: [0.55, 0.3, 0.9], gain: 0.72, spin: 0.13, color: LAB.coolBright },
]

export function ChromeRings({ env }) {
  const group = useRef(null)

  useFrame(() => {
    const g = group.current
    if (!g) return
    const { mx, my, t, settle, flight: fly, fit, aimX, aimBaseY } = env

    RING_SPECS.forEach((spec, i) => {
      const ring = g.children[i]
      if (!ring) return
      const wantY = spec.tilt[1] + t * spec.spin + mx * spec.gain
      const wantX = spec.tilt[0] + my * spec.gain * 0.6
      ring.rotation.y += (wantY - ring.rotation.y) * 0.05
      ring.rotation.x += (wantX - ring.rotation.x) * 0.05
      ring.rotation.z = spec.tilt[2]
      /* The rings are the gate. They open faster than the camera closes, so
         the flight passes between them — and because they are the nearest
         objects to the lens by the end, they are what actually sells the
         forward motion. Cubed rather than squared: they should still be a
         tight gimbal around the mark while the reader is reading, and only
         become the gate in the last third. */
      ring.scale.setScalar((1 + Math.pow(fly, 2.6) * 4.2) * fit)
      // Full from the first frame. The rings are the mark's own gimbal and
      // they open with it — fading them in with the room would have left the
      // opening shot as a bare arrow in a void.
      ring.material.opacity = 1
    })
    /* Identical to the mark's own travel in `LogoCore`. They are one object
       in two files, so if either of these lines changes the other has to. */
    g.position.z = (1 - settle) * NEAR_Z
    g.position.x = aimX
    g.position.y = aimBaseY + (LOGO_Y - LOGO_Y * 0.3) * settle + fly * 2.6
  })

  return (
    <group ref={group}>
      {RING_SPECS.map((spec, i) => (
        <mesh key={i} rotation={spec.tilt}>
          <torusGeometry args={[spec.r, spec.tube, 12, 128]} />
          <meshStandardMaterial
            color={spec.color}
            metalness={1}
            roughness={0.14}
            emissive={spec.color}
            emissiveIntensity={0.28}
            transparent
            opacity={1}
          />
        </mesh>
      ))}
    </group>
  )
}

/* ========================================================================== */
/*  Connection lines                                                          */
/* ========================================================================== */

/** Which panels are wired to which. Read as indices into the visible slot set. */
const WIRING = [
  [0, 1],
  [1, 2],
  [0, 3],
  [3, 4],
  [4, 5],
  [2, 5],
  [1, 6],
  [3, 7],
  [5, 8],
  [7, 9],
  [8, 10],
  [9, 11],
]

const SEGMENTS = 14

const LINE_VERT = /* glsl */ `
  attribute float aT;
  attribute float aLine;
  attribute float aAlive;

  uniform float uTime;

  varying float vGlow;
  varying float vAlive;

  void main() {
    // One pulse per line, phase-offset by the line's index so the room reads as
    // a system passing traffic rather than as a metronome.
    float head = fract(uTime * 0.17 + aLine * 0.137);
    float d = aT - head;
    d -= floor(d + 0.5);                       // shortest distance on the loop
    vGlow = exp(-d * d * 210.0);
    vAlive = aAlive;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const LINE_FRAG = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uPulse;
  uniform float uOpacity;

  varying float vGlow;
  varying float vAlive;

  void main() {
    vec3 col = mix(uBase, uPulse, vGlow);
    float a = (0.13 + vGlow * 0.87) * uOpacity * vAlive;
    gl_FragColor = vec4(col, a);
  }
`

/**
 * The wiring between panels.
 *
 * Rebuilt from the panels' live positions every frame rather than parented to
 * them, which is what lets a line join two objects orbiting at different rates
 * and stay attached to both. Each run is subdivided and bowed toward the mark,
 * so the room's connections curve around its centre instead of cutting across
 * it.
 *
 * The whole set is one geometry and one draw call; the cost is writing about a
 * thousand floats per frame, which is nothing next to a mesh per line.
 */
export function ConnectionLines({ env, count }) {
  const geometry = useMemo(() => {
    const links = WIRING.filter(([a, b]) => a < count && b < count)
    const verts = links.length * SEGMENTS * 2
    const positions = new Float32Array(verts * 3)
    const ts = new Float32Array(verts)
    const ids = new Float32Array(verts)
    const alive = new Float32Array(verts)

    let v = 0
    links.forEach((_, li) => {
      for (let s = 0; s < SEGMENTS; s++) {
        // Each segment is a pair, so the strip can be drawn as LineSegments —
        // one buffer, no index, no per-line object.
        ts[v] = s / SEGMENTS
        ids[v] = li
        alive[v] = 0
        v++
        ts[v] = (s + 1) / SEGMENTS
        ids[v] = li
        alive[v] = 0
        v++
      }
    })

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aT', new THREE.BufferAttribute(ts, 1))
    geo.setAttribute('aLine', new THREE.BufferAttribute(ids, 1))
    geo.setAttribute('aAlive', new THREE.BufferAttribute(alive, 1))
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40)
    geo.userData.links = links
    return geo
  }, [count])

  useEffect(() => () => geometry.dispose(), [geometry])

  const material = useRef(null)
  const scratch = useMemo(() => new THREE.Vector3(), [])

  useFrame(() => {
    const anchors = env.anchors
    if (!anchors.length) return

    const links = geometry.userData.links
    const pos = geometry.attributes.position
    const alive = geometry.attributes.aAlive
    const arr = pos.array
    const av = alive.array

    let v = 0
    for (let li = 0; li < links.length; li++) {
      const [ai, bi] = links[li]
      const A = anchors[ai]
      const B = anchors[bi]
      if (!A || !B) {
        // Slots that have not arrived yet leave their run collapsed and dark
        // rather than drawn to the origin.
        for (let s = 0; s < SEGMENTS * 2; s++, v++) av[v] = 0
        continue
      }
      // A run is only as visible as the dimmer of the two cards it joins, so
      // the wiring arrives with the components rather than ahead of them.
      const live = Math.min(env.alive[ai] ?? 1, env.alive[bi] ?? 1)

      for (let s = 0; s < SEGMENTS; s++) {
        for (let e = 0; e < 2; e++) {
          const t = (s + e) / SEGMENTS
          scratch.lerpVectors(A, B, t)
          // Bow the run toward the mark. A straight chord between two orbiting
          // panels reads as a strut; a curve reads as a signal path.
          const bulge = Math.sin(t * Math.PI) * 0.34
          scratch.x *= 1 - bulge * 0.5
          scratch.z *= 1 - bulge * 0.5
          scratch.y += (LOGO_Y - scratch.y) * bulge * 0.42

          const j = v * 3
          arr[j] = scratch.x
          arr[j + 1] = scratch.y
          arr[j + 2] = scratch.z
          av[v] = live
          v++
        }
      }
    }

    pos.needsUpdate = true
    alive.needsUpdate = true

    if (material.current) {
      material.current.uniforms.uTime.value = env.t
      // The wiring lights up as the interfaces resolve — connections between
      // finished components, not between placeholders.
      material.current.uniforms.uOpacity.value = (0.3 + env.p * 0.55) * env.reveal
    }
  })

  return (
    <lineSegments geometry={geometry} frustumCulled={false} renderOrder={2}>
      <shaderMaterial
        ref={material}
        vertexShader={LINE_VERT}
        fragmentShader={LINE_FRAG}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
        uniforms={{
          uTime: { value: 0 },
          uOpacity: { value: 0.3 },
          uBase: { value: new THREE.Color('#3a2568') },
          uPulse: { value: WARM_BRIGHT.clone() },
        }}
      />
    </lineSegments>
  )
}

/* ========================================================================== */
/*  Motes                                                                     */
/* ========================================================================== */

const MOTE_VERT = /* glsl */ `
  attribute float aSeed;
  attribute float aScale;
  attribute vec3 aDrift;
  attribute vec3 color;

  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uPixelRatio;
  uniform float uSize;

  varying vec3 vColor;
  varying float vFade;

  void main() {
    vec3 pos = position;

    // Slow three-axis drift. Different frequencies per axis, so the cloud never
    // finds a beat.
    pos.x += sin(uTime * aDrift.x + aSeed * 6.283) * 0.9;
    pos.y += sin(uTime * aDrift.y + aSeed * 12.566) * 0.7;
    pos.z += cos(uTime * aDrift.z + aSeed * 3.141) * 0.9;

    // Cursor wake. Nearer motes are pulled harder, which reads as the pointer
    // having a presence in the room rather than as a uniform offset.
    float depth = smoothstep(-14.0, 6.0, pos.z);
    pos.x += uPointer.x * 1.9 * depth;
    pos.y += uPointer.y * 1.3 * depth;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    float dist = -mv.z;
    gl_PointSize = uSize * aScale * uPixelRatio / dist;
    gl_PointSize = min(gl_PointSize, 9.0 * uPixelRatio);

    vColor = color;
    // Fade at both ends: nothing pops in at the far plane, nothing smears
    // across the lens at the near one.
    vFade = smoothstep(46.0, 26.0, dist) * smoothstep(2.0, 6.0, dist);
  }
`

const MOTE_FRAG = /* glsl */ `
  uniform float uOpacity;

  varying vec3 vColor;
  varying float vFade;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    // Soft core with a wide skirt — the difference between a particle and a
    // speck of light.
    float a = smoothstep(0.5, 0.0, d);
    a = pow(a, 1.7);
    gl_FragColor = vec4(vColor, a * vFade * uOpacity);
  }
`

/** Glowing dust through the whole volume, reacting to the cursor. */
export function Motes({ env, count = 1100 }) {
  const material = useRef(null)

  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const drift = new Float32Array(count * 3)
    const seeds = new Float32Array(count)
    const scales = new Float32Array(count)

    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const j = i * 3
      positions[j] = (Math.random() - 0.5) * 34
      positions[j + 1] = (Math.random() - 0.5) * 17
      positions[j + 2] = -18 + Math.random() * 26

      drift[j] = 0.1 + Math.random() * 0.28
      drift[j + 1] = 0.08 + Math.random() * 0.24
      drift[j + 2] = 0.06 + Math.random() * 0.2

      // Mostly gold, some white, a few blue. A even three-way split reads as
      // confetti; this reads as one warm room with cool highlights in it.
      const r = Math.random()
      c.copy(r < 0.6 ? WARM : r < 0.86 ? WHITE : COOL)
      colors[j] = c.r
      colors[j + 1] = c.g
      colors[j + 2] = c.b

      seeds[i] = Math.random()
      scales[i] = 0.35 + Math.random() * Math.random() * 1.5
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aDrift', new THREE.BufferAttribute(drift, 3))
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1))
    // Displaced in the vertex shader, so three cannot know the real bounds.
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 34)
    return geo
  }, [count])

  useEffect(() => () => geometry.dispose(), [geometry])

  useFrame((state) => {
    const u = material.current?.uniforms
    if (!u) return
    u.uTime.value = env.t
    u.uPixelRatio.value = state.gl.getPixelRatio()
    u.uPointer.value.set(env.mx, -env.my)
    // Never fully absent: a trace of dust in the opening frame is what stops
    // the black behind the mark from reading as a blank canvas rather than a
    // room the reader has not reached yet.
    u.uOpacity.value = 0.72 * (0.18 + 0.82 * env.reveal)
  })

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={material}
        vertexShader={MOTE_VERT}
        fragmentShader={MOTE_FRAG}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
        uniforms={{
          uTime: { value: 0 },
          uPointer: { value: new THREE.Vector2() },
          uPixelRatio: { value: 1 },
          uSize: { value: 34 },
          uOpacity: { value: 0.72 },
        }}
      />
    </points>
  )
}

/* ========================================================================== */
/*  Room                                                                      */
/* ========================================================================== */

/**
 * Light streaks crossing the far wall.
 *
 * Four elongated additive planes at different depths and rates. They exist for
 * one reason: the brief asks for no empty space, and the far background of a
 * fogged room is the only place a scene like this can go dead. Slow enough that
 * you notice them only after the mark has your attention.
 */
export function LightStreaks({ env, glow }) {
  const group = useRef(null)

  const streaks = useMemo(
    () => [
      { y: 3.9, z: -15, w: 15, speed: 0.42, color: LAB.warm, o: 0.2 },
      { y: -2.4, z: -12.5, w: 11, speed: -0.3, color: LAB.cool, o: 0.16 },
    ],
    [],
  )

  useFrame(() => {
    const g = group.current
    if (!g) return
    streaks.forEach((s, i) => {
      const m = g.children[i]
      if (!m) return
      // Wrapped through a fixed span so a streak leaving one edge is already
      // re-entering at the other — no pop, and no bookkeeping.
      const span = 46
      m.position.x = (((env.t * s.speed + i * 11) % span) + span) % span - span / 2
      m.material.opacity = s.o * env.reveal
    })
  })

  return (
    <group ref={group}>
      {streaks.map((s, i) => (
        <mesh key={i} position={[0, s.y, s.z]}>
          <planeGeometry args={[s.w, 0.5]} />
          <meshBasicMaterial
            map={glow}
            color={s.color}
            transparent
            opacity={s.o}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  )
}

/**
 * The floor.
 *
 * Two surfaces stacked: a reflector that picks up the mark, the rings and the
 * panels, and a holographic grid sitting a hair above it. The reflection is the
 * single most expensive thing in the scene — it is a second render of the whole
 * room — so it is resolution-capped and dropped entirely on the low-power path,
 * where the grid and the platform's own glow carry the floor on their own.
 *
 * Two notes on drei's Grid, both easy to get wrong and both load-bearing here:
 *  - It needs no rotation to lie flat; its vertex shader already swizzles the
 *    plane's `position.xzy`.
 *  - That swizzle mirrors the face winding, which is why it defaults to
 *    `BackSide`.
 */
export function LabFloor({ env, reflective }) {
  const grid = useRef(null)

  useFrame(() => {
    if (!grid.current) return
    // The grid streams toward the reader as the camera pushes in, so the floor
    // reports the motion the camera is making.
    const CELL = 1.5
    grid.current.position.z = ((env.t * 0.35 + env.p * 9) % CELL) - CELL
  })

  return (
    <group position={[0, FLOOR_Y, 0]}>
      {reflective && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
          <planeGeometry args={[70, 70]} />
          <MeshReflectorMaterial
            resolution={512}
            mixBlur={1.1}
            mixStrength={9}
            blur={[420, 130]}
            mirror={0.42}
            depthScale={1.1}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.35}
            color="#050810"
            metalness={0.86}
            roughness={0.78}
          />
        </mesh>
      )}

      <Grid
        ref={grid}
        args={[70, 70]}
        side={THREE.DoubleSide}
        cellSize={1.5}
        cellThickness={0.55}
        cellColor="#2a1c50"
        sectionSize={7.5}
        sectionThickness={1.15}
        sectionColor={LAB.warm}
        fadeDistance={38}
        fadeStrength={1.5}
        infiniteGrid
        followCamera={false}
      />
    </group>
  )
}

