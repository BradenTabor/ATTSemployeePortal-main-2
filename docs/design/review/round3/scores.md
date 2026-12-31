# Round scores — round3

## Opus 5.6 — Design (D1–D8)

**Overall: 3.88/5 — FAIL** (model: claude-opus-5-6)

| Criterion | Score | Reason |
|---|---|---|
| D1 | 4 | The split screen clearly inherits both targets: a near-black starfield with glowing blue wireframe tree, orbits and HUD callouts echoes Endurosat's satellite, while the warm paper panel with corner-tick frame, hairlines and orange-red CTA echoes Sumslab's 'Ask the graph' cards, though the flat line-art tree lacks the depth of Endurosat's rendered objects. |
| D2 | 4 | The large, tightly tracked grotesque 'Welcome' paired with an expressive italic serif 'back', plus letterspaced mono eyebrows and field labels, gives a real editorial hierarchy, but the roughly 12px helper and footer text ('New to ATTS?', 'Secure portal powered by Supabase') is small and faint beside it. |
| D3 | 4 | Warm paper and ink, deep space black, blue linework and a single orange-red action colour are disciplined with consistent hairlines, but the validation red sits very close to the orange focus ring and the dark text masks show as visible rectangles over the blue glow. |
| D4 | 3 | The split grid and form column are well aligned with generous space, but hard-edged black masks behind the subcopy and feature list visibly chop the orbits and tree trunk, 'CANOPY LAYER / 05' collides with the tree's edge and dot field, and on mobile the tree runs through the 'FIELD OPERATIONS' eyebrow and the 'Welcome' headline. |
| D5 | 4 | Motion frames show a staged reveal from bare orbits to the full tree, rotating orbit rings, a travelling node and pulsing points, with a complete composed reduced-motion still, but the first frame exposes an empty black mask block over the orbits before the copy arrives. |
| D6 | 4 | Square inputs, underlined tabs and the arrow CTA are consistent, with distinct hover (ink fill), focus ring, disabled/loading spinner, inline validation and error alert states, although the focused and invalid fields look too alike when stacked in the validation capture and only auth components are shown. |
| D7 | 4 | The 390px layout stacks cleanly into a compact hero and full-width form with roughly 48px inputs, a 52px CTA, legible type and no visible horizontal overflow, but the tree crowds the header and headline and the small 'Show' and 'Forgot your password?' links look undersized as touch targets. |
| D8 | 4 | The blueprint conifer with 'FIELD GRID', 'CANOPY LAYER' and 'UTILITY SPAN' callouts turns the space HUD idea into something specific to a tree and utility crew, though the simple tree outline is more icon-like than the targets' richly rendered 3D and only the auth screen is evidenced. |

**Top fixes**
- Remove the hard-edged black rectangles behind the hero subcopy and feature list; use a soft gradient mask on the artwork itself so the orbits and trunk fade out without visible box edges
- Reposition the desktop tree and callouts so 'CANOPY LAYER / 05' clears the tree outline and dot field and the headline's final 'e' no longer collides with the treetop
- On mobile, move the tree right and scale or dim it so it no longer runs through the 'FIELD OPERATIONS' eyebrow, the 'TREE SERVICE PORTAL' line or the 'Welcome' headline
- Fix the intro sequence so the feature-list mask never appears as an empty black block before its text; fade the mask and content in together
- Separate error from focus more clearly, for example with an ink or blue focus ring or a deeper error red, so the invalid email and focused password fields are not both red-orange outlines
- Add depth to the tree illustration through layered contours, denser point-cloud shading or parallax so it approaches the richness of the Endurosat satellite and globe
- Increase the size and contrast of the helper and footer text, and give 'Show' and 'Forgot your password?' 44px hit areas
- Replace the white-boxed raster logo with a transparent or monochrome version that sits cleanly on the dark hero and stays legible at 44px

