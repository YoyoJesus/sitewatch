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
	{ id: 'toolsmith-cert', name: 'Toolsmith: Cert', url: 'https://cert.toolsmith.online' },
	{ id: 'toolsmith-project', name: 'Toolsmith: Project', url: 'https://project.toolsmith.online' },
	{ id: 'portfolio', name: 'Portfolio', url: 'https://asternberg.xyz' },
	{
		id: 'ksu-combat-robotics',
		name: 'KSU Combat Robotics',
		url: 'https://ksucombat.club',
		expect: 'https://www.ksucombat.club/'
	},
	{ id: 'speachlist', name: 'SpeachList', url: 'https://speach.asternberg.xyz' },
	{ id: 'sitch', name: 'Sitch (asternberg.xyz)', url: 'https://sitch.asternberg.xyz' },
	{
		id: 'sitch-yoyojesus',
		name: 'Sitch (yoyojesus.xyz)',
		url: 'https://sitch.yoyojesus.xyz',
		expect: 'https://sitch.asternberg.xyz/'
	},
	{ id: 'resume', name: 'Resume (asternberg.xyz)', url: 'https://resume.asternberg.xyz' },
	{ id: 'resume-yoyojesus', name: 'Resume (yoyojesus.xyz)', url: 'https://resume.yoyojesus.xyz' },
	{
		id: 'blog',
		name: 'Blog',
		url: 'https://blog.yoyojesus.xyz',
		note: 'Linked from the portfolio and sitch pages. websiteblog/src/lib/site.ts still says blog.yoyojesus.com, which does not exist.'
	},
	{
		id: 'anthology',
		name: 'Anthology',
		url: 'https://media.yoyojesus.xyz',
		expect: 'https://media.yoyojesus.xyz/login',
		note: 'The sign-in page renders without the database, so a wrong-password sign-in checks that the backend answers.',
		probes: [{ path: '/login', method: 'POST', form: { password: 'sitewatch-probe' }, expectStatus: [400, 429] }]
	},
	{ id: 'drinks-menu', name: 'Drinks menu', url: 'https://drinks-menu-six.vercel.app' },
	{ id: 'linktree', name: 'Links', url: 'https://yoyojesus.xyz' }
];

export const activeSites: Site[] = sites.filter((s) => s.enabled !== false && s.url !== '');
