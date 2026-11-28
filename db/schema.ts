import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
const fields = () => ({
  id: text("id").primaryKey(),
  data: text("data").notNull(),
  status: text("status").notNull().default("draft"),
  sort: integer("sort").notNull().default(0),
  deleted: integer("deleted").notNull().default(0),
  updated: text("updated").notNull(),
});
export const profiles = sqliteTable("profiles", fields());
export const skills = sqliteTable("skills", fields());
export const projects = sqliteTable("projects", fields());
export const projectBlocks = sqliteTable("project_blocks", fields());
export const categories = sqliteTable("categories", fields());
export const tags = sqliteTable("tags", fields());
export const socialAccounts = sqliteTable("social_accounts", fields());
export const socialPosts = sqliteTable("social_posts", fields());
export const socialMetrics = sqliteTable("social_metrics", fields());
export const experiences = sqliteTable("experiences", fields());
export const mediaAssets = sqliteTable("media_assets", fields());
export const siteSettings = sqliteTable("site_settings", fields());
