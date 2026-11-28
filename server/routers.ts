import { initTRPC } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { getBrandSettings, setBrandLogo, updateBrandSettings } from "./services/brandService";

interface AppContext {
  user: unknown;
  req: Parameters<typeof getSessionCookieOptions>[0];
  res: {
    clearCookie: (name: string, options?: Record<string, unknown>) => unknown;
  };
}

const trpc = initTRPC.context<AppContext>().create();
const publicProcedure = trpc.procedure;
const router = trpc.router;
import { checkImageService } from "./services/imageGenerationService";
import { saveImageFromDataUrl } from "./services/imageStorageService";
import { createProduct, deleteProduct, listProducts, updateProduct } from "./services/productsService";
import {
  approveProject,
  editPage,
  getLastGenerationFailure,
  getProjectDetail,
  listProjects,
  regeneratePage,
  registerExport,
  setPageGeneration,
  startGeneration,
} from "./services/studioService";

const productInput = z.object({
  name: z.string().min(2, "Informe o nome do produto").max(200),
  currentPrice: z.number().positive("Informe o preço atual"),
  previousPrice: z.number().positive().nullable().optional(),
  description: z.string().max(4000).nullable().optional(),
  features: z.string().max(4000).nullable().optional(),
  benefits: z.string().max(4000).nullable().optional(),
  affiliateLink: z.string().max(1024).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  category: z.string().max(120).nullable().optional(),
  imageDataUrl: z.string().optional(),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  brand: router({
    get: publicProcedure.query(async () => {
      const brand = await getBrandSettings();
      return brand;
    }),
    update: publicProcedure
      .input(
        z.object({
          brandName: z.string().min(2).max(160).optional(),
          primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
          secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
          accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
          complementaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
          typographyPreferences: z.string().max(2000).nullable().optional(),
          visualReferences: z.string().max(4000).nullable().optional(),
        }),
      )
      .mutation(async ({ input }) => updateBrandSettings(input)),
    uploadLogo: publicProcedure
      .input(z.object({ imageDataUrl: z.string() }))
      .mutation(async ({ input }) => {
        const stored = await saveImageFromDataUrl({
          dataUrl: input.imageDataUrl,
          prefix: "brand/logo",
          maxDimension: 1024,
          keepAlpha: true,
        });
        return setBrandLogo({ key: stored.key, url: stored.url });
      }),
    removeLogo: publicProcedure.mutation(async () => setBrandLogo(null)),
  }),

  products: router({
    list: publicProcedure.query(async () => listProducts()),
    create: publicProcedure.input(productInput).mutation(async ({ input }) => createProduct(input)),
    update: publicProcedure
      .input(productInput.partial().extend({ id: z.number().int().positive() }))
      .mutation(async ({ input }) => {
        const { id, ...rest } = input;
        return updateProduct(id, rest);
      }),
    remove: publicProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input }) => deleteProduct(input.id)),
  }),

  projects: router({
    list: publicProcedure.query(async () => listProjects()),
    detail: publicProcedure
      .input(z.object({ projectId: z.number().int().positive() }))
      .query(async ({ input }) => getProjectDetail(input.projectId)),
    start: publicProcedure
      .input(
        z.object({
          productId: z.number().int().positive(),
          format: z.enum(["square", "vertical", "story", "carousel"]),
          style: z.enum(["minimalista", "oferta", "premium", "divertido", "editorial", "premium3d"]),
          pagesCount: z.number().int().min(2).max(10).optional(),
          instructions: z.string().max(2000).nullable().optional(),
          name: z.string().max(200).nullable().optional(),
        }),
      )
      .mutation(async ({ input }) => startGeneration(input)),
    regenerate: publicProcedure
      .input(
        z.object({
          projectId: z.number().int().positive(),
          pageNumber: z.number().int().min(1).max(10),
          instructions: z.string().max(2000).nullable().optional(),
        }),
      )
      .mutation(async ({ input }) => regeneratePage(input)),
    edit: publicProcedure
      .input(
        z.object({
          projectId: z.number().int().positive(),
          pageNumber: z.number().int().min(1).max(10),
          command: z.string().min(3).max(2000),
        }),
      )
      .mutation(async ({ input }) => editPage(input)),
    approve: publicProcedure
      .input(z.object({ projectId: z.number().int().positive(), generationId: z.number().int().optional() }))
      .mutation(async ({ input }) => approveProject(input)),
    selectVersion: publicProcedure
      .input(
        z.object({
          projectId: z.number().int().positive(),
          pageNumber: z.number().int().min(1).max(10),
          generationId: z.number().int().positive(),
        }),
      )
      .mutation(async ({ input }) => setPageGeneration(input)),
  }),

  exports: router({
    record: publicProcedure
      .input(
        z.object({
          projectId: z.number().int().positive(),
          generationId: z.number().int().nullable().optional(),
          pageNumber: z.number().int().nullable().optional(),
          fileType: z.enum(["png", "jpeg"]),
          width: z.number().int().positive(),
          height: z.number().int().positive(),
        }),
      )
      .mutation(async ({ input }) => {
        await registerExport(input);
        return { ok: true } as const;
      }),
  }),

  diagnostics: router({
    imageService: publicProcedure.query(async () => {
      const status = await checkImageService();
      const lastFailure = await getLastGenerationFailure();
      return { ...status, lastFailure };
    }),
  }),
});

export type AppRouter = typeof appRouter;
