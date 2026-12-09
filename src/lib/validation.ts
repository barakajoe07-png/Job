export function clampStr(val: string | undefined | null, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

export function isValidFirestoreId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export function sanitizeIdSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'item';
}

export function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function toKenyanShillings(amount: number, currency: string): number {
  if (currency === 'KES') return amount;
  if (currency === 'EUR') return Math.round((amount * 140) / 100) * 100;
  if (currency === 'CAD') return Math.round((amount * 95) / 100) * 100;
  if (currency === 'USD') return Math.round((amount * 130) / 100) * 100;
  return amount;
}

export function formatKes(amount: number, currency = 'KES'): string {
  const kesAmount = toKenyanShillings(amount, currency);
  return `KSh ${kesAmount.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function formatCurrency(amount: number, currency: string): string {
  return formatKes(amount, currency);
}
