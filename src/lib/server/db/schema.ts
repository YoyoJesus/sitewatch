import { boolean, index, integer, jsonb, pgSchema, serial, smallint, text, timestamp } from 'drizzle-orm/pg-core';
import type { ErrorKind, RedirectHop } from '../../types';

// Its own Postgres schema, so it can share a database with other apps without name clashes.
export const sitewatch = pgSchema('sitewatch');

export const checks = sitewatch.table(
	'checks',
	{
		id: serial('id').primaryKey(),
		siteId: text('site_id').notNull(),
		checkedAt: timestamp('checked_at', { withTimezone: true }).notNull(),
		status: smallint('status'),
		responseMs: integer('response_ms').notNull(),
		up: boolean('up').notNull(),
		redirects: jsonb('redirects').$type<RedirectHop[]>().notNull().default([]),
		finalUrl: text('final_url'),
		errorKind: text('error_kind').$type<ErrorKind>(),
		error: text('error')
	},
	(t) => [index('checks_site_time_idx').on(t.siteId, t.checkedAt.desc()), index('checks_time_idx').on(t.checkedAt)]
);

export type CheckRow = typeof checks.$inferSelect;
export type NewCheckRow = typeof checks.$inferInsert;
