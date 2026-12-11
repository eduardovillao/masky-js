# Masky.js

[![Bundle Size](https://img.shields.io/bundlephobia/minzip/masky-js)](https://bundlephobia.com/package/masky-js)

📦 **Masky.js** — a tiny, dependency-free JavaScript library for input masking. At **~1.1 KB gzipped** it needs nothing more than a `<script>` tag and a `data-mask` attribute: no build step, no framework, no JavaScript to write.

---

## Perfect for static sites & AI-generated pages

Masky.js is **fully declarative** — you add masks with HTML attributes, not code. That makes it a natural fit for static sites (Astro, Eleventy, plain HTML) and for pages built by AI tools: an LLM can add a working mask with a single attribute, with nothing to import, bundle, or initialize.

Add the script, then describe your masks with attributes:

```
<script src="https://cdn.jsdelivr.net/npm/masky-js"></script>

data-mask             pattern — tokens: 0=digit  A=alphanumeric  S=letter  (rest = literal)
data-mask-prefix      text prepended       e.g. "R$ "
data-mask-suffix      text appended        e.g. " kg"
data-mask-reverse     "true" → fills right-to-left (currency)
data-mask-validation  "cpf" | "cnpj"       invalid value blocks submit

<input data-mask="(00) 00000-0000">
<input data-mask="000.000.000-00" data-mask-validation="cpf">
```

💡 Paste that cheat sheet into your AI assistant (v0, Cursor, Claude…) and let it wire the masks into your forms.

---

## Features

- **Tiny & dependency-free** — ~1.1 KB gzipped (~1.0 KB brotli), vanilla JS, runs anywhere.
- **Fully declarative** — configure everything through `data-*` attributes; no JS to write.
- **Automatic enhancements** — derives `inputmode`, `minlength` and `maxlength` from the mask, and formats values already in the field on page load.
- **Prefixes, suffixes and reverse (currency) masks.**
- **Built-in CPF & CNPJ validation** for Brazilian forms.

---

## Usage

**Basic**

```html
<input type="text" data-mask="(00) 00000-0000" />
<script src="https://cdn.jsdelivr.net/npm/masky-js"></script>
```

**Prefix & suffix**

```html
<input
    type="text"
    data-mask="000-000"
    data-mask-prefix="+55 "
    data-mask-suffix=" ext"
/>
```

**CPF / CNPJ validation**

```html
<input type="text" data-mask="000.000.000-00" data-mask-validation="cpf" />
<input type="text" data-mask="00.000.000/0000-00" data-mask-validation="cnpj" />
<!-- alphanumeric CNPJ -->
<input type="text" data-mask="AA.AAA.AAA/AAAA-00" data-mask-validation="cnpj" />
```

Validity is updated as the user types through the native Constraint Validation API (`setCustomValidity`), so an invalid or incomplete value blocks form submission like any other HTML5 form validation. The error message is shown on `blur`.

## Tokens

| Token | Matches           | Example       |
| ----- | ----------------- | ------------- |
| `0`   | Digits (0–9)      | `000` → `123` |
| `A`   | Letters or digits | `AAA` → `1AB` |
| `S`   | Letters only      | `SSS` → `abc` |

Any other character in the mask is treated as a literal (`.`, `-`, `/`, `(`, spaces, …).

## Installation

**🌐 CDN**

```html
<script src="https://cdn.jsdelivr.net/npm/masky-js/dist/masky.min.js"></script>
<!-- or -->
<script src="https://unpkg.com/masky-js/dist/masky.min.js"></script>
```

**📦 npm**

```bash
npm install masky-js
```

```js
import "masky-js/dist/masky.min.js";
```

Import it from code that runs in the browser. On the server there is no `document`, so the import does nothing: in Astro, put it in a `<script>`, not in the frontmatter.

The script listens on the document, so every `input[data-mask]` is masked as the user types, including inputs added later.

## FAQ

**Do I need to initialize anything?**
No. Loading the script is all it takes: there is no function to call and no options object. Everything is read from the `data-mask*` attributes.

**Does it work with React, Vue or Angular?**
Masky.js writes straight to the input's `value`, which clashes with frameworks that own the value and re-render it. It's built for static and server-rendered HTML. Inside a controlled React/Vue component, reach for a mask solution designed for that model.

**Are inputs added after page load masked?**
Yes — the script listens on the document, so an input that arrives later (a modal, an SPA route, HTML swapped in by htmx) is masked as soon as the user types in it. The difference from inputs present on page load: its `inputmode`, `minlength` and `maxlength` are set on the first keystroke, and a value it already holds is only formatted once edited.

**How do I get the value without the mask?**
There is no API for it. The field holds, and the form submits, the masked value, prefix and suffix included (`R$ 12 kg`). Strip it where you read it: on the server, or with something like `input.value.replace(/\D/g, '')` for a digits-only mask.

**Why can't the user leave a field with an incomplete value?**
On purpose. A value shorter than the mask, or one that fails CPF/CNPJ validation, makes the field invalid. When the user leaves it, the browser shows the error and keeps focus there until the value is fixed or cleared. To accept shorter values, set your own `minlength` on the input. Reverse masks have no minimum.

**Which input types can I use?**
`type="text"` (the default) or `type="tel"`. Types that validate or restrict the value on their own, such as `number`, `email` or `date`, are not meant to hold a masked one.

**What does it not do?**
- No JavaScript API: no options, callbacks or custom events.
- One fixed-length mask per input: no optional or alternative patterns (a phone with 8 *or* 9 digits needs you to pick one).
- Validation messages are in English and cannot be changed yet.

**Which browsers does it support?**
The build is ES2020, so it runs in every current browser. Internet Explorer is not supported.

## Contributing

Contributions are welcome — fork the repo, create a branch, and open a pull request.

## License

[MIT](https://mit-license.org/)
