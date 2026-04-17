import { z } from 'zod';

export const searchSchema = z.object({
  zip: z
    .string()
    .trim()
    .regex(/^\d{5}$/, 'Please enter a valid 5-digit ZIP code.')
});

export type SearchInput = z.infer<typeof searchSchema>;
