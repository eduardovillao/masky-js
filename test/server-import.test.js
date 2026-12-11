import { it, expect } from 'vitest';

it('can be imported where there is no document', async () => {
  expect(typeof document).toBe('undefined');

  await expect(import('../src/masky.js')).resolves.toBeDefined();
});
