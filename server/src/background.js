import { waitUntil } from '@vercel/functions';

// Vercel freezes a function once it has replied; this keeps it alive until the work (an email) finishes.
export const background = (promise) => { if (process.env.VERCEL) waitUntil(promise); };
