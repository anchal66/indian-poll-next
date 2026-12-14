// Approximate location of the visitor (country + state), from the hosting provider's IP lookup.
// Used only to add a vote to its state's/country's tally; nothing about the visitor is stored.
import { geoKey } from '../../lib/geo';

export const config = { runtime: 'edge' };

export default function handler(req: Request) {
  const country = req.headers.get('x-vercel-ip-country');
  const region = req.headers.get('x-vercel-ip-country-region');
  return new Response(JSON.stringify({ key: geoKey(country, region) }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
  });
}
