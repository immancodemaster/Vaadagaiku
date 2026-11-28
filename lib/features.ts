// Feature flags. Hourly turf booking is hidden for launch: its payment flow
// still writes bookings from the browser and needs a server-side rebuild first.
export const HOURLY_ENABLED = process.env.NEXT_PUBLIC_ENABLE_HOURLY === 'true';
