# Source layout

Two rules explain almost everything here.

**1. A page is a running order, nothing else.** `pages/Home.jsx` lists its
sections and does no layout of its own. Every section owns its own markup,
styling and motion, so changing the sequence never touches a section and
changing a section never touches the sequence.

**2. A thing lives beside the thing that uses it.** A rule used by one section
sits in that section's stylesheet. A rule used by three sections moves up into
the shared vocabulary. The same test decides where a component, a hook or a
piece of copy goes.

```
src/
├── main.jsx                 Entry. Mounts <App> under the router.
├── App.jsx                  Routes + the chrome that wraps every one of them.
├── App.css                  Stylesheet manifest — imports only, no rules.
├── assets/                  Fonts and optimised logo artwork.
├── pages/                   One file per route. Running orders only.
│   ├── Home.jsx  About.jsx  Services.jsx
│   └── PageStub.jsx         Placeholder for routes not yet built.
└── components/
    ├── home/                14 Home sections   ─┐
    ├── about/                6 About sections   ├─ each has index.js
    ├── services/             3 Services sections┘
    ├── layout/              Header, Footer, Preloader, route transition,
    │                        theme provider, the two WebGL mounts.
    ├── ui/                  Primitives. Nothing here knows what page it is on.
    └── shared/              Everything that is not a component.
        ├── cn.js            className merge
        ├── motion.js        the site's easings, variants and viewport config
        ├── countUp.js       react-countup interop shim
        ├── content/         all copy, navigation and JSON-LD. No JSX.
        ├── hooks/           useTheme, useLenis, usePageMeta, usePageSchema …
        ├── three/           WebGL scenes, lazy-loaded by path (never barrelled)
        └── styles/          the shared style layer — see below
```

## Finding things

| Looking for | Go to |
| --- | --- |
| The order sections appear in on a page | `pages/<Page>.jsx` |
| One section's markup | `components/<page>/<Section>.jsx` |
| One section's CSS | `components/<page>/<Section>.css` — beside it |
| A colour, font size or breakpoint | `components/shared/styles/tokens.css` |
| What a bare `<h2>` or `<p>` looks like | `components/shared/styles/base.css` |
| `.g-gradient`, `.g-panel`, `.g-label` … | `components/shared/styles/vocabulary.css` |
| Any user-facing string | `components/shared/content/` |
| An easing curve or reveal variant | `components/shared/motion.js` |

## Styling

Tailwind utilities in the markup for layout and type; a section stylesheet for
anything a utility cannot express — painted grids, masks, keyframes,
multi-stop gradients.

`App.css` is four imports and a comment. It is deliberately not a place to add
rules:

```css
@import 'tailwindcss';               /* declares the cascade layers */
@import './components/shared/styles/fonts.css';
@import './components/shared/styles/tokens.css';
@import './components/shared/styles/base.css';
@import './components/shared/styles/vocabulary.css';
```

Section stylesheets are **not** imported there. Each section imports its own at
the top of its component file, so the CSS is deleted along with the component
it belongs to and can never outlive it.

Every section stylesheet wraps its rules in `@layer components` (or
`@layer utilities`). That is what keeps a Tailwind utility on the same element
winning, exactly as it did when the rule was a utility class — unlayered CSS
would silently start beating them.

## Conventions

- **Barrels.** Each component folder has an `index.js` re-exporting its files,
  so a page pulls its sections in one import block. `shared/three/` has none on
  purpose: those modules are `lazy()`-imported by path and a barrel would drag
  every scene into the main bundle.
- **Named exports** everywhere except the WebGL scenes, which are default
  exports because `React.lazy` requires one.
- **No numbers without a source.** Copy in `shared/content/` carries a comment
  at any point it departs from the client's document.
