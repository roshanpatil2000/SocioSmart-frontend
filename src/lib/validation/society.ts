import { z } from 'zod';

/**
 * Client-side validation schema for creating or editing a society.
 * Mirrors backend CreateSocietyDto / UpdateSocietyDto constraints.
 */
export const societySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Society name is required.')
    .max(150, 'Society name must be 150 characters or fewer.'),
  code: z
    .string()
    .trim()
    .min(1, 'Society code is required.')
    .max(50, 'Society code must be 50 characters or fewer.'),
  registrationNo: z
    .string()
    .trim()
    .max(100, 'Registration number must be 100 characters or fewer.')
    .optional(),
  planId: z.string().optional(),
  tagline: z
    .string()
    .trim()
    .max(255, 'Tagline must be 255 characters or fewer.')
    .optional(),
  address: z.string().trim().min(1, 'Address is required.'),
  city: z
    .string()
    .trim()
    .min(1, 'City is required.')
    .max(100, 'City must be 100 characters or fewer.'),
  state: z
    .string()
    .trim()
    .min(1, 'State is required.')
    .max(100, 'State must be 100 characters or fewer.'),
  pincode: z
    .string()
    .trim()
    .min(1, 'Pincode is required.')
    .max(20, 'Pincode must be 20 characters or fewer.'),
  contactNumber: z
    .string()
    .trim()
    .min(1, 'Contact number is required.')
    .max(30, 'Contact number must be 30 characters or fewer.'),
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .email('Enter a valid email address.')
    .max(120, 'Email must be 120 characters or fewer.'),
});

export type SocietyFormValues = z.infer<typeof societySchema>;
export type SocietyFieldErrors = Partial<
  Record<keyof SocietyFormValues, string>
>;
