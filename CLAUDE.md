# Masky.js

Zero-dependency vanilla-JS input-masking library, published to npm as `masky-js`. The whole library is **one file** — `src/masky.js` — top-level functions **wired at the bottom** (two listeners on `document` plus one pass over the inputs present on load), driven entirely by HTML `data-mask*` attributes (**no JS API, nothing exported**). Usage docs live in `README.md`.

Size is the whole point (**~1.2 KB gzipped**). Weigh every byte before adding code — prefer the smallest thing that works over the general one. Keep the code as top-level functions and constants, not class methods or object properties: Terser (`--toplevel`) shortens top-level names but leaves method and property names in full.

## Commands

```bash
npx vitest run     # run tests — there is NO `npm test` script
npm run build      # terser minify → dist/masky.min.js
```

## Conventions (`.claude/rules/`)

- `testing.md` — how the side-effect module is tested (jsdom + `vi.resetModules()`).
- `release.md` — tag-driven npm publish; `dist/` is a committed artifact.
