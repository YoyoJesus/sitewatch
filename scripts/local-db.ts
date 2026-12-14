import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Runs a real Postgres 17 from npm binaries, so local development needs no Docker or system install.
const port = Number(process.env.LOCAL_PG_PORT ?? 54329);
const databaseDir = resolve('.pgdata');
const firstRun = !existsSync(databaseDir);

const pg = new EmbeddedPostgres({
	databaseDir,
	user: 'postgres',
	password: 'postgres',
	port,
	persistent: true,
	onLog: () => {}
});

if (firstRun) await pg.initialise();
await pg.start();
if (firstRun) await pg.createDatabase('sitewatch');

console.log(`Postgres running: postgres://postgres:postgres@localhost:${port}/sitewatch (Ctrl-C to stop)`);

const stop = async () => {
	await pg.stop();
	process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
