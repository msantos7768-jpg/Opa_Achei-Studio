import { eq } from "drizzle-orm";
import { brandSettings, type BrandSettings } from "../../drizzle/schema";
import { getDb } from "../db";

const BRAND_ROW_ID = 1;

const DEFAULT_BRAND = {
  brandName: "OpaAchei!!",
  primaryColor: "#FF7043",
  secondaryColor: "#FFF4E8",
  accentColor: "#242044",
  complementaryColor: "#668C69",
  typographyPreferences:
    "Grotesca moderna e amigável para títulos, com pesos extra bold e condensados; serifa elegante apenas em acentos.",
  visualReferences:
    "Estética de e-commerce moderno com pinceladas orgânicas, formas 3D suaves e muita luz; nada de visual corporativo frio.",
};

export async function getBrandSettings(): Promise<BrandSettings> {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível neste ambiente.");

  const rows = await db
    .select()
    .from(brandSettings)
    .where(eq(brandSettings.id, BRAND_ROW_ID))
    .limit(1);

  if (rows[0]) return rows[0];

  await db.insert(brandSettings).values({ id: BRAND_ROW_ID, ...DEFAULT_BRAND });
  const created = await db
    .select()
    .from(brandSettings)
    .where(eq(brandSettings.id, BRAND_ROW_ID))
    .limit(1);
  if (!created[0]) throw new Error("Não foi possível criar as configurações de marca.");
  return created[0];
}

export type BrandUpdate = {
  brandName?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  complementaryColor?: string;
  typographyPreferences?: string | null;
  visualReferences?: string | null;
};

export async function updateBrandSettings(patch: BrandUpdate): Promise<BrandSettings> {
  await getBrandSettings();
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível neste ambiente.");

  const values: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) values[key] = value;
  }
  if (Object.keys(values).length > 0) {
    await db.update(brandSettings).set(values).where(eq(brandSettings.id, BRAND_ROW_ID));
  }
  return getBrandSettings();
}

export async function setBrandLogo(logo: { key: string; url: string } | null): Promise<BrandSettings> {
  await getBrandSettings();
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível neste ambiente.");
  await db
    .update(brandSettings)
    .set({ logoKey: logo?.key ?? null, logoUrl: logo?.url ?? null })
    .where(eq(brandSettings.id, BRAND_ROW_ID));
  return getBrandSettings();
}
