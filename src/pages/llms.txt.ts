// A plain-text version of the site for AI tools (https://llmstxt.org), built
// from the same data as the page.
import type { APIRoute } from 'astro';
import { person, description } from '../data/person';
import experience from '../data/experience.json';
import projects from '../data/projects.json';
import { getPages } from '../data/pages';
import certs from '../data/certs.json';

const plain = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');

export const GET: APIRoute = async ({ site }) =>
  new Response(`# ${person.name}

> ${description}

- Website: ${site}
- Email: ${person.email}
${person.links.map((l) => `- ${l.name}: ${l.url}`).join('\n')}
- Works with: ${person.skills.join(', ')}

The site is themed as a role-playing game. Its paladin, stats and jokes are decoration; the facts are below.

## Experience

${experience.map((e) => `- ${e.role}, ${plain(e.org)} (${e.meta}): ${plain(e.description)}`).join('\n')}

## Education

- ${person.education.degree}, ${person.education.school} (${person.education.period})

## Projects

${projects.map((p) => `- ${p.title}: ${plain(p.description)}`).join('\n')}

## Certificates

${certs.map((c) => `- ${c.title}, ${c.issuer} (${c.year})`).join('\n')}

## Pages

${(await getPages()).map((p) => `- [${p.title.split(' | ')[0]}](${new URL(p.path, site)}): ${p.description}`).join('\n')}
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
