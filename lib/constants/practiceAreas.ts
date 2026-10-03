export const TOP_AREAS = [
  'Litigation',
  'Land Law & Conveyancing',
  'Corporate & Commercial',
  'Family Law',
  'Criminal Law',
] as const;

export type TopArea = (typeof TOP_AREAS)[number];
export const OTHER = 'Other';
