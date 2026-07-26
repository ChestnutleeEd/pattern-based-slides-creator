---
name: template-driven-slides-creator
description: Create template-driven presentation decks from a user-provided PPT/PPTX template and reference materials by coordinating the required Presentations and html-ppt skills. Use when the user wants an HTML slide experience or optional PPTX that preserves the supplied template, uses one of html-ppt's 36 themes, includes default replayable animation, fixed-canvas fullscreen/keyboard/carousel behavior, and passes automated text-clipping, overlap, safe-region, control-collision, export, and reduced-motion QA before delivery.
---

# Template-Driven Slides Creator

## Overview

Create a polished presentation from a user's existing PowerPoint template plus reference/source content. The workflow is template-first, then skill-coordinated:

1. Use `presentations:Presentations` to create an initial rule-following deck/story from the supplied template and reference materials.
2. Use `html-ppt` to turn the result into a refined HTML slide experience, ask the user to choose from the 36 html-ppt themes, and apply template-preserving visual polish.
3. Build on one fixed 1280 x 720 stage, mark semantic slide regions, and add replayable entry animation by default.
4. Run the bundled browser validator and a slide-by-slide visual review. Fix every error before delivery.
5. Ask the user through conversation whether a PPTX file is needed. If requested, export or rebuild according to the chosen route and verify the result.

This is an orchestration skill. It does not bundle or copy the full contents of `html-ppt` or `presentations:Presentations`. Both skills are required dependencies.

## Required Dependency Gate

At the start of every task, check whether both required skills are installed and available:

- `presentations:Presentations`: required for the initial template/reference-based deck creation and native PPTX-aware workflows.
- `html-ppt`: required for the final HTML slide system, theme selection, layouts, CSS animations, canvas FX, runtime navigation, presenter/fullscreen behavior, and HTML rendering conventions.

If either required skill is missing, stop before creating the deck and ask the user whether to install the missing skill(s). Explain that:

- Without `Presentations`, the initial template-grounded PPTX-aware creation pass is not available.
- Without `html-ppt`, the required 36-theme selection, animation system, canvas FX, carousel/runtime features, and HTML slide conventions are not available.

Do not continue with a degraded workflow unless the user explicitly changes the requirements.

## Required User Questions

Always ask these questions through conversation before building the final deck:

1. Confirm both required skills are available; if not, ask whether to install the missing skill(s).
2. Ask whether the user needs a PPTX file in addition to the HTML output.
3. Ask the user to choose one `html-ppt` theme from this list. Show the Chinese translations from `references/workflow.md` or `README.md` when presenting the list to the user:

`minimal-white`, `editorial-serif`, `soft-pastel`, `sharp-mono`, `arctic-cool`, `sunset-warm`, `catppuccin-latte`, `catppuccin-mocha`, `dracula`, `tokyo-night`, `nord`, `solarized-light`, `gruvbox-dark`, `rose-pine`, `neo-brutalism`, `glassmorphism`, `bauhaus`, `swiss-grid`, `terminal-green`, `xiaohongshu-white`, `rainbow-gradient`, `aurora`, `blueprint`, `memphis-pop`, `cyberpunk-neon`, `y2k-chrome`, `retro-tv`, `japanese-minimal`, `vaporwave`, `midcentury`, `corporate-clean`, `academic-paper`, `news-broadcast`, `pitch-deck-vc`, `magazine-bold`, `engineering-whiteprint`.

Recommend 2-3 themes based on the template and audience, but let the user choose. The selected theme is a refinement layer; it must not erase the supplied PPT template's brand identity.

## Workflow

Follow the full workflow in [references/workflow.md](references/workflow.md):

1. Gate on required skills: `presentations:Presentations` and `html-ppt`.
2. Ask whether PPTX output is needed.
3. Inspect the supplied PPT/PPTX template and reference materials.
4. Use `Presentations` to create the first-pass template-following result from the template plus references.
5. Ask the user to choose one of the 36 `html-ppt` themes.
6. Use `html-ppt` to refine the final HTML deck while preserving the original template style.
7. Apply [references/html-layout-contract.md](references/html-layout-contract.md): fixed stage, semantic regions, safe areas, controls outside the stage, and default motion.
8. Implement required runtime behavior: fullscreen button, carousel/slide navigation, keyboard controls, replayable animation, reduced-motion behavior, and export-friendly query modes.
9. Run `scripts/validate-html-deck.ps1`. Treat a non-zero exit as a hard stop.
10. Verify normal, fullscreen, and export screenshots; fix text overlap, hidden content, broken scaling, footer/logo/control collisions, and off-screen elements.
11. Run the mandatory second-pass slide-by-slide QA and design enrichment review from slide 1 to the final slide.
12. If PPTX is requested, create and verify the PPTX output.

## Non-Negotiable HTML Contract

Read [references/html-layout-contract.md](references/html-layout-contract.md) before authoring the final HTML.

- Use exactly one 1280 x 720 logical `.slide-stage` marked with `data-slide-stage`.
- Scale the stage as one object. Do not independently reflow or scale text/cards in fullscreen.
- Put controls outside the stage and mark them with `data-slide-control`.
- Mark audience content with `data-region="content"` and template chrome with `data-region="header"`, `footer`, or `chrome`.
- Keep main composition inside template-derived safe-area variables.
- Use grid/flex for macro-layout. Reserve absolute positioning for chrome, backgrounds, and coordinate-based diagrams.
- Wait for `document.fonts.ready` before scaling, screenshots, and export.
- Never use `overflow:hidden` as a text-fit strategy. Shorten, split, or redesign the module.

Do not bypass validator findings with broad `data-qa-ignore` or overlap exemptions. `data-qa-overlap="allow"` is only for a reviewed intentional text overlay.

## Default Animation

Animation is required by default, not an optional polish step.

- Add 2-4 replayable `data-anim` groups to a typical slide.
- Use `fade-up` for the section label/headline, `stagger-list` for repeated evidence/cards/steps, and `zoom-pop` for one KPI or decisive callout.
- Re-trigger animations each time the slide becomes active.
- Keep entry motion between 450-750 ms with 60-120 ms stagger.
- Mark a deliberately static slide with `data-static-slide` and explain the reason in an HTML comment.
- Disable animation in `?export=1` and under `prefers-reduced-motion: reduce`, while forcing all audience content visible.
- Keep canvas FX optional, below content, `pointer-events:none`, and normally at opacity <= 0.25.

## Design Rules

Use [references/design-rules.md](references/design-rules.md) for the visual standard. Key requirements:

- Treat the user's PPT template as the design foundation.
- Preserve logos, colors, geometric motifs, icon language, headers, footers, confidentiality labels, and page chrome.
- Use the selected `html-ppt` theme to enhance rhythm, typography, animation, and polish without replacing the template's identity.
- Keep every slide readable and balanced.
- Fullscreen must scale the complete 16:9 slide canvas to the viewport.
- Text must never overlap, hide under template shapes, collide with logos/footers, or disappear after fullscreen/export.
- Navigation and controls must not cover slide content.
- Replayable entry animations must support comprehension; canvas FX must stay behind content.
- The final deck must avoid repetitive page rhythm; vary macro-layouts, evidence objects, visual density, and animation pacing while preserving template coherence.

## Automated QA Gate

Run this after HTML authoring and after every material layout or typography change:

```powershell
.\scripts\validate-html-deck.ps1 `
  -HtmlPath "path\deck.html" `
  -ReportPath "path\layout-qa.json" `
  -ScreenshotsDir "path\qa-screens"
```

The validator checks every slide at 1280 x 720 baseline, 1920 x 1080 fullscreen, and both export sizes. It fails on missing region/stage markers, incorrect aspect ratio, text clipping, text-to-text overlap, content-to-chrome overlap, visible control collisions, off-slide content, missing default animation, active export/reduced-motion animation, hidden animated content, page overflow, runtime errors, and unsafe FX.

Do not deliver, render PPTX frames, or claim completion while the report contains errors. Review warnings rather than ignoring them mechanically.

## Mandatory Second-Pass Review

After the final HTML deck is generated, review every slide from first to last before delivery.

First run the automated QA gate. Then inspect its screenshots and the deck visually. Automated checks and visual judgment are both required.

Check technical quality:

- layout alignment
- text overlap or clipping
- fullscreen scaling
- navigation/control collisions
- animation timing and readability
- export and reduced-motion animation shutdown with content still visible
- canvas FX visibility and layering
- export-mode cleanliness
- logo/footer/header/page-number preservation

Check design depth:

- repeated layouts across adjacent pages
- too many similar card grids
- weak visual hierarchy
- empty or under-designed areas
- places where a diagram, timeline, evidence strip, chart, callout, or stronger composition would improve the slide
- opportunities to make the deck more varied, rich, and authored without breaking the template style

If the review finds issues or meaningful design opportunities, iterate the weak slides and rerun the relevant checks. Do not treat a deck as complete merely because all slides exist.

## PPTX Output

PPTX is not assumed. The agent must ask the user whether PPTX is needed.

When PPTX is requested, choose the route based on the user's need:

- Use `Presentations` for native editable PPTX when editability is required.
- Use the HTML-to-4K-PNG image route when visual fidelity to the final HTML is more important than editability.

For the image-based route:

1. Finalize and verify HTML first.
2. Run the automated QA gate successfully.
3. Render each slide at 3840 x 2160 with `?full=1&export=1&slide=N`.
4. Insert each PNG full-bleed into a blank 16:9 PowerPoint slide.
5. Add simple native transitions such as fade.
6. Verify media dimensions and contact-sheet clarity.

Use `scripts/render-html-slides.ps1` and `scripts/build-picture-pptx.ps1` as starting automation.

## Tool Coordination

- Read and use the installed `Presentations` skill before the initial deck creation pass.
- Read and use the installed `html-ppt` skill before theme selection, HTML authoring, animation, canvas FX, runtime, and export behavior.
- Do not copy or recreate the full `html-ppt` or `Presentations` instructions inside this skill.
- Use the bundled Playwright validator plus screenshots to verify layout, especially fullscreen and export behavior.
- Use PowerPoint COM on Windows when creating or checking image-based PPTX locally.

## Safety

Respect repository cleanup rules. Do not bulk-delete files or directories. If temporary render images or build artifacts accumulate and the project forbids bulk deletion, leave them in place or ask the user to remove them manually.
