import { z } from 'zod'
import { isNonDisposableEmail } from './contactEmail.js'

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter at least 2 characters.').max(100, 'Please keep your name under 100 characters.'),
  email: z.string().trim().email('Enter a valid email address.').max(254, 'Email address is too long.')
    .refine(isNonDisposableEmail, 'Please use a non-disposable email address.'),
  phone: z.string().trim().max(40, 'Please keep your phone number under 40 characters.').default(''),
  company: z.string().trim().max(120, 'Please keep your company name under 120 characters.').default(''),
  service: z.string().trim().min(2, 'Choose a service so we can direct your enquiry.').max(100, 'Please choose a valid service.'),
  message: z.string().trim().min(10, 'Please add at least 10 characters.').max(2000, 'Please keep your message under 2,000 characters.'),
})
