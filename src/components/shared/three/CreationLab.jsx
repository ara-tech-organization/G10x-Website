import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { createArrowGeometry } from './geometry'
import { LAB, createGlowTexture, createPlatformTexture } from './labKit'
import {
  ChromeRings,
  ConnectionLines,
  HoloPanels,
  LabFloor,
  LightShaft,
  LightStreaks,
  LOGO_Y,
  LogoCore,
  Motes,
  Platform,
} from './LabParts'

/**
 * The creation lab — the About page's hero environment.
 *
 * A room rather than a background. The G10X mark hangs in chrome and glass over
 * a holographic platform, twelve interfaces the studio actually builds orbit it
 * at three depths, and the whole thing is wired together with signal runs that
 * follow the panels as they move. Scrolling walks the camera into it; the
 * cursor turns it.
 *
 * Nothing here is a screenshot. Every interface in the room is drawn with the
 * 2D canvas API at mount (see `labKit.js`), which is why a scene this dense
 * ships no image bytes at all.
 *
 * There is no post-processing pass. Bloom, depth of field and ambient occlusion
 * are asked for by the brief and are all present, but each is produced where it
 * is cheapest rather than by compositing the whole frame a second time at
 * 100vh: bloom is additive falloff on the emissive objects, depth of field is a
 * mip bias in the panel shader, and the occlusion is baked into the panel
 * artwork and carried by the fog. On a hero this large that decision is worth
 * roughly half the frame budget.
 *
 * Default-exported and consumed through React.lazy, so three.js lands in its
 * own chunk and never blocks first paint.
 */
export default function CreationLab({ scroll, pointer, quality, active = true }) {
  /* The one object every part of the scene reads. Written once per frame by
     the rig below and never through React, so a pointer move costs no render.
       p      — eased scroll through the hero, 0..1
       flight — `p` re-shaped into the fly-through curve, 0..1. Anything that
                should accelerate with the camera reads this rather than `p`.
       mx     — eased pointer x, -1..1
       my     — eased pointer y, -1..1
       t      — elapsed seconds
       anchors / alive — live panel positions and their fade, for the wiring */
  const env = useMemo(
    () => ({ p: 0, flight: 0, mx: 0, my: 0, t: 0, anchors: [], alive: [] }),
    [],
  )

  const logoGeometry = useMemo(
    () => createArrowGeometry({ depth: 0.3, bevel: 0.05, scale: 1.12 }),
    [],
  )
  const platformTex = useMemo(() => createPlatformTexture(quality.platformTex), [
    quality.platformTex,
  ])
  const glowTex = useMemo(() => createGlowTexture(256), [])

  /* Created outside the reconciler, so released by hand — r3f only disposes
     what it made itself. */
  useEffect(
    () => () => {
      logoGeometry.dispose()
      platformTex.dispose()
      glowTex.dispose()
    },
    [logoGeometry, platformTex, glowTex],
  )

  return (
    <Canvas
      dpr={quality.dpr}
      frameloop={active ? 'always' : 'never'}
      gl={{
        antialias: quality.antialias,
        alpha: true,
        powerPreference: 'high-performance',
        stencil: false,
        depth: true,
      }}
      camera={{ position: [0, 0.6, 14.2], fov: 42, near: 0.1, far: 80 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        // Slightly hot on purpose. The additive glows are the scene's stand-in
        // for a bloom pass, and ACES rolls their highlights off gracefully.
        gl.toneMappingExposure = 1.16
      }}
      style={{ pointerEvents: 'none' }}
    >
      {/* Depth fog. The far wall of the room, and the reason nothing needs a
          hard far plane or culling. */}
      <fog attach="fog" args={[LAB.fog, 13, 44]} />

      <Rig env={env} scroll={scroll} pointer={pointer} />

      {/* ---- Light -------------------------------------------------------- */}
      {/* The chrome is what sells the mark, and chrome reflects an environment
          rather than a light. This one is built out of four emissive cards
          inside the scene and baked to a cube once (`frames={1}`), so there is
          no HDRI to fetch and no per-frame cost — a studio in 128 pixels. */}
      <Environment resolution={quality.envRes} frames={1}>
        <Lightformer
          form="rect"
          intensity={3.4}
          color={LAB.warmBright}
          position={[-6, 5, -3]}
          scale={[10, 10, 1]}
          rotation={[0, Math.PI / 2.6, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.1}
          color={LAB.coolBright}
          position={[7, 2, -4]}
          scale={[9, 9, 1]}
          rotation={[0, -Math.PI / 2.6, 0]}
        />
        <Lightformer
          form="circle"
          intensity={2.8}
          color={LAB.white}
          position={[0, 8, 2]}
          scale={[7, 7, 1]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Bounce off the platform, so the underside of the mark is not dead. */}
        <Lightformer
          form="rect"
          intensity={1.1}
          color={LAB.warm}
          position={[0, -5, 1]}
          scale={[12, 6, 1]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>

      <ambientLight intensity={0.38} />
      {/* Key, from above and slightly forward — the light the mark hangs in. */}
      <spotLight
        position={[0, 9, 5]}
        angle={0.75}
        penumbra={1}
        intensity={95}
        distance={26}
        color={LAB.warmBright}
      />
      {/* Rim, from behind, cool. It is what separates the mark from the fog. */}
      <pointLight
        position={[-4, 1.5, -7]}
        intensity={42}
        distance={22}
        color={LAB.cool}
      />
      <pointLight
        position={[5.5, -1, 4]}
        intensity={22}
        distance={20}
        color={LAB.white}
      />

      {/* ---- The room ----------------------------------------------------- */}
      <LabFloor env={env} reflective={quality.reflective} />
      <LightStreaks env={env} glow={glowTex} />
      <Platform env={env} platformTex={platformTex} glow={glowTex} />
      <LightShaft env={env} />
      <ChromeRings env={env} />
      <LogoCore env={env} geometry={logoGeometry} glow={glowTex} />

      {/* Panels are declared before the wiring on purpose: same-priority frame
          callbacks run in subscription order, so the anchors the lines read are
          this frame's rather than last frame's. */}
      <HoloPanels env={env} quality={quality} />
      <ConnectionLines env={env} count={quality.rings === 3 ? 12 : 7} />

      <Motes env={env} count={quality.motes} />
    </Canvas>
  )
}

/**
 * Camera and input.
 *
 * Scroll and pointer arrive as raw refs and leave as eased values, and this is
 * the only place either is touched. Everything downstream reads `env`, which is
 * why the whole room shares one sense of inertia instead of each part inventing
 * its own.
 *
 * The damping is exponential in `dt` rather than a fixed per-frame fraction.
 * The usual `x += (want - x) * 0.06` is a different spring at 60Hz and at
 * 144Hz — on a high-refresh display it settles more than twice as fast, and a
 * scene tuned on one monitor feels wrong on the other.
 */
function Rig({ env, scroll, pointer }) {
  const { camera, size } = useThree()
  const target = useRef(new THREE.Vector3())

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    env.t = state.clock.elapsedTime

    const damp = (rate) => 1 - Math.exp(-rate * dt)

    const kSlow = damp(3.2)
    const kFast = damp(4.6)

    env.p += (clamp01(scroll.current) - env.p) * kSlow
    env.mx += (pointer.current.x - env.mx) * kFast
    env.my += (pointer.current.y - env.my) * kFast

    /**
     * The flight, and the curve that makes it read as one.
     *
     * `env.flight` is scroll re-shaped into two acts. The first fifth is a
     * walk: the camera closes a tenth of the distance while the reader is still
     * reading, slowly enough that it registers as the room settling rather than
     * as motion. Then it accelerates and the whole flight is over by 0.6.
     *
     * Finishing that early is not a taste call. The hero is one screen tall, so
     * its entire scroll range is one screen — at progress 0.6 more than half of
     * it is already above the fold, and anything staged after that plays out in
     * a shrinking sliver nobody is looking at. The flight has to complete while
     * there is still a frame to see it in.
     *
     * The asymmetry is the whole effect. A linear dolly across the same
     * distance reads as a slider being dragged; this reads as the site opening.
     * Every other part of the room takes `flight` rather than `p`, so the
     * rings, the panels and the platform all accelerate on the same curve.
     */
    const p = env.p
    env.flight =
      p < 0.18
        ? p * 0.55
        : 0.099 + Math.pow(Math.min(1, (p - 0.18) / 0.42), 1.55) * 0.901
    const fly = env.flight

    /* 14.2 → 1.9: the camera ends up inside the ring of panels, under the mark
       and level with the platform's light. Nothing is looked at from outside
       by the time the hero hands over. */
    const wantZ = 14.2 - fly * 12.3
    const wantX = env.mx * 1.2 * (1 - fly * 0.6)
    const wantY = 0.6 - env.my * 0.8 + fly * 1.15

    const kCam = damp(2.6)
    camera.position.x += (wantX - camera.position.x) * kCam
    camera.position.y += (wantY - camera.position.y) * kCam
    camera.position.z += (wantZ - camera.position.z) * kCam

    /* Aim a little under the mark, and let the aim drift with the cursor. The
       camera looking exactly at the logo the whole time is what makes most
       scenes like this feel like a turntable.

       `lift` is the framing, and it is the only thing in the scene that reads
       the viewport. A lower aim puts everything higher in the frame, and a
       portrait screen needs exactly that: its copy is three or four lines
       taller than the same copy on a desktop, so the room has to give the
       bottom half of the frame back. It is solved from the live aspect ratio
       rather than from a breakpoint picked at mount, so rotating a phone
       re-frames the shot instead of cropping it. */
    const aspect = size.width / Math.max(1, size.height)
    const lift = aspect < 1.05 ? 0.95 : aspect < 1.5 ? 0.4 : 0

    /* The aim drops as the flight builds. The mark lifts out of the top of the
       frame and the camera descends toward the platform, so the last thing the
       hero shows is the light the room is standing in rather than the back of
       the logo. */
    target.current.set(
      env.mx * 0.45,
      LOGO_Y * 0.30 - lift - env.my * 0.3 - fly * 2.1,
      0,
    )
    camera.lookAt(target.current)
    /* Roll. A few tenths of a degree into the cursor at rest, opening to a real
       bank as the flight accelerates — the one place in the scene where the
       camera is allowed to feel like it is being flown. Applied after lookAt,
       which leaves z at zero. */
    camera.rotation.z = -env.mx * 0.017 - fly * 0.085
  })

  return null
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
