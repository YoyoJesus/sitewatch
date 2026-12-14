import type { Site } from './types';

/** How long check rows are kept. Older rows are deleted after each checker run. */
export const RETENTION_DAYS = 90;
/** A check that takes longer than this counts as a timeout. */
export const TIMEOUT_MS = 15_000;
export const MAX_REDIRECTS = 10;

/**
 * Every watched site. URLs marked `unsure` are listed in the README.
 * Sites with `enabled: false` have no known production URL yet.
 */
export const sites: Site[] = [
	{
		id: 'toolsmith',
		name: 'Toolsmith',
		url: 'https://toolsmith.online',
		expect: 'https://www.toolsmith.online/'
	},
	{ id: 'toolsmith-resume', name: 'Toolsmith: Resume', url: 'https://resume.toolsmith.online' },
	{ id: 'toolsmith-card', name: 'Toolsmith: Card', url: 'https://card.toolsmith.online' },
	{ id: 'toolsmith-email', name: 'Toolsmith: Email', url: 'https://email.toolsmith.online' },
	{ id: 'toolsmith-dependency', name: 'Toolsmith: Dependency Domino', url: 'https://dependency.toolsmith.online' },
	{ id: 'portfolio', name: 'Portfolio', url: 'https://asternberg.xyz' },
	{
		id: 'ksu-combat-robotics',
		name: 'KSU Combat Robotics',
		url: 'https://ksucombat.club',
		expect: 'https://www.ksucombat.club/'
	},
	{ id: 'speachlist', name: 'SpeachList', url: 'https://speach.asternberg.xyz' },
	{
		id: 'sitch',
		name: 'Sitch',
		url: 'https://sitch.asternberg.xyz',
		unsure: true,
		note: 'Not in any repo config; found because sitch-replacement.vercel.app redirects here.'
	},
	{
		id: 'blog',
		name: 'Blog',
		url: 'https://blog.yoyojesus.xyz',
		note: 'Linked from the portfolio and sitch pages. websiteblog/src/lib/site.ts still says blog.yoyojesus.com, which does not exist.'
	},
	{
		id: 'anthology',
		name: 'Anthology',
		url: '',
		enabled: false,
		note: 'No production URL found in the repo.'
	},
	{
		id: 'drinks-menu',
		name: 'Drinks menu',
		url: '',
		enabled: false,
		note: 'astro.config.mjs still has the placeholder site https://example.com.'
	},
	{
		id: 'linktree',
		name: 'Links',
		url: '',
		enabled: false,
		note: 'No production URL found in the repo.'
	}
];

export const activeSites: Site[] = sites.filter((s) => s.enabled !== false && s.url !== '');
