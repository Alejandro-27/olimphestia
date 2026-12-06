import crypto from "node:crypto";
import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { markInvoicePaidByMp } from "./service.js";

declare module "fastify" {
  interface FastifyRequest {
    rawBody?: string | Buffer;
  }
}

export default async function mercadopagoWebhook(app: FastifyInstance) {
  // Capturar cuerpo crudo para validar la firma de MP (preParsing se ejecuta antes del parseo JSON)
  app.addHook("preParsing", async (req: FastifyRequest, _reply: FastifyReply, payload: unknown) => {
    if (req.url === "/api/webhooks/mercadopago" && req.method === "POST") {
      req.rawBody = payload as string | Buffer;
    }
  });

  app.post("/api/webhooks/mercadopago", async (req: FastifyRequest, reply: FastifyReply) => {
    const signature = req.headers["x-signature"] as string | undefined;
    const webhookSecret = process.env.MP_WEBHOOK_SECRET;

    // Validar firma cuando hay secreto configurado (obligatorio en produccion)
    if (webhookSecret && signature) {
      const parts = Object.fromEntries(signature.split(";").map((p) => p.split("=")));
      const ts = parts["ts"];
      const hash = parts["hash"];

      if (!ts || !hash) {
        return reply.code(401).send({ error: "Firma de webhook invalida" });
      }

      const rawBody =
        typeof req.rawBody === "string" ? req.rawBody : (req.rawBody?.toString() ?? "{}");
      const body = req.body as { data?: { id?: string } } | undefined;
      const message = `${body?.data?.id ?? ""}:${ts}:${rawBody}`;
      const expected = crypto.createHmac("sha256", webhookSecret).update(message).digest("hex");

      if (!crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(expected, "hex"))) {
        return reply.code(401).send({ error: "Firma de webhook invalida" });
      }
    }

    const body = req.body as
      | {
          type?: string;
          data?: {
            id?: string;
            external_reference?: string;
            status?: string;
            transaction_amount?: number;
          };
        }
      | undefined;

    const { type, data } = body ?? {};

    if (type !== "payment" || !data?.id) {
      return reply.code(400).send({ error: "Evento no soportado" });
    }

    // Solo procesar pagos aprobados; MP reenvia notificaciones, ignoramos el resto silenciosamente
    if (data.status !== "approved") {
      return reply.send({ received: true });
    }

    const externalRef = data.external_reference ?? "";
    const amount = data.transaction_amount ?? 0;

    // external_reference con formato inv_<invoiceId>
    const invoiceId = externalRef.startsWith("inv_") ? externalRef.slice(4) : externalRef;

    if (!invoiceId) {
      return reply.code(400).send({ error: "external_reference invalido" });
    }

    try {
      await markInvoicePaidByMp(invoiceId, amount, data.id);
    } catch (err) {
      // MP puede reenviar notificaciones: si la factura ya esta pagada o no existe, no fallar el webhook
      app.log.warn({ err, mpPaymentId: data.id, invoiceId }, "Webhook MP: factura no procesada");
    }

    return reply.send({ received: true });
  });
}
