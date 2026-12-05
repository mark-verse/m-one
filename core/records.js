// Every saved item has an id, a change time and a deleted mark, so syncing can be added later.
export const newRecord = (fields, now, id) => ({ id, updatedAt: now.toISOString(), deleted: false, ...fields });

export const change = (record, fields, now) => ({ ...record, ...fields, updatedAt: now.toISOString() });

export const remove = (record, now) => change(record, { deleted: true }, now);

export const live = (list) => list.filter((r) => !r.deleted);

export const isRecord = (r) => Boolean(r) && typeof r.id === 'string' && r.id.length > 0
  && typeof r.updatedAt === 'string' && typeof r.deleted === 'boolean';

export const isDay = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

// Local calendar day as YYYY-MM-DD.
export const dayOf = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()]
  .map((part) => String(part).padStart(2, '0')).join('-');
