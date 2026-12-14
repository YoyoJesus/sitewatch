import { env } from '$env/dynamic/private';
import { createDb, type Db } from './client';

let cached: Db | undefined;

export function getDb(): Db {
	if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
	cached ??= createDb(env.DATABASE_URL, { max: 2 }).db;
	return cached;
}
