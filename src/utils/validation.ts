/** Input validation helpers for client-side defense-in-depth (paired with server DTO validation). */

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidAssetTag(tag: string): boolean {
  // Alphanumeric with hyphens/underscores, 3–32 chars
  return /^[A-Za-z0-9][A-Za-z0-9_-]{2,31}$/.test(tag.trim());
}

export function isNonEmpty(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isSafeNumber(value: string): boolean {
  if (!value.trim()) return true; // optional
  const num = Number(value);
  return Number.isFinite(num) && num >= 0;
}

export function validateDateOrder(startDate: string, endDate: string): boolean {
  if (!startDate || !endDate) return true;
  return endDate >= startDate;
}

/** Strips potential control chars while keeping plain readable text (React also auto-escapes JSX). */
export function cleanText(input: string): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}
