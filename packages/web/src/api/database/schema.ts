import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export * from "./auth-schema";

/** Bug bounty programs (HackerOne-style) with in-scope domains */
export const programs = sqliteTable("programs", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  platform: text("platform").notNull().default("hackerone"), // hackerone | intigriti | bugcrowd | other
  url: text("url"), // program page URL
  scope: text("scope", { mode: "json" }).notNull().$type<string[]>(), // allowed domains/wildcards e.g. ["*.example.com"]
  outOfScope: text("out_of_scope", { mode: "json" }).$type<string[]>().default([]),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

/** A hunt session = one agent conversation against a program */
export const scans = sqliteTable("scans", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  programId: text("program_id").notNull(),
  userId: text("user_id").notNull(),
  title: text("title").notNull().default("Nouvelle chasse"),
  status: text("status").notNull().default("active"), // active | finished
  messages: text("messages", { mode: "json" }).$type<unknown[]>().default([]),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

/** A vulnerability finding discovered by the agent */
export const findings = sqliteTable("findings", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  programId: text("program_id").notNull(),
  scanId: text("scan_id"),
  userId: text("user_id").notNull(),
  title: text("title").notNull(),
  severity: text("severity").notNull().default("info"), // critical | high | medium | low | info
  category: text("category").notNull().default("other"), // xss | sqli | ssrf | idor | headers | tls | cors | secrets | other
  url: text("url"),
  description: text("description"),
  evidence: text("evidence"), // PoC / payload / response excerpt
  status: text("status").notNull().default("new"), // new | confirmed | reported | resolved | false-positive
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

/** Generated disclosure reports */
export const reports = sqliteTable("reports", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  findingId: text("finding_id").notNull(),
  userId: text("user_id").notNull(),
  title: text("title").notNull(),
  cvssScore: text("cvss_score"),
  cvssVector: text("cvss_vector"),
  markdown: text("markdown").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

/** Per-user settings — API keys & model preferences */
export const userSettings = sqliteTable("user_settings", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id").notNull().unique(),
  replicateApiKey: text("replicate_api_key"), // chiffrée côté serveur
  /** "platform" = AI Gateway Runable | "replicate" = propre clé */
  modelProvider: text("model_provider").notNull().default("platform"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});
