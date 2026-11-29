CREATE TABLE "med_reminders" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar(128) NOT NULL,
	"med_name" text NOT NULL,
	"time" varchar(5) NOT NULL,
	"dosage" text,
	"last_checked_date" varchar(10),
	"active" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "guardian_links" ADD COLUMN "guardian_phone" varchar(32);--> statement-breakpoint
ALTER TABLE "guardian_links" ADD COLUMN "elder_phone" varchar(32);--> statement-breakpoint
ALTER TABLE "med_reminders" ADD CONSTRAINT "med_reminders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mr_user_idx" ON "med_reminders" USING btree ("user_id");