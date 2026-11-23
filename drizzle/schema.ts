import {
  decimal,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Produtos cadastrados. `ownerId` fica nulo enquanto a plataforma é de marca
 * única e já prepara a separação por usuário no futuro.
 */
export const products = mysqlTable(
  "products",
  {
    id: int("id").autoincrement().primaryKey(),
    ownerId: int("ownerId"),
    name: varchar("name", { length: 200 }).notNull(),
    category: varchar("category", { length: 120 }),
    currentPrice: decimal("currentPrice", { precision: 10, scale: 2 }).notNull(),
    previousPrice: decimal("previousPrice", { precision: 10, scale: 2 }),
    description: text("description"),
    features: text("features"),
    benefits: text("benefits"),
    affiliateLink: varchar("affiliateLink", { length: 1024 }),
    notes: text("notes"),
    imageKey: varchar("imageKey", { length: 512 }).notNull(),
    imageUrl: varchar("imageUrl", { length: 512 }).notNull(),
    imageMimeType: varchar("imageMimeType", { length: 80 }),
    analysis: text("analysis"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    createdIdx: index("products_created_idx").on(table.createdAt),
  }),
);

export type Product = typeof products.$inferSelect;
export type InsertProduct = typeof products.$inferInsert;

/** Projetos = uma campanha (uma peça ou um carrossel). */
export const projects = mysqlTable(
  "projects",
  {
    id: int("id").autoincrement().primaryKey(),
    ownerId: int("ownerId"),
    name: varchar("name", { length: 200 }).notNull(),
    productId: int("productId").notNull(),
    format: varchar("format", { length: 32 }).notNull(),
    pagesCount: int("pagesCount").default(1).notNull(),
    artisticStyle: varchar("artisticStyle", { length: 40 }).notNull(),
    customInstructions: text("customInstructions"),
    status: mysqlEnum("status", ["draft", "generating", "ready", "approved", "failed"])
      .default("draft")
      .notNull(),
    approvedGenerationId: int("approvedGenerationId"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    productIdx: index("projects_product_idx").on(table.productId),
    createdIdx: index("projects_created_idx").on(table.createdAt),
  }),
);

export type Project = typeof projects.$inferSelect;
export type InsertProject = typeof projects.$inferInsert;

/** Cada versão de arte gerada (inclui edições por comando). */
export const generations = mysqlTable(
  "generations",
  {
    id: int("id").autoincrement().primaryKey(),
    projectId: int("projectId").notNull(),
    pageNumber: int("pageNumber").default(1).notNull(),
    version: int("version").default(1).notNull(),
    provider: varchar("provider", { length: 60 }).notNull(),
    model: varchar("model", { length: 80 }).notNull(),
    prompt: text("prompt").notNull(),
    command: text("command"),
    referenceImageKey: varchar("referenceImageKey", { length: 512 }),
    generatedImageKey: varchar("generatedImageKey", { length: 512 }),
    generatedImageUrl: varchar("generatedImageUrl", { length: 512 }),
    width: int("width"),
    height: int("height"),
    generationParameters: text("generationParameters"),
    parentGenerationId: int("parentGenerationId"),
    status: mysqlEnum("status", ["pending", "success", "failed"]).default("pending").notNull(),
    errorMessage: text("errorMessage"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    projectIdx: index("generations_project_idx").on(table.projectId),
    createdIdx: index("generations_created_idx").on(table.createdAt),
  }),
);

export type Generation = typeof generations.$inferSelect;
export type InsertGeneration = typeof generations.$inferInsert;

/** Página do carrossel apontando para a versão aprovada/atual. */
export const projectPages = mysqlTable(
  "project_pages",
  {
    id: int("id").autoincrement().primaryKey(),
    projectId: int("projectId").notNull(),
    pageNumber: int("pageNumber").notNull(),
    generationId: int("generationId"),
    imageUrl: varchar("imageUrl", { length: 512 }),
    imageKey: varchar("imageKey", { length: 512 }),
    role: varchar("role", { length: 60 }),
    headline: varchar("headline", { length: 240 }),
    planJson: text("planJson"),
    status: varchar("status", { length: 40 }).default("pending").notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    projectIdx: index("project_pages_project_idx").on(table.projectId),
  }),
);

export type ProjectPage = typeof projectPages.$inferSelect;

/** Configurações de marca (linha única, id = 1). */
export const brandSettings = mysqlTable("brand_settings", {
  id: int("id").autoincrement().primaryKey(),
  brandName: varchar("brandName", { length: 160 }).notNull(),
  logoKey: varchar("logoKey", { length: 512 }),
  logoUrl: varchar("logoUrl", { length: 512 }),
  primaryColor: varchar("primaryColor", { length: 16 }).default("#FF7043").notNull(),
  secondaryColor: varchar("secondaryColor", { length: 16 }).default("#FFF4E8").notNull(),
  accentColor: varchar("accentColor", { length: 16 }).default("#242044").notNull(),
  complementaryColor: varchar("complementaryColor", { length: 16 }).default("#668C69").notNull(),
  typographyPreferences: text("typographyPreferences"),
  visualReferences: text("visualReferences"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type BrandSettings = typeof brandSettings.$inferSelect;

/** Registro de exportações realizadas. */
export const exports = mysqlTable(
  "exports",
  {
    id: int("id").autoincrement().primaryKey(),
    projectId: int("projectId").notNull(),
    generationId: int("generationId"),
    pageNumber: int("pageNumber"),
    fileType: varchar("fileType", { length: 16 }).notNull(),
    width: int("width"),
    height: int("height"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    projectIdx: index("exports_project_idx").on(table.projectId),
  }),
);

export type ExportRecord = typeof exports.$inferSelect;
