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
    .max(25, 'Phone number must be 25 characters or fewer.')
    .regex(/^[+0-9()\-\s]{7,25}$/, 'Enter a valid phone number.'),
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .email('Enter a valid email address.')
    .max(120, 'Email must be 120 characters or fewer.'),
  message: z
    .string()
    .trim()
    .max(1000, 'Message must be 1000 characters or fewer.')
    .optional(),
});

export type DemoRequestFormValues = z.infer<typeof demoRequestSchema>;
export type DemoRequestFieldErrors = Partial<
  Record<keyof DemoRequestFormValues, string>
>;
