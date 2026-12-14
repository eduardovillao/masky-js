const TOKENS = {
  0: /\d/,
  A: /[a-zA-Z0-9]/,
  S: /[a-zA-Z]/,
};

const VALIDATION_METHODS = {
  cpf: isValidCPF,
  cnpj: isValidCNPJ,
};

const MASKED_INPUT = 'input[data-mask]';

function setInputLength(input, mask, prefix, suffix) {
  const maskLength = mask.length + prefix.length + suffix.length;
  const isReverse = input.dataset.maskReverse === 'true';
  if(!isReverse && !input.hasAttribute('minlength')) {
    input.minLength = maskLength;
  }

  if(!input.hasAttribute('maxlength')) {
    input.maxLength = maskLength;
  }
}

function setInputMode(input, mask) {
  if(input.hasAttribute('inputMode')) {
    return;
  }

  const tokens = [...mask].filter((char) => TOKENS[char]);
  const isOnlyNumericMask = tokens.length && tokens.every((char) => char === '0');
  input.inputMode = isOnlyNumericMask ? 'numeric' : 'text';
}

function maskInput(input, isDeleting) {
  const mask = input.dataset.mask;
  if (!mask) {
    return;
  }

  const prefix = input.dataset.maskPrefix || '';
  const suffix = input.dataset.maskSuffix || '';

  setInputLength(input, mask, prefix, suffix);
  setInputMode(input, mask);

  const raw = input.value;
  const value = removeAffixes(raw, prefix, suffix);
  const selection = input === document.activeElement ? input.selectionStart : null;
  const caret = selection - (raw.startsWith(prefix) ? prefix.length : 0);
  const [masked, position] = applyMask(
    value,
    mask,
    input.dataset.maskReverse === 'true',
    isDeleting,
    Math.max(0, Math.min(value.length, caret))
  );
  const maskedValue = masked ? prefix + masked + suffix : '';

  if (raw !== maskedValue) {
    input.value = maskedValue;
  }

  if (selection !== null && (raw !== maskedValue || caret > value.length)) {
    const next = masked ? prefix.length + position : 0;
    input.setSelectionRange(next, next);
  }

  input.setCustomValidity(getValidationMessage(input));
}

function removeAffixes(value, prefix, suffix) {
  if (prefix && value.startsWith(prefix)) {
    value = value.slice(prefix.length);
  }

  if (suffix && value.endsWith(suffix)) {
    value = value.slice(0, -suffix.length);
  }

  return value;
}

function applyMask(value, mask, isReverse, isDeleting, caret) {
  const maskChars = [...mask];
  if (isReverse) {
    value = [...value].reverse().join('');
    maskChars.reverse();
    caret = value.length - caret;
  }

  const maskLiterals = new Set(maskChars.filter((char) => !TOKENS[char]));
  let maskedValue = '';
  let pendingLiterals = '';
  let valueIndex = 0;
  let position = 0;

  for (const maskChar of maskChars) {
    const token = TOKENS[maskChar];
    if (!token) {
      pendingLiterals += maskChar;
      continue;
    }

    if (pendingLiterals && value.startsWith(pendingLiterals, valueIndex)) {
      valueIndex += pendingLiterals.length;
    }

    while (
      maskLiterals.has(value[valueIndex]) &&
      !token.test(value[valueIndex])
    ) {
      valueIndex++;
    }

    if (
      valueIndex >= value.length ||
      !token.test(value[valueIndex])
    ) {
      break;
    }

    maskedValue += pendingLiterals + value[valueIndex++];
    // Map the last accepted character before the caret through inserted literals.
    if (valueIndex <= caret) {
      position = maskedValue.length;
    }
    pendingLiterals = '';
  }

  if (!isReverse && !isDeleting && value) {
    maskedValue += pendingLiterals;
  }

  if (caret === value.length) {
    position = maskedValue.length;
  }

  return isReverse
    ? [[...maskedValue].reverse().join(''), maskedValue.length - position]
    : [maskedValue, position];
}

function getValidationMessage(input) {
  const value = input.value;
  const minLength = input.minLength;
  const validationMethod = input.dataset.maskValidation?.toLowerCase();
  if (value && value.length < minLength) {
    return `The minimum number of characters required is ${minLength}. Please complete the field.`;
  }

  if (
    value &&
    VALIDATION_METHODS[validationMethod] &&
    !VALIDATION_METHODS[validationMethod](value)
  ) {
    return `Invalid ${validationMethod.toUpperCase()}. Please enter a valid value.`;
  }

  return '';
}

function validateInput(input) {
  const message = getValidationMessage(input);
  input.setCustomValidity(message);
  if (message) {
    input.reportValidity();
  }
}

function calculateCheckDigit(base, weightCycle) {
  let sum = 0;
  for (let i = 0; i < base.length; i++) {
    const weight = 2 + ((base.length - 1 - i) % weightCycle);
    sum += (base.charCodeAt(i) - 48) * weight;
  }

  return ((sum * 10) % 11) % 10;
}

function hasValidCheckDigits(value, weightCycle) {
  const base = value.slice(0, -2);
  const digit1 = calculateCheckDigit(base, weightCycle);
  const digit2 = calculateCheckDigit(base + digit1, weightCycle);

  return !/^(\d)\1+$/.test(value) && value === base + digit1 + digit2;
}

function isValidCPF(cpf) {
  cpf = cpf.replace(/\D/g, '');

  return cpf.length === 11 && hasValidCheckDigits(cpf, 10);
}

function isValidCNPJ(cnpj) {
  cnpj = cnpj.toUpperCase().replace(/[^\dA-Z]/g, '');

  return /^[\dA-Z]{12}\d\d$/.test(cnpj) && hasValidCheckDigits(cnpj, 8);
}

function listenOnMaskedInputs(eventType, handler) {
  document.addEventListener(
    eventType,
    (event) => {
      if (event.target.matches?.(MASKED_INPUT)) {
        handler(event.target, event);
      }
    },
    true
  );
}

function maskInputsOnPage() {
  document.querySelectorAll(MASKED_INPUT).forEach((input) => maskInput(input));
}

if (globalThis.document) {
  listenOnMaskedInputs('input', (input, event) =>
    maskInput(input, /^delete/.test(event.inputType))
  );
  listenOnMaskedInputs('blur', validateInput);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', maskInputsOnPage);
  } else {
    maskInputsOnPage();
  }
}
