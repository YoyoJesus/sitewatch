import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/** Shared by the SvelteKit server and the checker scripts, so it takes the URL instead of reading env itself. */
export function createDb(url: string, options: { max?: number } = {}) {
	const client = postgres(url, { max: options.max ?? 5, prepare: false });
	return { db: drizzle(client, { schema }), close: () => client.end() };
}

export type Db = ReturnType<typeof createDb>['db'];
