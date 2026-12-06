CREATE TABLE "artworks" (
	"id" serial PRIMARY KEY,
	"title" text NOT NULL,
	"student_name" text NOT NULL,
	"grade" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"image_url" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" integer PRIMARY KEY,
	"exhibit_title" text NOT NULL,
	"subtitle" text DEFAULT '' NOT NULL,
	"school_name" text DEFAULT '' NOT NULL,
	"teacher_name" text DEFAULT '' NOT NULL,
	"logo_url" text DEFAULT '' NOT NULL,
	"updated_at" timestamp DEFAULT now()
);
