export interface SiteLink {
  label: string;
  href: string;
}

export const links: SiteLink[] = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/aurko-datta-624623284' },
  { label: 'GitHub', href: 'https://github.com/AurkoDatta' },
  { label: 'Resume', href: `${import.meta.env.BASE_URL}Aurko_Resume_2026_Portal.pdf` },
];
