# Target reference library (curated)

Captured from the two design targets with `scripts/design/capture-reference.mjs`
in a real headful Chrome (endurosat rejects headless requests).

| Site | Raw captures (gitignored: `.swarm/reference/<site>/`) | Curated here |
|---|---|---|
| sumslab.com | 9 folders | 47 images |
| endurosat.com/space-service | 9 folders | 51 images |

Curated files are prefixed `desktop-*`, `mobile-*`, `state-*`, `motion-*`.
Full raw library (scroll tiles, heading shots, motion frames, DOM snapshot,
`analysis/tokens.json`) lives in `.swarm/reference/` and can be regenerated:

```bash
node scripts/design/capture-reference.mjs
node scripts/design/curate-reference.mjs
```

Design spec distilled from these captures: [../../design-system.md](../../design-system.md).
