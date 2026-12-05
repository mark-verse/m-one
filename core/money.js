// Money is stored as whole paise to avoid rounding errors.
const MAX_RUPEES = 100000000;

export function parseRupees(text) {
  const clean = String(text).replace(/[,\s₹]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) throw new Error('Enter an amount like 250 or 99.50.');
  const paise = Math.round(Number(clean) * 100);
  if (paise <= 0 || paise > MAX_RUPEES * 100) throw new Error('The amount is out of range.');
  return paise;
}

export const formatRupees = (paise) => `₹${(paise / 100).toLocaleString('en-IN', {
  minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2,
})}`;
