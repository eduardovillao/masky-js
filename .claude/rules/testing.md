---
paths:
  - "test/**"
  - "**/*.test.js"
  - "src/**"
---

## Testing

Tests run in vitest under the `jsdom` environment, set per-file via the `@vitest-environment jsdom` docblock at the top of the test — there is no vitest config file. `server-import.test.js` leaves the docblock out to run in `node`, where there is no `document`.

`src/masky.js` exports nothing; importing it has two side effects: it adds capture listeners for `input` and `blur` to `document`, and it runs **one** pass over the `input[data-mask]` present at that moment (derived attributes, pre-filled values). Tests are built around this:

- Create the inputs FIRST (append `input[data-mask]` to `document.body`), THEN `await import('../src/masky.js')` when the test depends on the load pass. Typing is masked either way; create the input after the import only to test that case.
- `beforeEach` calls `vi.resetModules()` so each test re-imports and the load pass runs again. Drop it and the module stays cached — the pass never sees later tests' inputs.
- The jsdom `document` outlives each test, so every import would stack another pair of listeners on it. `afterEach` removes whatever was added through `document.addEventListener` (tracked by a spy), including listeners a test adds itself. Stacked listeners do not fail tests, because masking twice gives the same value, so a missing cleanup goes unnoticed.
- `triggerBlurEvent` dispatches a non-bubbling `blur`, like the browser does. Making it bubble would hide a listener that is not registered in the capture phase.
- Nothing is exported, so a test cannot import and call the functions. Exercise behavior by dispatching DOM events.
- Use `typeText` / `pressBackspace` for anything that depends on the caret or on the event's `inputType` (suffix, deletes, key-by-key formatting). `typeText` focuses the input first: the caret is only moved on the focused field. `triggerInputEvent` replaces the whole value with the caret at the end, so it passes while real typing is broken.
- Validity (`setCustomValidity`) is set on every `input` event; `blur` sets it again and calls `reportValidity()` when there is a message. Assert validity without a blur when the behavior under test is blocking submit.
