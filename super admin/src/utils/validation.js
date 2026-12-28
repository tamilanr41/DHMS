export function validateEmail(email) {
  if (!email || !email.trim()) return 'Email address is required.';
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!re.test(email.trim())) return 'Please enter a valid email address.';
  return '';
}

export function validateRequired(value, label = 'This field') {
  if (value === null || value === undefined || String(value).trim() === '') {
    return `${label} is required.`;
  }
  return '';
}

export function validatePhone(phone) {
  if (!phone || !phone.trim()) return 'Contact number is required.';
  const cleaned = phone.replace(/[\s\-()+]/g, '');
  if (cleaned.length < 10 || !/^\d+$/.test(cleaned)) {
    return 'Please enter a valid 10-digit contact number.';
  }
  return '';
}

export function validatePositiveNumber(value, label = 'Amount') {
  const num = Number(value);
  if (Number.isNaN(num) || num < 0) {
    return `${label} must be a valid non-negative number.`;
  }
  return '';
}
