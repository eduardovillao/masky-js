const CNPJ_POSITIONS_1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const CNPJ_POSITIONS_2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

class inputMask {
  constructor() {
    this.inputs = null;
    this.tokens = {
      '0': {
        validateRule: /\d/,
      },
      'A': {
        validateRule: /[a-zA-Z0-9]/,
      },
      'S': {
        validateRule: /[a-zA-Z]/,
      },
    };
    this.init();
  }

  init() {
    if (document.readyState !== 'complete') {
      window.addEventListener('load', this.init.bind(this));
      return;
    }

    this.getInput();
  }

  getInput() {
    this.inputs = document.querySelectorAll('input[data-mask]');
    this.inputs.forEach((input) => {
      input.addEventListener('input', this.maskInput.bind(this));
      input.addEventListener('blur', this.validateInput.bind(this));
    });
  }

  setInputLength(input, mask, prefix = '', suffix = '') {
    if(input.hasAttribute('minlength') && input.hasAttribute('maxlength')) {
        return;
    }

    const maskLength = mask.length + (prefix?.length || 0) + (suffix?.length || 0);
    const isReverse = input.dataset.maskReverse === 'true';
    if(!isReverse && !input.hasAttribute('minlength')) {
        input.minLength = maskLength;
    }

    if(!input.hasAttribute('maxlength')) {
        input.maxLength = maskLength;
    }
  }

  setInputMode(input, mask) {
    if(input.hasAttribute('inputMode')) {
      return;
    }

    const filteredTokens = [...mask].filter((char) => this.tokens[char]);
    const uniqueTokens = [...new Set(filteredTokens)];
    const isOnlyNumericMask = uniqueTokens.length === 1 && uniqueTokens[0] === '0';
    input.inputMode = isOnlyNumericMask ? 'numeric' : 'text';
  }

  maskInput(event) {
    const input = event.target;
    const mask = input.dataset.mask;
    const prefix = input.dataset.maskPrefix;
    const suffix = input.dataset.maskSuffix;

    this.setInputLength(input, mask, prefix, suffix);
    this.setInputMode(input, mask);

    const maskedValue = this.applyMask(
      this.removeAffixes(input.value, prefix, suffix),
      mask,
      input.dataset.maskReverse === 'true',
      /^delete/.test(event.inputType),
      prefix,
      suffix
    );

    input.value = maskedValue;
    if (suffix && maskedValue) {
      const caretBeforeSuffix = maskedValue.length - suffix.length;
      input.setSelectionRange(caretBeforeSuffix, caretBeforeSuffix);
    }

    input.setCustomValidity(this.getValidationMessage(input));
  }

  removeAffixes(value, prefix, suffix) {
    if (prefix && value.startsWith(prefix)) {
      value = value.substring(prefix.length);
    }

    if (suffix && value.endsWith(suffix)) {
      value = value.substring(0, value.length - suffix.length);
    }

    return value;
  }

  applyMask(value, mask, isReverse, isDeleting, prefix, suffix) {
    const maskChars = [...mask];
    if (isReverse) {
      value = [...value].reverse().join('');
      maskChars.reverse();
    }

    const maskLiterals = new Set(maskChars.filter((char) => !this.tokens[char]));
    let maskedValue = '';
    let pendingLiterals = '';
    let valueIndex = 0;

    for (const maskChar of maskChars) {
      const token = this.tokens[maskChar];
      if (!token) {
        pendingLiterals += maskChar;
        continue;
      }

      if (pendingLiterals && value.startsWith(pendingLiterals, valueIndex)) {
        valueIndex += pendingLiterals.length;
      }

      while (
        maskLiterals.has(value[valueIndex]) &&
        !token.validateRule.test(value[valueIndex])
      ) {
        valueIndex++;
      }

      if (
        valueIndex >= value.length ||
        !token.validateRule.test(value[valueIndex])
      ) {
        break;
      }

      maskedValue += pendingLiterals + value[valueIndex++];
      pendingLiterals = '';
    }

    if (!isReverse && !isDeleting && value) {
      maskedValue += pendingLiterals;
    }

    if (!maskedValue) {
      return '';
    }

    if (isReverse) {
      maskedValue = [...maskedValue].reverse().join('');
    }

    return (prefix || '') + maskedValue + (suffix || '');
  }

  getValidationMessage(input) {
    const value = input.value;
    const minLength = input.minLength;
    const validationMethod = input.dataset.maskValidation;
    if (value && value.length < minLength) {
      return `The minimum number of characters required is ${minLength}. Please complete the field.`;
    }

    const validationMethods = {
      cpf: this.isValidCPF,
      cnpj: this.isValidCNPJ,
    };

    if (
      value &&
      validationMethods[validationMethod] &&
      !validationMethods[validationMethod](value)
    ) {
      return `Invalid ${validationMethod.toUpperCase()}. Please enter a valid value.`;
    }

    return '';
  }

  validateInput(event) {
    const input = event.target;
    const message = this.getValidationMessage(input);
    input.setCustomValidity(message);
    if (message) {
      input.reportValidity();
    }
  }

  isValidCPF(cpf) {
    const sanitizedCPF = cpf.replace(/[^\d]+/g, '');
    if (sanitizedCPF.length !== 11 || /^(\d)\1{10}$/.test(sanitizedCPF)) {
      return false;
    }

    for (
      let verifierPosition = 9;
      verifierPosition < 11;
      verifierPosition++
    ) {
      let sumOfProducts = 0;

      for (
        let digitIndex = 0;
        digitIndex < verifierPosition;
        digitIndex++
      ) {
        const digit = parseInt(sanitizedCPF[digitIndex]);
        const weight = verifierPosition + 1 - digitIndex;
        sumOfProducts += digit * weight;
      }

      const expectedVerifier = ((sumOfProducts * 10) % 11) % 10;

      const actualVerifier = parseInt(sanitizedCPF[verifierPosition]);
      if (actualVerifier !== expectedVerifier) {
        return false;
      }
    }

    return true;
  }

  isValidCNPJ(cnpj) {
    cnpj = cnpj.toUpperCase().replace(/[^\dA-Z]/g, '');

    if (!/^[\dA-Z]{12}\d\d$/.test(cnpj) || /^(\d)\1+$/.test(cnpj)) {
      return false;
    }

    const calculateDigit = (base, positions) => {
      let sum = 0;
      for (let i = 0; i < base.length; i++) {
        sum += (base.charCodeAt(i) - 48) * positions[i];
      }
      const remainder = sum % 11;
      return remainder < 2 ? 0 : 11 - remainder;
    };

    const baseCNPJ = cnpj.slice(0, 12);
    const digit1 = calculateDigit(baseCNPJ, CNPJ_POSITIONS_1);
    const digit2 = calculateDigit(baseCNPJ + digit1, CNPJ_POSITIONS_2);

    return cnpj === baseCNPJ + digit1 + digit2;
  }
}

new inputMask();
