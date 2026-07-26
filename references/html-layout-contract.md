# HTML Layout and Motion Contract

Use this contract for every HTML deck produced by this skill. It turns visual
quality from a subjective review into a repeatable browser check.

## Contents

- Required DOM regions
- Fixed-canvas scaling
- Safe-area rules
- Default motion
- Mandatory validator

## Required DOM regions

Use one fixed stage and mark semantic regions:

```html
<div class="deck-shell">
  <div class="slide-stage" data-slide-stage>
    <section class="slide">
      <header data-region="header">…</header>
      <main data-region="content">…</main>
      <footer data-region="footer">…</footer>
    </section>
  </div>
  <nav class="deck-controls" data-slide-control>…</nav>
</div>
```

- Keep controls outside `data-slide-stage`.
- Mark the main audience-facing composition with `data-region="content"`.
- Mark persistent template chrome with `header`, `footer`, or `chrome`.
- Mark background FX with `data-region="fx"` and use `pointer-events:none`.
- Use `data-qa-overlap="allow"` only for a reviewed intentional text overlay.
- Use `data-qa-ignore` only for non-audience diagnostic or presenter-only nodes.

## Fixed-canvas scaling

Use a 1280 x 720 logical stage. Scale the stage as one object; never reflow
individual modules for fullscreen.

```css
html, body { width:100%; height:100%; margin:0; overflow:hidden; }
.deck-shell { position:fixed; inset:0; display:grid; place-items:center; }
.slide-stage {
  position:relative; width:1280px; height:720px;
  transform-origin:center center;
}
.slide {
  position:absolute; inset:0; width:1280px; height:720px;
  overflow:hidden;
}
```

Compute `scale = min(availableWidth / 1280, availableHeight / 720)` on load,
resize, fullscreen change, and font readiness. Reserve space for visible
controls in normal mode. In fullscreen, either place controls in a reviewed
safe gutter or auto-hide them; they must not cover content or template chrome.

## Safe-area rules

- Derive content insets from the supplied template, then express them as CSS
  variables such as `--safe-top`, `--safe-right`, `--safe-bottom`, and
  `--safe-left`.
- Position modules inside a grid/flex content region. Use absolute positioning
  only for template chrome, background decoration, or diagrams with explicit
  coordinates.
- Give grid/flex children `min-width:0; min-height:0`; otherwise long text can
  silently force a module outside its assigned track.
- Define the content region with explicit rows (label, headline, evidence,
  optional takeaway) so one block cannot push the footer or another module.
- Keep headlines to two lines. Put long technical identifiers in dedicated
  chips/evidence bands with deliberate wrapping.
- Never solve overflow by hiding it or shrinking only one text box below the
  deck typography floor. Shorten, split, or redesign the slide.
- Wait for `document.fonts.ready` before computing scale or taking screenshots.

## Default motion

Animation is on by default. Every slide must have replayable `data-anim`
markers unless it is deliberately static and carries `data-static-slide`.

- Headline/section label: `data-anim="fade-up"`.
- Repeated cards, steps, or evidence: `data-anim="stagger-list"`.
- One KPI or decisive callout: `data-anim="zoom-pop"`.
- Use 2-4 entry groups per slide, 450-750 ms per group, and 60-120 ms stagger.
- Re-trigger entry animation whenever a slide becomes active.
- Keep canvas FX optional, behind content, and normally at opacity <= 0.25.

Disable motion without hiding content:

```css
html[data-export="true"] .slide,
html[data-export="true"] [data-anim],
html[data-export="true"] [data-anim] > * {
  animation:none !important; transition:none !important;
  opacity:1 !important; transform:none !important; filter:none !important;
}
@media (prefers-reduced-motion: reduce) {
  .slide, [data-anim], [data-anim] > * {
    animation:none !important; transition:none !important;
    opacity:1 !important; transform:none !important; filter:none !important;
  }
}
```

Set `document.documentElement.dataset.export = "true"` before first paint when
`?export=1` is present.

## Mandatory validator

Run:

```powershell
.\scripts\validate-html-deck.ps1 `
  -HtmlPath "path\deck.html" `
  -ReportPath "path\layout-qa.json" `
  -ScreenshotsDir "path\qa-screens"
```

The deck is not complete until the command exits successfully. Treat warnings
as review items. Fix errors; do not add broad QA exemptions.
