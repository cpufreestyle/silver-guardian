CREATE TABLE "guardian_alerts" (
	"id" serial PRIMARY KEY NOT NULL,
	"elder_user_id" varchar(128) NOT NULL,
	"type" varchar(24) NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"location" text,
	"handled" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guardian_links" (
	"id" serial PRIMARY KEY NOT NULL,
	"elder_user_id" varchar(128) NOT NULL,
	"guardian_user_id" varchar(128),
	"bind_code" varchar(12) NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"guardian_label" text,
	"bound_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "guardian_links_bind_code_unique" UNIQUE("bind_code")
);
--> statement-breakpoint
ALTER TABLE "guardian_alerts" ADD CONSTRAINT "guardian_alerts_elder_user_id_users_id_fk" FOREIGN KEY ("elder_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guardian_links" ADD CONSTRAINT "guardian_links_elder_user_id_users_id_fk" FOREIGN KEY ("elder_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guardian_links" ADD CONSTRAINT "guardian_links_guardian_user_id_users_id_fk" FOREIGN KEY ("guardian_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ga_elder_idx" ON "guardian_alerts" USING btree ("elder_user_id");--> statement-breakpoint
CREATE INDEX "ga_created_idx" ON "guardian_alerts" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "gl_elder_idx" ON "guardian_links" USING btree ("elder_user_id");--> statement-breakpoint
CREATE INDEX "gl_guardian_idx" ON "guardian_links" USING btree ("guardian_user_id");--> statement-breakpoint
CREATE INDEX "gl_code_idx" ON "guardian_links" USING btree ("bind_code");