CREATE SCHEMA "sitewatch";
--> statement-breakpoint
CREATE TABLE "sitewatch"."checks" (
	"id" serial PRIMARY KEY NOT NULL,
	"site_id" text NOT NULL,
	"checked_at" timestamp with time zone NOT NULL,
	"status" smallint,
	"response_ms" integer NOT NULL,
	"up" boolean NOT NULL,
	"redirects" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"final_url" text,
	"error_kind" text,
	"error" text
);
--> statement-breakpoint
CREATE INDEX "checks_site_time_idx" ON "sitewatch"."checks" USING btree ("site_id","checked_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "checks_time_idx" ON "sitewatch"."checks" USING btree ("checked_at");