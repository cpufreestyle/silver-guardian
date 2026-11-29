CREATE TABLE "med_checkins" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar(128) NOT NULL,
	"med_reminder_id" integer NOT NULL,
	"checkin_date" varchar(10) NOT NULL,
	"med_time" varchar(5) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "med_checkins" ADD CONSTRAINT "med_checkins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "med_checkins" ADD CONSTRAINT "med_checkins_med_reminder_id_med_reminders_id_fk" FOREIGN KEY ("med_reminder_id") REFERENCES "public"."med_reminders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mc_user_idx" ON "med_checkins" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "mc_date_idx" ON "med_checkins" USING btree ("checkin_date");--> statement-breakpoint
CREATE UNIQUE INDEX "mc_reminder_date_uniq" ON "med_checkins" USING btree ("med_reminder_id","checkin_date");