import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(10).max(128)
}).strict();
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128)
}).strict();
export const passwordSchema = z.object({ password: z.string().min(1) }).strict();

const code = '(?:Key[A-Z]|Digit[0-9]|Space|Comma|Period|Slash|Semicolon|Quote|Minus|Equal|BracketLeft|BracketRight|Backquote)';
const dwellPattern = new RegExp(`^${code}$`);
const flightPattern = new RegExp(`^${code}~${code}$`);
const dwellTime = z.number().finite().min(0).max(1500);
const flightTime = z.number().finite().min(-250).max(1500);

export const timingSchema = z.object({
  dwell: z.record(z.array(dwellTime).min(1).max(80)),
  flight: z.record(z.array(flightTime).min(1).max(80)),
  keyCount: z.number().int().min(30).max(250)
}).strict().superRefine(({ dwell, flight, keyCount }, ctx) => {
  const dwellKeys = Object.keys(dwell);
  const flightKeys = Object.keys(flight);
  const totalTimingValues = [...Object.values(dwell), ...Object.values(flight)].reduce((sum, arr) => sum + arr.length, 0);
  if (dwellKeys.length > 55 || flightKeys.length > 180 || totalTimingValues > 600 || totalTimingValues < 40) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid timing window size' });
  }
  if (dwellKeys.some((key) => !dwellPattern.test(key)) || flightKeys.some((key) => !flightPattern.test(key))) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Unexpected key identifier' });
  }
  if (Object.values(dwell).reduce((sum, arr) => sum + arr.length, 0) > keyCount + 5) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Keystroke count mismatch' });
  }
});

export const evaluationSchema = timingSchema.and(z.object({
  label: z.enum(['genuine', 'impostor']),
  consent: z.literal(true)
}));

export function parse(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) {
    const issue = result.error.issues[0];
    const error = new Error(issue?.message || 'Invalid request body');
    error.status = 400;
    throw error;
  }
  return result.data;
}
