# Design Rules

## Contents

- Template Preservation
- Theme Layering
- Business-Clean Look
- Layout Patterns
- Layout Contract
- Layout Variety
- Text Handling
- Fullscreen Scaling
- Animation
- Canvas FX
- PPTX Image Export

## Template Preservation

The supplied template is the design authority. Preserve:

- Logo placement and logo proportions.
- Core colors and accent colors.
- Header bars, footer bars, page labels, confidentiality text, and section chrome.
- Geometric motifs, such as angular blue blocks, diagonals, strips, and cut corners.
- Icon language and line weight.
- Typography feel, even when the exact font is unavailable in HTML.

Do not remove SAP or other template-specific elements unless the user explicitly asks. Do not replace the template with a generic theme.

## Theme Layering

The user-selected `html-ppt` theme is a polish layer, not the design authority.

Use the selected theme for:

- typography rhythm
- layout pacing
- animation vocabulary
- accent treatment
- background texture or canvas FX when appropriate
- interaction and runtime conventions

Do not let the selected theme override:

- the supplied template's logo placement
- core brand colors
- header/footer structure
- confidentiality labels
- page numbers
- signature geometry
- icon style that clearly belongs to the template

If the theme conflicts with the template, preserve the template and adapt the theme.

## Business-Clean Look

Aim for a restrained executive report:

- Clear hierarchy: small section label, strong headline, concise evidence.
- Large whitespace, but every region should feel intentionally composed.
- Thin borders, left accent bars, subtle shadows, and crisp grid alignment.
- Cards are useful for repeated evidence, risks, actions, and KPIs; avoid nested cards.
- Use blue/navy accents from the template, plus limited signal colors such as yellow for warnings.

Avoid:

- Decorative gradients unrelated to the template.
- Overly rounded cards.
- Stock-photo or marketing hero layouts unless the template itself uses them.
- Dense paragraphs that feel copied from a report.

## Layout Patterns

Use these patterns when fitting source content:

- Cover: template geometry plus root claim, metadata, and 2-4 KPI tiles.
- Executive summary: 3-4 insight cards plus one bottom evidence strip.
- Timeline: horizontal line, milestone dots, short descriptions, and a bottom interpretation row.
- Technical mechanism: arrow/process chain with compact cards, plus parameter strip.
- Root cause: large diagnosis statement with proof points and mechanism.
- Impact/risk: 2x2 cards with color-coded accent bars.
- Actions: prioritized action cards with owner, reason, and expected effect.
- Closing: concise decision ask or next-step frame.

## Layout Contract

Follow [html-layout-contract.md](html-layout-contract.md). Use a fixed 1280 x
720 stage, semantic region markers, and template-derived safe-area variables.

- Keep macro-layout in grid or flex containers inside `data-region="content"`.
- Keep template chrome in `header`, `footer`, or `chrome` regions.
- Keep navigation outside `data-slide-stage`.
- Reserve absolute positioning for persistent chrome, background decoration,
  and diagrams that genuinely require coordinates.
- Wait for fonts before measuring. Font fallback changes line breaks and is a
  common cause of late overlap.
- Treat clipping and overlap as content/layout failures. Do not hide overflow.

## Layout Variety

The final deck should look authored when viewed as a contact sheet. Preserve template coherence, but vary the macro-layout rhythm.

Avoid:

- too many consecutive slides with the same card grid
- repeated title + subtitle + boxed panel structures
- pages that only differ by swapped text
- decorative elements that do not add hierarchy, evidence, or meaning
- a final deck where all slides have the same density and composition

Improve variety by using:

- timelines
- process chains
- evidence strips
- parameter bands
- comparison panels
- diagrams
- chart-led proof slides
- quote or decision pages
- summary rails
- visual callouts

In the second-pass review, if several pages feel repetitive, redesign the weakest pages rather than only changing colors or animations.

## Text Handling

Headlines should be specific and analytical, not generic. Replace "Technical Mechanism" body text with a claim such as "Parallel OData requests exhausted MPI buffers before the dispatcher could recover."

Keep body copy short:

- Card titles: 2-5 words.
- Card body: 1-2 lines when possible.
- Dense technical identifiers can be placed in monospace-style chips or evidence strips.
- Headlines: no more than 2 lines on the fixed canvas.
- Default body text: at least 18 logical pixels; footnotes/chrome: at least 11.
- Grid and flex children: `min-width: 0; min-height: 0`.

If text becomes too long:

- Split it into cards.
- Move details into a bottom evidence strip.
- Use smaller supporting text only in secondary areas.
- Never hide overflow under template shapes.

## Fullscreen Scaling

Use a fixed 16:9 slide coordinate system and scale it as a whole. This prevents slides from looking correct in a centered preview but top-heavy in fullscreen.

Recommended values:

- Logical canvas: 1280 x 720.
- Standard screenshot: 1280 x 720.
- PPTX screenshot: 3840 x 2160.
- Presentation ratio: 16:9 wide.

Normal mode can show a centered slide with surrounding page background. Fullscreen mode should fill the viewport while preserving the complete slide composition.

Hard failures:

- fullscreen leaves the slide stuck at the top with a large empty lower area
- text or diagrams reflow independently and break the template geometry
- controls, page dots, or buttons cover slide content
- any slide content is cropped outside the viewport
- a slide looks correct at 1280 x 720 but overlaps or clips at 1920 x 1080 fullscreen

## Animation

Animations are enabled by default and should feel like a polished business presentation:

- Fast enough to support pacing.
- Simple enough not to distract.
- Consistent across slides.
- Replayed whenever the slide becomes active.
- Disabled for export screenshots and reduced-motion users without hiding content.
- Usually limited to 2-4 entry groups per slide.

Good choices:

- Fade between slides.
- Fade-up for headers and cards.
- Staggered reveal for timelines/process chains.
- Small zoom-pop for KPIs.
- Line draw for process and timeline connectors.

Use `data-static-slide` only when stillness is a deliberate design decision,
not because animation was forgotten.

## Canvas FX

Canvas FX are background texture, not content:

- Opacity should usually stay below 0.25.
- Keep FX behind text, logos, and cards.
- Avoid high-contrast particles near body copy.
- Respect export mode; deterministic or static FX is preferred for PPTX image export.

Use FX that match the topic:

- Constellation/network: systems investigation.
- Data stream: HTTP/OData/resource flow.
- Chain/pulse: failure propagation.
- Soft particles/orbits: cover or closing emphasis.

## PPTX Image Export

The final PPTX should be sharp. Do not capture 1280 x 720 slides for PowerPoint if clarity matters.

Preferred export:

- Render each HTML slide to 3840 x 2160 PNG.
- Insert as full-slide image in a 16:9 PowerPoint.
- Add native fade transitions.

Tradeoff:

- Image-based PPTX is visually faithful and crisp.
- It is not text-editable. If editability is required, rebuild natively with PowerPoint shapes and accept a separate QA pass.

Run `scripts/validate-html-deck.ps1` successfully before rendering image frames.
