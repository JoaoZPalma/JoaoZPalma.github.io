// The plain facts about João, for search engines and AI tools: used by the <head>
// (Layout.astro) and /llms.txt. Job and school come from the quest log's data.
import experience from './experience.json';
import education from './education.json';

export const person = {
  name: 'João Palma',
  email: 'mail@joaopalma.dev',
  job: experience[0], // the current one comes first
  education: education[0],
  skills: ['Laravel', 'Vue.js', 'PHP', 'TypeScript', 'Tailwind CSS', 'Astro', 'Kubernetes', 'Docker', 'Python'],
  links: [
    { name: 'LinkedIn', url: 'https://www.linkedin.com/in/joaozpalma/' },
    { name: 'GitHub', url: 'https://github.com/joaozpalma' },
  ],
};

export const title = "João Palma, Full-Stack Developer | Palma's Illuminated Codex";
export const description =
  'João Palma is a full-stack developer in Portugal, working with Laravel, Vue and Kubernetes. Projects, experience and notes, told as a pixel-art RPG character sheet.';
