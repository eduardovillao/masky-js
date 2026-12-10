---
paths:
  - "test/**"
  - "**/*.test.js"
  - "src/**"
---

## Testing

Tests run in vitest under the `jsdom` environment, set per-file via the `@vitest-environment jsdom` docblock at the top of the test — there is no vitest config file.

`src/masky.js` exports nothing; importing it runs `init()` as a side effect, which scans the DOM for `input[data-mask]` **once**, at that moment. Tests are built around this:

- Create the inputs FIRST (append `input[data-mask]` to `document.body`), THEN `await import('../src/masky.js')` so the one-time scan sees them.
- `beforeEach` calls `vi.resetModules()` so each test re-imports and re-scans a fresh DOM. Drop it and the module stays cached — later tests' inputs are never wired up and assertions pass/fail for the wrong reason.
- Nothing is exported, so a test cannot import and call the functions. Exercise behavior by dispatching DOM events.
- Use `typeText` / `pressBackspace` for anything that depends on the caret or on the event's `inputType` (suffix, deletes, key-by-key formatting). `triggerInputEvent` replaces the whole value with the caret at the end, so it passes while real typing is broken.
- Validity (`setCustomValidity`) is set on every `input` event; `blur` only adds `reportValidity()`. Assert validity without a blur when the behavior under test is blocking submit.
