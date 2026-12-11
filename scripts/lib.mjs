// Shared by the site build and the dev server: the opaque codes that stand in for pair and screen names.
import crypto from 'crypto';
export const sha = (s, n) => crypto.createHash('sha256').update(s).digest('hex').slice(0, n);
export const pairCode = id => sha(`pair:${id}`, 8);
export const variantToken = (id, v) => sha(`variant:${id}:${v}`, 10);
