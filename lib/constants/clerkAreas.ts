export const CLERK_AREAS = [
  'Litigation',
  'Land Law & Conveyancing',
  'Corporate & Commercial',
  'Family Law',
  'Criminal Law',
  'Other',
] as const;

export type ClerkArea = (typeof CLERK_AREAS)[number];
