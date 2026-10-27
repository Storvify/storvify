import { z } from 'zod';

/** Livscyklus for en bog — fra interview til færdig bog med lyd. */
export const BookStatusSchema = z.enum([
  'draft',
  'interviewing',
  'writing',
  'editing',
  'generating_audio',
  'ready',
  'failed',
]);
export type BookStatus = z.infer<typeof BookStatusSchema>;

/** Status for et job i worker-køen (AI-skrivning, lyd). */
export const JobStatusSchema = z.enum(['queued', 'running', 'completed', 'failed']);
export type JobStatus = z.infer<typeof JobStatusSchema>;
