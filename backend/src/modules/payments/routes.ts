import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import {
  createPreference,
  createPayment,
  getPayment,
  verifyPaymentByExternalReference,
} from "./service.js";
import {
  createPreferenceSchema,
  createPaymentSchema,
  paymentIdSchema,
  verifyPaymentSchema,
} from "./schemas.js";

export default async function paymentRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.post(
    "/api/payments/preference",
    {
      preHandler: [app.authenticate],
      schema: { body: createPreferenceSchema },
    },
    async (req, reply) => {
      const preference = await createPreference(req.body);
      reply.send({ preferenceId: preference.id, initPoint: preference.init_point });
    },
  );

  typedApp.post(
    "/api/payments",
    {
      preHandler: [app.authenticate],
      config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
      schema: { body: createPaymentSchema },
    },
    async (req, reply) => {
      const payment = await createPayment(req.body);
      reply.code(201).send(payment);
    },
  );

  typedApp.get(
    "/api/payments/:id",
    {
      preHandler: [app.authenticate],
      schema: { params: paymentIdSchema },
    },
    async (req) => {
      return getPayment(req.params.id);
    },
  );

  typedApp.get(
    "/api/payments/verify/:externalReference",
    {
      preHandler: [app.authenticate],
      schema: { params: verifyPaymentSchema },
    },
    async (req) => {
      return verifyPaymentByExternalReference(req.params.externalReference);
    },
  );
}
