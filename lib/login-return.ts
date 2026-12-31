/** Tenant login that comes back to the listing they were looking at. */
export const loginToListing = (propertyId: string) =>
  `/login?role=tenant&next=${encodeURIComponent(`/tenant?open=${propertyId}`)}`;
