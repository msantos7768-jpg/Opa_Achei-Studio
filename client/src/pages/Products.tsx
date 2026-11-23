import { useState } from "react";
import { Link } from "wouter";
import { Package, Plus, Sparkles, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { PageHeader, EmptyState, MetaLine } from "@/components/studio/ui";
import { ProductForm } from "@/components/studio/ProductForm";
import { formatBRL } from "../../../shared/formats";
import type { Product } from "../../../drizzle/schema";

export default function Products() {
  const utils = trpc.useUtils();
  const products = trpc.products.list.useQuery();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const remove = trpc.products.remove.useMutation({
    onSuccess: async () => {
      await utils.products.list.invalidate();
      await utils.projects.list.invalidate();
      toast.success("Produto excluído.");
      setDeleting(null);
    },
    onError: error => toast.error(error.message),
  });

  return (
    <div className="pb-6">
      <PageHeader
        eyebrow="Biblioteca"
        title="Produtos"
        accent="cadastrados"
        description="Cada produto guarda a foto original, o preço e a análise de visão que a IA usa para não inventar detalhes."
        action={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="h-11 gap-2 rounded-full bg-flame px-5 text-paper shadow-[3px_3px_0_#d9542b] hover:bg-flame/90"
          >
            <Plus className="h-4 w-4" /> Cadastrar produto
          </Button>
        }
      />

      {products.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map(index => (
            <div key={index} className="paper h-72 shimmer" />
          ))}
        </div>
      ) : (products.data ?? []).length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="Nenhum produto por aqui"
          description="Envie a foto de um produto com nome e preço. Depois é só escolher o estilo e deixar a IA dirigir a arte."
          action={
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="rounded-full bg-ink px-5 text-paper"
            >
              Cadastrar produto
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(products.data ?? []).map(product => (
            <article key={product.id} className="paper group flex flex-col overflow-hidden">
              <div className="relative aspect-square overflow-hidden bg-sand">
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
                {product.previousPrice ? (
                  <div className="absolute top-2.5 left-2.5">
                    <span className="sticker sticker-flame">oferta</span>
                  </div>
                ) : null}
              </div>
              <div className="flex flex-1 flex-col gap-2 px-4 py-3.5">
                <div>
                  <h3 className="truncate text-[14.5px] font-bold text-ink">{product.name}</h3>
                  <p className="text-[13px] font-semibold text-flame">
                    {formatBRL(product.currentPrice)}
                    {product.previousPrice ? (
                      <span className="ml-2 text-[11px] font-medium text-ink/35 line-through">
                        {formatBRL(product.previousPrice)}
                      </span>
                    ) : null}
                  </p>
                </div>
                <MetaLine
                  items={[
                    product.category,
                    new Date(product.createdAt).toLocaleDateString("pt-BR"),
                  ]}
                />
                <div className="mt-auto flex items-center gap-1.5 pt-2">
                  <Link href={`/criar?produto=${product.id}`} className="flex-1">
                    <Button size="sm" className="w-full gap-1.5 rounded-full bg-ink text-paper">
                      <Sparkles className="h-3.5 w-3.5" /> Criar arte
                    </Button>
                  </Link>
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-8 w-8 rounded-full border-ink/20"
                    onClick={() => {
                      setEditing(product);
                      setFormOpen(true);
                    }}
                    aria-label="Editar produto"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    className="h-8 w-8 rounded-full border-ink/20 text-destructive hover:bg-destructive/10"
                    onClick={() => setDeleting(product)}
                    aria-label="Excluir produto"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ProductForm open={formOpen} onOpenChange={setFormOpen} product={editing} />

      <AlertDialog open={Boolean(deleting)} onOpenChange={open => !open && setDeleting(null)}>
        <AlertDialogContent className="rounded-2xl border-ink/15 bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle className="display text-xl text-ink">
              Excluir “{deleting?.name}”?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[13px] text-ink/60">
              Os projetos e as artes geradas com este produto também serão removidos. Essa ação não
              pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleting && remove.mutate({ id: deleting.id })}
              className="rounded-full bg-destructive text-destructive-foreground"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
