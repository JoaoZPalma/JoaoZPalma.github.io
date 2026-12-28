// Every address the site answers to. All of them are the same page with a
// different window open: src/pages/[...path].astro builds them and
// scripts/links.ts opens the window and keeps the address bar in step.
import { getCollection } from 'astro:content';
import places from './places.json';
import { title, description } from './person';

export interface Page {
  path: string;
  title: string;
  description: string;
  /** data-panel of the window it opens; none on the front page */
  panel?: string;
  note?: { date: Date; book?: string };
  /** the 404 page: kept out of search engines */
  missing?: boolean;
}

const CODEX = "João Palma, Palma's Illuminated Codex";

/** src/notes/tomes/some-book.md -> /notes/some-book/ */
export const notePath = (id: string) => `/notes/${id.split('/').pop()}/`;

/** src/projects/uc4me.md -> /projects/uc4me/ */
export const projectPath = (id: string) => `/projects/${id}/`;

const plain = (markdown: string) => {
  const text = markdown.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_#>`]/g, '').replace(/\s+/g, ' ').trim();
  return text.length > 155 ? `${text.slice(0, 155).replace(/\s\S*$/, '')}...` : text;
};

export async function getPages(): Promise<Page[]> {
  const page = (path: string, panel: string, name: string, about: string): Page =>
    ({ path, panel, title: `${name} | ${CODEX}`, description: about });
  return [
    { path: '/', title, description },
    page('/quests/', 'projects', 'Quest Log', 'The work experience of João Palma, full-stack developer: Laravel, Vue and Kubernetes in production, freelance work and a published book.'),
    page('/scrolls/', 'projects', 'Scrolls', 'The degree and certificates of João Palma, full-stack developer: Computer Engineering, Kubernetes, DevOps, Git and front end.'),
    page('/projects/', 'projects', 'Projects', 'Projects by João Palma, full-stack developer: this pixel-art portfolio, self-hosted infrastructure, websites and university work.'),
    ...(await getCollection('projects')).map(({ id, data }) => page(projectPath(id), 'projects', data.title, data.summary)),
    page('/map/', 'projects', 'Quest Map', 'A pixel-art map of Portugal with the places where João Palma studied and worked.'),
    ...places.map((place) =>
      page(`/map/${place.id}/`, 'projects', `${place.name} on the Quest Map`, `What João Palma, full-stack developer, did in ${place.name}, on a pixel-art map of Portugal.`)),
    page('/inventory/', 'inventory', 'Inventory', 'The tools and technologies João Palma works with, from Laravel, Vue and Kubernetes to Vim, laid out as an RPG inventory.'),
    page('/notes/', 'notes', 'Notes', 'Notes and book reviews by João Palma, full-stack developer.'),
    page('/notes/tomes/', 'notes', 'Tome Reviews', 'Book reviews by João Palma, rated in potions.'),
    ...(await getCollection('notes')).map(({ id, body, data }): Page => ({
      ...page(notePath(id), 'notes', data.author ? `Review: ${data.title}` : data.title, plain(body ?? '')),
      note: { date: data.date, book: data.author && data.title },
    })),
    page('/faq/', 'faq', 'FAQ', 'Questions and answers about João Palma, full-stack developer, and this codex.'),
    page('/contacts/', 'contacts', 'Contacts', 'How to reach João Palma, full-stack developer: email, LinkedIn and GitHub.'),
  ];
}
