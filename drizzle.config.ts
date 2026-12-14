import { defineConfig } from 'drizzle-kit';

export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle',
	dialect: 'postgresql',
	schemaFilter: ['sitewatch'],
	migrations: { schema: 'drizzle', table: '__sitewatch_migrations' },
	dbCredentials: { url: process.env.DATABASE_URL ?? '' }
});
