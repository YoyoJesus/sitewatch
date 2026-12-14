import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createDb } from '../src/lib/server/db/client';

const url = process.env.DATABASE_URL;
if (!url) {
	console.error('DATABASE_URL is not set');
	process.exit(1);
}

const { db, close } = createDb(url, { max: 1 });
await migrate(db, {
	migrationsFolder: './drizzle',
	migrationsSchema: 'drizzle',
	migrationsTable: '__sitewatch_migrations'
});
await close();
console.log('Migrations applied');
