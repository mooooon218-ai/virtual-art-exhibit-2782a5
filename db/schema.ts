import { pgTable, serial, text, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { DEFAULT_THEME, type Theme } from "../src/theme.js";

// Single-row table (id = 1) holding the exhibition and school details.
export const settings = pgTable("settings", {
  id: integer().primaryKey(),
  exhibitTitle: text("exhibit_title").notNull(),
  subtitle: text().notNull().default(""),
  schoolName: text("school_name").notNull().default(""),
  teacherName: text("teacher_name").notNull().default(""),
  logoUrl: text("logo_url").notNull().default(""),
  theme: jsonb().$type<Theme>().notNull().default(DEFAULT_THEME),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const artworks = pgTable("artworks", {
  id: serial().primaryKey(),
  title: text().notNull(),
  studentName: text("student_name").notNull(),
  grade: text().notNull().default(""),
  description: text().notNull().default(""),
  imageUrl: text("image_url").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});
