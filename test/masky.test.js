/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('Masky JS Library', () => {
  let container;

  let listenersAddedToDocument;

  beforeEach(() => {
    // Reset DOM
    document.body.innerHTML = '';
    // Reset modules so the next import runs the script again
    vi.resetModules();
    listenersAddedToDocument = vi.spyOn(document, 'addEventListener');
  });

  afterEach(() => {
    // The document outlives each test, so the script's listeners must not pile up
    listenersAddedToDocument.mock.calls.forEach((listener) =>
      document.removeEventListener(...listener)
    );
    vi.restoreAllMocks();
  });

  const loadScript = async () => {
    // Importing the file adds its listeners to the document and masks the
    // inputs already on the page.
    await import('../src/masky.js');
  };

  const createInput = (attributes = {}) => {
    const input = document.createElement('input');
    for (const [key, value] of Object.entries(attributes)) {
      input.setAttribute(key, value);
    }
    document.body.appendChild(input);
    return input;
  };

  const triggerInputEvent = (input, value) => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const triggerBlurEvent = (target) => {
    // A real blur does not bubble
    target.dispatchEvent(new Event('blur'));
  };

  const typeText = (input, text) => {
    input.focus();
    for (const char of text) {
      input.setRangeText(char, input.selectionStart, input.selectionEnd, 'end');
      input.dispatchEvent(
        new InputEvent('input', { bubbles: true, inputType: 'insertText' })
      );
    }
  };

  const pressBackspace = (input, times = 1) => {
    for (let i = 0; i < times; i++) {
      input.setRangeText('', input.selectionStart - 1, input.selectionStart, 'end');
      input.dispatchEvent(
        new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' })
      );
    }
  };

  describe('Mask Application', () => {
    it('should apply a simple numeric mask (000.000)', async () => {
      const input = createInput({ 'data-mask': '000.000' });
      await loadScript();

      triggerInputEvent(input, '123456');
      expect(input.value).toBe('123.456');
    });

    it('should apply a date mask (00/00/0000)', async () => {
      const input = createInput({ 'data-mask': '00/00/0000' });
      await loadScript();

      triggerInputEvent(input, '27012026');
      expect(input.value).toBe('27/01/2026');
    });

    it('should apply an alphanumeric mask (AAA-000)', async () => {
      const input = createInput({ 'data-mask': 'AAA-000' });
      await loadScript();

      triggerInputEvent(input, 'ABC1234'); // Extra char should be ignored
      expect(input.value).toBe('ABC-123');
    });

    it('should handle reverse masking (currency-like)', async () => {
      const input = createInput({ 
        'data-mask': '0.000.000,00', 
        'data-mask-reverse': 'true' 
      });
      await loadScript();

      triggerInputEvent(input, '123456');
      // Reverse mask logic is complex, checking expected behavior
      // 1 -> 1
      // 12 -> 12
      // 123 -> 1,23
      // 1234 -> 12,34
      // 12345 -> 123,45
      // 123456 -> 1.234,56
      expect(input.value).toBe('1.234,56');
    });
  });

  describe('Caret while editing', () => {
    it('keeps the caret after a character inserted in the middle', async () => {
      const input = createInput({ 'data-mask': '000.000.000-00' });
      await loadScript();
      typeText(input, '1234567');
      input.setSelectionRange(2, 2);

      typeText(input, '9');

      expect(input.value).toBe('129.345.67');
      expect(input.selectionStart).toBe(3);
      expect(input.selectionEnd).toBe(3);
    });

    it('keeps the caret near a character removed in the middle', async () => {
      const input = createInput({ 'data-mask': '000.000.000-00' });
      await loadScript();
      typeText(input, '1234567');
      input.setSelectionRange(2, 2);

      pressBackspace(input);

      expect(input.value).toBe('134.567');
      expect(input.selectionStart).toBe(1);
    });

    it('keeps the caret in the middle when the suffix stays in place', async () => {
      const input = createInput({ 'data-mask': '000', 'data-mask-suffix': '%', value: '12' });
      await loadScript();
      input.focus();
      input.setSelectionRange(1, 1);

      typeText(input, '9');

      expect(input.value).toBe('192%');
      expect(input.selectionStart).toBe(2);
    });

    it('leaves the caret alone after a deletion that needs no rewrite', async () => {
      const input = createInput({ 'data-mask': '000', 'data-mask-suffix': '%', value: '500' });
      await loadScript();
      input.focus();
      input.setSelectionRange(1, 1);

      pressBackspace(input);

      expect(input.value).toBe('00%');
      expect(input.selectionStart).toBe(0);
    });

    it('keeps the caret within a reverse mask with affixes', async () => {
      const input = createInput({
        'data-mask': '0.000.000,00',
        'data-mask-reverse': 'true',
        'data-mask-prefix': '$ ',
        'data-mask-suffix': ' USD',
        value: '123456',
      });
      await loadScript();
      input.focus();
      input.setSelectionRange(5, 5);

      typeText(input, '9');

      expect(input.value).toBe('$ 12.934,56 USD');
      expect(input.selectionStart).toBe(6);
    });
  });

  describe('Prefix and Suffix', () => {
    it('should add a prefix', async () => {
      const input = createInput({ 
        'data-mask': '000',
        'data-mask-prefix': 'R$ ' 
      });
      await loadScript();

      triggerInputEvent(input, '123');
      expect(input.value).toBe('R$ 123');
    });

    it('should add a suffix', async () => {
      const input = createInput({ 
        'data-mask': '000',
        'data-mask-suffix': ' USD' 
      });
      await loadScript();

      triggerInputEvent(input, '123');
      expect(input.value).toBe('123 USD');
    });

    it('should handle both prefix and suffix', async () => {
      const input = createInput({ 
        'data-mask': '00',
        'data-mask-prefix': '[', 
        'data-mask-suffix': ']' 
      });
      await loadScript();

      triggerInputEvent(input, '99');
      expect(input.value).toBe('[99]');
    });

    it('keeps accepting typed characters once the suffix is in place', async () => {
      const input = createInput({ 'data-mask': '000', 'data-mask-suffix': '%' });
      await loadScript();

      typeText(input, '500');
      expect(input.value).toBe('500%');
    });

    it('backspace removes the last character, not the suffix', async () => {
      const input = createInput({ 'data-mask': '000', 'data-mask-suffix': '%' });
      await loadScript();

      typeText(input, '50');
      pressBackspace(input);
      expect(input.value).toBe('5%');

      pressBackspace(input);
      expect(input.value).toBe('');
    });

    it('accepts typing with both a prefix and a suffix', async () => {
      const input = createInput({
        'data-mask': '000-000',
        'data-mask-prefix': '+55 ',
        'data-mask-suffix': ' ext',
      });
      await loadScript();

      typeText(input, '123456');
      expect(input.value).toBe('+55 123-456 ext');
    });
  });

  describe('Validation', () => {
    describe('CPF Validation', () => {
      it('should mark valid CPF as valid', async () => {
        const input = createInput({ 
          'data-mask': '000.000.000-00', 
          'data-mask-validation': 'cpf' 
        });
        await loadScript();

        // 529.982.247-25 is a mathematically valid CPF
        triggerInputEvent(input, '52998224725');
        triggerBlurEvent(input);

        expect(input.validity.customError).toBe(false);
      });

      it('should mark invalid CPF as invalid', async () => {
        const input = createInput({ 
          'data-mask': '000.000.000-00', 
          'data-mask-validation': 'cpf' 
        });
        await loadScript();

        triggerInputEvent(input, '11111111111'); // Known invalid (all same digits)
        triggerBlurEvent(input);

        expect(input.validity.customError).toBe(true);
        expect(input.validationMessage).toContain('Invalid CPF');
      });

      it('should mark CPF with invalid check digits as invalid', async () => {
        const input = createInput({
          'data-mask': '000.000.000-00',
          'data-mask-validation': 'cpf',
        });
        await loadScript();

        // 529.982.247-26 (last digit changed)
        triggerInputEvent(input, '52998224726');
        triggerBlurEvent(input);

        expect(input.validity.customError).toBe(true);
        expect(input.validationMessage).toContain('Invalid CPF');
      });

      it('rejects a value with valid check digits that does not have 11 digits', async () => {
        const input = createInput({
          'data-mask': '0000',
          'data-mask-validation': 'cpf',
        });
        await loadScript();

        typeText(input, '1244');
        expect(input.validationMessage).toContain('Invalid CPF');
      });

      it('should validate when the validation name is uppercase', async () => {
        const input = createInput({
          'data-mask': '000.000.000-00',
          'data-mask-validation': 'CPF',
        });
        await loadScript();

        triggerInputEvent(input, '11111111111');
        triggerBlurEvent(input);

        expect(input.validity.customError).toBe(true);
        expect(input.validationMessage).toContain('Invalid CPF');
      });
    });

    describe('CNPJ Validation', () => {
      it('should mark valid CNPJ as valid (Google Brasil)', async () => {
        const input = createInput({ 
          'data-mask': '00.000.000/0000-00', 
          'data-mask-validation': 'cnpj' 
        });
        await loadScript();

        // 06.990.590/0001-23
        triggerInputEvent(input, '06990590000123');
        triggerBlurEvent(input);

        expect(input.validity.customError).toBe(false);
      });

      it('should mark CNPJ with invalid check digits as invalid', async () => {
        const input = createInput({ 
          'data-mask': '00.000.000/0000-00', 
          'data-mask-validation': 'cnpj' 
        });
        await loadScript();

        // 06.990.590/0001-24 (last digit changed)
        triggerInputEvent(input, '06990590000124');
        triggerBlurEvent(input);

        expect(input.validity.customError).toBe(true);
        expect(input.validationMessage).toContain('Invalid CNPJ');
      });

      it('should invalidate repeated digits (blacklisted)', async () => {
        const input = createInput({ 
          'data-mask': '00.000.000/0000-00', 
          'data-mask-validation': 'cnpj' 
        });
        await loadScript();

        triggerInputEvent(input, '22222222222222');
        triggerBlurEvent(input);

        expect(input.validity.customError).toBe(true);
      });

      it('should strip non-numeric characters before validation', async () => {
         const input = createInput({ 
          'data-mask': '00.000.000/0000-00', 
          'data-mask-validation': 'cnpj' 
        });
        await loadScript();

        // Valid CNPJ but typed with some noise (which mask usually prevents, but if pasted or set directly)
        // 06.990.590/0001-23
        input.value = '06.990.590/0001-23'; // Simulating value already having format or noise
        triggerBlurEvent(input);

        expect(input.validity.customError).toBe(false);
      });

      it('rejects a value with valid check digits that does not have 14 characters', async () => {
        const input = createInput({
          'data-mask': '0000',
          'data-mask-validation': 'cnpj',
        });
        await loadScript();

        typeText(input, '1244');
        expect(input.validationMessage).toContain('Invalid CNPJ');
      });

      describe('alphanumeric CNPJ', () => {
        const createCnpjInput = () =>
          createInput({
            'data-mask': 'AA.AAA.AAA/AAAA-00',
            'data-mask-validation': 'cnpj',
          });

        it('should mark a valid alphanumeric CNPJ as valid', async () => {
          const input = createCnpjInput();
          await loadScript();

          typeText(input, '12ABC34501DE35');
          expect(input.value).toBe('12.ABC.345/01DE-35');
          expect(input.validity.customError).toBe(false);
        });

        it('should mark an alphanumeric CNPJ with invalid check digits as invalid', async () => {
          const input = createCnpjInput();
          await loadScript();

          typeText(input, '12ABC34501DE36');
          expect(input.validity.customError).toBe(true);
          expect(input.validationMessage).toContain('Invalid CNPJ');
        });

        it('should accept lowercase letters', async () => {
          const input = createCnpjInput();
          await loadScript();

          typeText(input, '12abc34501de35');
          expect(input.validity.customError).toBe(false);
        });
      });
    });

    describe('Validity while typing', () => {
      it('blocks form submission for an incomplete value without a blur', async () => {
        const form = document.createElement('form');
        document.body.appendChild(form);
        const input = createInput({ 'data-mask': '000.000.000-00' });
        form.appendChild(input);
        await loadScript();

        typeText(input, '123');
        expect(form.checkValidity()).toBe(false);
      });

      it('marks an invalid CPF as invalid without a blur', async () => {
        const input = createInput({
          'data-mask': '000.000.000-00',
          'data-mask-validation': 'cpf',
        });
        await loadScript();

        typeText(input, '11111111111');
        expect(input.validity.customError).toBe(true);
        expect(input.validationMessage).toContain('Invalid CPF');
      });

      it('becomes valid once the value is completed', async () => {
        const input = createInput({
          'data-mask': '000.000.000-00',
          'data-mask-validation': 'cpf',
        });
        await loadScript();

        typeText(input, '5299822472');
        expect(input.validity.customError).toBe(true);

        typeText(input, '5');
        expect(input.validity.customError).toBe(false);
      });

      it('becomes valid again when the field is emptied', async () => {
        const input = createInput({ 'data-mask': '000' });
        await loadScript();

        typeText(input, '1');
        expect(input.validity.customError).toBe(true);

        pressBackspace(input);
        expect(input.validity.customError).toBe(false);
      });
    });

    describe('Leaving a field (#17)', () => {
      it('reports an invalid value, which makes the browser keep focus there until it is fixed', async () => {
        const input = createInput({ 'data-mask': '000.000.000-00' });
        await loadScript();
        const reportValidity = vi.spyOn(input, 'reportValidity');

        typeText(input, '123');
        triggerBlurEvent(input);

        expect(reportValidity).toHaveBeenCalledOnce();
      });

      it('does not report while the user is still typing', async () => {
        const input = createInput({ 'data-mask': '000.000.000-00' });
        await loadScript();
        const reportValidity = vi.spyOn(input, 'reportValidity');

        typeText(input, '123');

        expect(reportValidity).not.toHaveBeenCalled();
      });

      it('reports nothing when the value is valid', async () => {
        const input = createInput({ 'data-mask': '000' });
        await loadScript();
        const reportValidity = vi.spyOn(input, 'reportValidity');

        typeText(input, '123');
        triggerBlurEvent(input);

        expect(reportValidity).not.toHaveBeenCalled();
      });
    });
    
    describe('MinLength', () => {
       it('should set minLength based on mask length', async () => {
        const input = createInput({ 'data-mask': '000' });
        await loadScript();
        
        // Mask length is 3
        triggerInputEvent(input, '1');
        expect(input.minLength).toBe(3);
       });
       
       it('should report error if length is insufficient on blur', async () => {
         const input = createInput({ 'data-mask': '000' });
         await loadScript();
         
         triggerInputEvent(input, '12'); // Only 2 chars
         triggerBlurEvent(input);
         
         expect(input.validity.customError).toBe(true);
         expect(input.validationMessage).toContain('minimum number of characters');
       });
    });
  });

  describe('Token S — alphabetic only', () => {
    it('keeps letters and stops at the first digit', async () => {
      const input = createInput({ 'data-mask': 'SSS' });
      await loadScript();

      triggerInputEvent(input, 'ab1c');
      expect(input.value).toBe('ab');
    });
  });

  describe('inputMode derived from the mask', () => {
    it('is "numeric" when the mask is only digit tokens', async () => {
      const input = createInput({ 'data-mask': '000.000' });
      await loadScript();

      triggerInputEvent(input, '123456');
      expect(input.inputMode).toBe('numeric');
    });

    it('is "text" when the mask has non-digit tokens', async () => {
      const input = createInput({ 'data-mask': 'AAA-000' });
      await loadScript();

      triggerInputEvent(input, 'ABC123');
      expect(input.inputMode).toBe('text');
    });

    it('is "text" when the mask has no tokens', async () => {
      const input = createInput({ 'data-mask': '--' });
      await loadScript();

      expect(input.inputMode).toBe('text');
    });

    it('does not override an author-provided inputmode', async () => {
      const input = createInput({ 'data-mask': '000', inputmode: 'tel' });
      await loadScript();

      triggerInputEvent(input, '1');
      expect(input.inputMode).toBe('tel');
    });
  });

  describe('Length attributes', () => {
    it('derives maxLength from the mask length', async () => {
      const input = createInput({ 'data-mask': '000.000' });
      await loadScript();

      triggerInputEvent(input, '1');
      expect(input.maxLength).toBe(7);
    });

    it('includes prefix and suffix in the derived length', async () => {
      const input = createInput({
        'data-mask': '000',
        'data-mask-prefix': 'R$ ',
        'data-mask-suffix': ' x',
      });
      await loadScript();

      triggerInputEvent(input, '1');
      expect(input.maxLength).toBe(8);
    });

    it('does not override an author-provided maxlength', async () => {
      const input = createInput({ 'data-mask': '000.000', maxlength: '99' });
      await loadScript();

      triggerInputEvent(input, '1');
      expect(input.maxLength).toBe(99);
    });
  });

  describe('Prefix and suffix round-trip', () => {
    it('does not duplicate the prefix/suffix across input events', async () => {
      const input = createInput({
        'data-mask': '000',
        'data-mask-prefix': 'R$ ',
        'data-mask-suffix': ' x',
      });
      await loadScript();

      triggerInputEvent(input, '12');
      expect(input.value).toBe('R$ 12 x');

      triggerInputEvent(input, 'R$ 123 x');
      expect(input.value).toBe('R$ 123 x');
    });
  });

  describe('Edge cases and regressions', () => {
    // Regression: reverse (currency) masks must not pin minLength to the full
    // mask length, or they reject short-but-valid values on blur.
    it('reverse mask accepts a short value without a minlength error', async () => {
      const input = createInput({
        'data-mask': '0.000.000,00',
        'data-mask-reverse': 'true',
      });
      await loadScript();

      triggerInputEvent(input, '123');
      triggerBlurEvent(input);
      expect(input.validity.customError).toBe(false);
    });

    // Regression: literal removal must not treat mask literals as regex syntax
    // (a special literal like "^" used to strip everything).
    it('treats regex-special mask literals as literals', async () => {
      const input = createInput({ 'data-mask': '00^00' });
      await loadScript();

      triggerInputEvent(input, '1234');
      expect(input.value).toBe('12^34');
    });

    it('leaves an input with an empty mask untouched', async () => {
      const input = createInput({ 'data-mask': '' });
      await loadScript();

      typeText(input, 'abc');
      expect(input.value).toBe('abc');
      expect(input.hasAttribute('maxlength')).toBe(false);
    });

    it('reverse mask does not leave an orphan separator', async () => {
      const input = createInput({
        'data-mask': '000,000,000.00',
        'data-mask-reverse': 'true',
      });
      await loadScript();

      typeText(input, '12');
      expect(input.value).toBe('12');

      typeText(input, '345');
      expect(input.value).toBe('123.45');

      typeText(input, '6');
      expect(input.value).toBe('1,234.56');
    });
  });

  describe('Mask literals that are also valid token characters', () => {
    it('keeps a typed digit that matches a digit literal', async () => {
      const input = createInput({ 'data-mask': '+55 (00) 00000-0000' });
      await loadScript();

      typeText(input, '5511955');
      expect(input.value).toBe('+55 (55) 11955-');
    });

    it('keeps a typed letter that matches a letter literal', async () => {
      const input = createInput({ 'data-mask': 'BR-AAA' });
      await loadScript();

      typeText(input, 'RIB');
      expect(input.value).toBe('BR-RIB');
    });
  });

  describe('Deleting', () => {
    it('re-masks a reverse mask after a backspace', async () => {
      const input = createInput({
        'data-mask': '0.000.000,00',
        'data-mask-reverse': 'true',
      });
      await loadScript();

      typeText(input, '123456');
      pressBackspace(input);
      expect(input.value).toBe('123,45');
    });

    it('removes the separator together with the character after it', async () => {
      const input = createInput({ 'data-mask': '00/00' });
      await loadScript();

      typeText(input, '123');
      expect(input.value).toBe('12/3');

      pressBackspace(input);
      expect(input.value).toBe('12');
    });

    it('can erase a mask that ends with a literal', async () => {
      const input = createInput({ 'data-mask': '(00)' });
      await loadScript();

      typeText(input, '11');
      expect(input.value).toBe('(11)');

      pressBackspace(input, 3);
      expect(input.value).toBe('');
    });

    it('can erase a value that has a prefix', async () => {
      const input = createInput({ 'data-mask': '(00)', 'data-mask-prefix': 'R$ ' });
      await loadScript();

      typeText(input, '1');
      expect(input.value).toBe('R$ (1');

      pressBackspace(input);
      expect(input.value).toBe('');
    });
  });

  describe('Inputs present on load', () => {
    it('sets inputmode and length attributes before any input event', async () => {
      const input = createInput({ 'data-mask': '000.000' });
      await loadScript();

      expect(input.inputMode).toBe('numeric');
      expect(input.minLength).toBe(7);
      expect(input.maxLength).toBe(7);
    });

    it('formats a pre-filled value', async () => {
      const input = createInput({
        'data-mask': '000.000.000-00',
        value: '12345678909',
      });
      await loadScript();

      expect(input.value).toBe('123.456.789-09');
    });

    it('formats a pre-filled value of a reverse mask with a prefix', async () => {
      const input = createInput({
        'data-mask': '0.000.000,00',
        'data-mask-reverse': 'true',
        'data-mask-prefix': 'R$ ',
        value: '123456',
      });
      await loadScript();

      expect(input.value).toBe('R$ 1.234,56');
    });

    it('flags a pre-filled invalid CPF', async () => {
      const input = createInput({
        'data-mask': '000.000.000-00',
        'data-mask-validation': 'cpf',
        value: '11111111111',
      });
      await loadScript();

      expect(input.value).toBe('111.111.111-11');
      expect(input.validity.customError).toBe(true);
    });

    it('leaves an empty input empty and valid', async () => {
      const input = createInput({ 'data-mask': '(00) 0000' });
      await loadScript();

      expect(input.value).toBe('');
      expect(input.validity.valid).toBe(true);
    });

    it('does not move the caret of a field that is not focused', async () => {
      const input = createInput({
        'data-mask': '000',
        'data-mask-suffix': '%',
        value: '50',
      });
      await loadScript();

      expect(input.value).toBe('50%');
      expect(input.selectionStart).toBe(3);
    });

    it('waits for DOMContentLoaded when the script runs while the page is loading', async () => {
      vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
      const input = createInput({ 'data-mask': '000.000', value: '123456' });
      await loadScript();
      expect(input.value).toBe('123456');

      document.dispatchEvent(new Event('DOMContentLoaded'));
      expect(input.value).toBe('123.456');
    });

    it('formats every pre-filled input, not only the first', async () => {
      const first = createInput({ 'data-mask': '00/00', value: '12' });
      const second = createInput({ 'data-mask': '00/00', value: '12' });
      await loadScript();

      expect(first.value).toBe('12/');
      expect(second.value).toBe('12/');
    });

    it('does not write to a field whose value needs no change', async () => {
      const input = createInput({ 'data-mask': '000' });
      await loadScript();

      input.setAttribute('value', '12');
      expect(input.value).toBe('12');
    });
  });

  describe('Inputs added after load', () => {
    it('masks what is typed', async () => {
      await loadScript();
      const input = createInput({ 'data-mask': '00/00' });

      typeText(input, '1234');
      expect(input.value).toBe('12/34');
      expect(input.inputMode).toBe('numeric');
    });

    it('validates on blur', async () => {
      await loadScript();
      const input = createInput({
        'data-mask': '000.000.000-00',
        'data-mask-validation': 'cpf',
      });

      input.value = '111.111.111-11';
      triggerBlurEvent(input);
      expect(input.validationMessage).toContain('Invalid CPF');
    });
  });

  describe('Events outside masked inputs', () => {
    it('leaves an input without a mask untouched', async () => {
      const input = createInput();
      input.setCustomValidity('set by the page');
      await loadScript();

      typeText(input, 'abc');
      triggerBlurEvent(input);

      expect(input.value).toBe('abc');
      expect(input.validationMessage).toBe('set by the page');
      expect(input.hasAttribute('maxlength')).toBe(false);
    });

    it('ignores a blur whose target is not an element', async () => {
      await loadScript();
      const onError = vi.fn();
      window.addEventListener('error', onError);

      triggerBlurEvent(document);

      window.removeEventListener('error', onError);
      expect(onError).not.toHaveBeenCalled();
    });
  });
});
