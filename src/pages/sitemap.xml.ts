import type { APIRoute } from 'astro';
import { getPages } from '../data/pages';

export const GET: APIRoute = async ({ site }) =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${(await getPages()).map((page) => `  <url><loc>${new URL(page.path, site)}</loc></url>`).join('\n')}
</urlset>
`, { headers: { 'Content-Type': 'application/xml' } });
