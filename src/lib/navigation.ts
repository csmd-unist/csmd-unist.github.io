/** Menu of the site, in the order of the original one. */
import { PUBLICATION_GROUPS } from './publications.ts';

export interface MenuLink {
  label: string;
  href: string;
}

export interface MenuItem extends MenuLink {
  children: readonly MenuLink[];
}

/** Sections of /members/. The id is also the element id of the section. */
export const MEMBER_SECTIONS = [
  { id: 'professor', title: 'Professor' },
  { id: 'postdoc', title: 'Post-doctoral Researcher' },
  { id: 'students', title: 'Students' },
  { id: 'alumni', title: 'Alumni' },
] as const;

export const MENU_ITEMS: readonly MenuItem[] = [
  { label: 'Home', href: '/', children: [] },
  { label: 'News', href: '/news/', children: [] },
  {
    label: 'Research',
    href: '/research/',
    children: [
      { label: 'Research Topics', href: '/research/topics/' },
      { label: 'Projects', href: '/research/projects/' },
      { label: 'Equipments', href: '/research/equipments/' },
    ],
  },
  {
    label: 'Members',
    href: '/members/',
    children: MEMBER_SECTIONS.map(({ id, title }) => ({ label: title, href: `/members/#${id}` })),
  },
  {
    label: 'Publications',
    href: '/publications/',
    children: PUBLICATION_GROUPS.map(({ id, title }) => ({ label: title, href: `/publications/#${id}` })),
  },
  { label: 'Lectures', href: '/lectures/', children: [] },
  { label: 'Opening', href: '/opening/', children: [] },
  { label: 'Contact', href: '/contact/', children: [] },
];

export type CurrentState = 'page' | 'true' | undefined;

/** Value of aria-current: "page" for the page itself, "true" for its parent menu. */
export function get_current_state(href: string, current_path: string): CurrentState {
  if (href === current_path) return 'page';
  return href !== '/' && !href.includes('#') && current_path.startsWith(href) ? 'true' : undefined;
}
