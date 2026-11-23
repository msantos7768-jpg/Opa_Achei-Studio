import { desc, eq } from "drizzle-orm";
import {
  generations,
  products,
  projectPages,
  projects,
  type Product,
} from "../../drizzle/schema";
import { getDb } from "../db";
import { saveImageFromDataUrl } from "./imageStorageService";
import { analyzeProductImage } from "./productAnalysisService";

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível neste ambiente.");
  return db;
}

export type ProductInput = {
  name: string;
  currentPrice: number;
  previousPrice?: number | null;
  description?: string | null;
  features?: string | null;
  benefits?: string | null;
  affiliateLink?: string | null;
  notes?: string | null;
  category?: string | null;
  imageDataUrl?: string;
};

export async function listProducts(): Promise<Product[]> {
  const db = await requireDb();
  return db.select().from(products).orderBy(desc(products.createdAt));
}

export async function createProduct(input: ProductInput): Promise<Product> {
  if (!input.imageDataUrl) throw new Error("A fotografia do produto é obrigatória.");
  const db = await requireDb();

  const stored = await saveImageFromDataUrl({
    dataUrl: input.imageDataUrl,
    prefix: "products/photo",
    maxDimension: 2048,
  });

  const inserted = await db
    .insert(products)
    .values({
      name: input.name.trim().slice(0, 200),
      currentPrice: input.currentPrice.toFixed(2),
      previousPrice: input.previousPrice ? input.previousPrice.toFixed(2) : null,
      description: input.description?.trim() || null,
      features: input.features?.trim() || null,
      benefits: input.benefits?.trim() || null,
      affiliateLink: input.affiliateLink?.trim() || null,
      notes: input.notes?.trim() || null,
      category: input.category?.trim() || null,
      imageKey: stored.key,
      imageUrl: stored.url,
      imageMimeType: stored.mimeType,
    })
    .$returningId();

  const created = await db.select().from(products).where(eq(products.id, inserted[0].id)).limit(1);
  const product = created[0];
  if (!product) throw new Error("Não foi possível salvar o produto.");

  // Análise de visão em segundo plano: não bloqueia o cadastro.
  void analyzeProductImage({
    imageKey: product.imageKey,
    productName: product.name,
    description: product.description,
    features: product.features,
  })
    .then(async analysis => {
      if (!analysis) return;
      const freshDb = await getDb();
      if (!freshDb) return;
      await freshDb
        .update(products)
        .set({ analysis: JSON.stringify(analysis), category: product.category ?? analysis.category })
        .where(eq(products.id, product.id));
    })
    .catch(error => console.warn("[products] análise falhou:", (error as Error).message));

  return product;
}

export async function updateProduct(id: number, input: Partial<ProductInput>): Promise<Product> {
  const db = await requireDb();
  const existing = await db.select().from(products).where(eq(products.id, id)).limit(1);
  const product = existing[0];
  if (!product) throw new Error("Produto não encontrado.");

  const values: Record<string, unknown> = {};
  if (input.name !== undefined) values.name = input.name.trim().slice(0, 200);
  if (input.currentPrice !== undefined) values.currentPrice = input.currentPrice.toFixed(2);
  if (input.previousPrice !== undefined) {
    values.previousPrice = input.previousPrice ? input.previousPrice.toFixed(2) : null;
  }
  if (input.description !== undefined) values.description = input.description?.trim() || null;
  if (input.features !== undefined) values.features = input.features?.trim() || null;
  if (input.benefits !== undefined) values.benefits = input.benefits?.trim() || null;
  if (input.affiliateLink !== undefined) values.affiliateLink = input.affiliateLink?.trim() || null;
  if (input.notes !== undefined) values.notes = input.notes?.trim() || null;
  if (input.category !== undefined) values.category = input.category?.trim() || null;

  if (input.imageDataUrl) {
    const stored = await saveImageFromDataUrl({
      dataUrl: input.imageDataUrl,
      prefix: "products/photo",
      maxDimension: 2048,
    });
    values.imageKey = stored.key;
    values.imageUrl = stored.url;
    values.imageMimeType = stored.mimeType;
    values.analysis = null;
  }

  if (Object.keys(values).length > 0) {
    await db.update(products).set(values).where(eq(products.id, id));
  }

  const updated = await db.select().from(products).where(eq(products.id, id)).limit(1);
  const fresh = updated[0];
  if (!fresh) throw new Error("Produto não encontrado após atualização.");

  if (input.imageDataUrl) {
    void analyzeProductImage({
      imageKey: fresh.imageKey,
      productName: fresh.name,
      description: fresh.description,
      features: fresh.features,
    })
      .then(async analysis => {
        if (!analysis) return;
        const freshDb = await getDb();
        if (!freshDb) return;
        await freshDb
          .update(products)
          .set({ analysis: JSON.stringify(analysis), category: fresh.category ?? analysis.category })
          .where(eq(products.id, fresh.id));
      })
      .catch(() => undefined);
  }

  return fresh;
}

export async function deleteProduct(id: number): Promise<{ ok: true }> {
  const db = await requireDb();
  const projectRows = await db.select({ id: projects.id }).from(projects).where(eq(projects.productId, id));
  for (const project of projectRows) {
    await db.delete(generations).where(eq(generations.projectId, project.id));
    await db.delete(projectPages).where(eq(projectPages.projectId, project.id));
    await db.delete(projects).where(eq(projects.id, project.id));
  }
  await db.delete(products).where(eq(products.id, id));
  return { ok: true };
}
