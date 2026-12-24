import { z } from 'zod';

/**
 * Client-side validation schema for the Request Demo form.
 * Mirrors the backend CreateDemoRequestDto constraints.
 */
export const demoRequestSchema = z.object({
  contactPerson: z
    .string()
    .trim()
    .min(1, 'Full name is required.')
    .max(100, 'Full name must be 100 characters or fewer.'),
  societyName: z
    .string()
    .trim()
    .min(1, 'Society name is required.')
    .max(150, 'Society name must be 150 characters or fewer.'),
  city: z
    .string()
    .trim()
    .min(1, 'City is required.')
    .max(100, 'City must be 100 characters or fewer.'),
  unitsCount: z
    .string()
    .trim()
    .min(1, 'Total flats is required.')
    .refine((value) => {
      const parsed = Number(value);
      return Number.isInteger(parsed) && parsed >= 1;
    }, 'Enter a valid number of flats (at least 1).'),
  phone: z
    .string()
    .trim()
    .min(1, 'Phone number is required.')
    .regex(/^\d{10}$/, 'Phone number must be exactly 10 digits (numbers only, no country code).'),
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .email('Enter a valid email address.')
    .max(120, 'Email must be 120 characters or fewer.'),
  message: z
    .string()
    .trim()
    .min(1, 'Message is required.')
    .max(1000, 'Message must be 1000 characters or fewer.'),
});

export type DemoRequestFormValues = z.infer<typeof demoRequestSchema>;
export type DemoRequestFieldErrors = Partial<
  Record<keyof DemoRequestFormValues, string>
>;
