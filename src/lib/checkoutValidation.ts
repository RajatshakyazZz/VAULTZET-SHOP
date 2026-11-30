export function sanitizePhoneInput(val: string): string {
  let digits = String(val || '').replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length > 10) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length > 10) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

const FAKE_NAMES = new Set([
  'test', 'testing', 'abc', 'abcd', 'abcde', 'xyz', 'fake', 'demo',
  'user', 'admin', 'asdf', 'asdfg', 'qwerty', 'none', 'null', 'hello',
  'sample', 'example',
]);

export function validateFullName(val: string): string | null {
  const clean = String(val || '').trim().replace(/\s+/g, ' ');
  if (!clean) return 'Full Name is required.';
  if (clean.length < 3) return 'Please enter your real full name (at least 3 letters).';
  if (!/^[a-zA-Z\s.]+$/.test(clean)) return 'Name can only contain letters and spaces.';
  if (FAKE_NAMES.has(clean.toLowerCase())) return 'Please enter your real full name.';
  if (/([a-zA-Z])\1{3,}/.test(clean)) return 'Invalid name! Please enter your real full name.';
  if (!/[aeiouyAEIOUY]/.test(clean)) return 'Please enter a valid real name.';
  return null;
}

const FAKE_EMAIL_LOCALS = new Set([
  'test', 'testing', 'abc', 'abcd', 'abcde', 'xyz', 'fake', 'demo',
  'asdf', 'asdfg', 'qwerty', 'sample', 'example',
]);

export function validateEmail(val: string): string | null {
  const clean = String(val || '').trim().toLowerCase();
  if (!clean) return 'Email address is required.';
  const emailRegex =
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  if (!emailRegex.test(clean)) return 'Please enter a valid email address.';
  const [localPart, domain] = clean.split('@');
  if (!localPart || localPart.length < 2 || !domain || domain.length < 3) {
    return 'Please enter a complete email address.';
  }
  if (FAKE_EMAIL_LOCALS.has(localPart)) return 'Please enter your real email address.';
  return null;
}

const FAKE_PHONES = new Set([
  '9876543210', '9123456789', '8765432109', '7654321098', '6543210987',
  '9000000000', '8000000000', '7000000000', '6000000000',
]);

export function validatePhone(val: string): string | null {
  const clean = String(val || '').trim();
  if (!clean) return '10-digit WhatsApp / Phone number is required.';
  if (!/^\d+$/.test(clean)) return 'Phone number can only contain digits.';
  if (clean.length < 10) return `Phone number must be 10 digits (${clean.length}/10 entered).`;
  if (clean.length > 10) return 'Phone number cannot be more than 10 digits.';
  if (!/^[6-9]\d{9}$/.test(clean)) {
    return 'Invalid Indian mobile number! Must start with 6, 7, 8, or 9.';
  }
  if (
    FAKE_PHONES.has(clean) ||
    /^(\d)\1{9}$/.test(clean) ||
    /(\d)\1{5,}/.test(clean) ||
    /^(..)\1{4}$/.test(clean)
  ) {
    return 'Please enter your real 10-digit WhatsApp number.';
  }
  return null;
}
