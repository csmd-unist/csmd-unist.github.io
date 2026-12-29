import { z } from 'zod';
import { clean_yaml_value } from './common.ts';

/** Contact data that stays on the local machine. See docs/ARCHITECTURE.md. */
export const private_contact_schema = z.preprocess(
  clean_yaml_value,
  z.strictObject({ email: z.email().optional() }),
);

export type PrivateContact = z.output<typeof private_contact_schema>;
