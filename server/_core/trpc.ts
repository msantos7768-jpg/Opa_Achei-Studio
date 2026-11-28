import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";
import type { TrpcContext } from "./context";

/** Transforma a lista de erros do Zod em uma frase legível para o usuário. */
function readableValidationMessage(error: ZodError): string {
  return error.issues
    .map(issue => {
      const message = issue.message;
      if (message && !/^(Required|Invalid input|Invalid)$/i.test(message)) {
        return message;
      }

      const field = issue.path.join(".");
      return field ? `${field}: formato inválido` : "Formato inválido";
    })
    .join(" ");
}

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    if (error.cause instanceof ZodError) {
      return { ...shape, message: readableValidationMessage(error.cause) };
    }

    return shape;
  },
});