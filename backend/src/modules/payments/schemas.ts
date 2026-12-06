import { z } from "zod/v4";

export const createPreferenceSchema = z
  .object({
    invoiceId: z.string().min(1).max(64),
    description: z.string().min(1).max(255),
    amount: z.number().positive().max(1_000_000),
    payerEmail: z.string().email().max(254),
    successUrl: z.string().url().optional(),
    failureUrl: z.string().url().optional(),
    pendingUrl: z.string().url().optional(),
    // Configuración de medios de pago (opcional)
    excludedPaymentMethods: z.array(z.string()).optional(),
    excludedPaymentTypes: z.array(z.string()).optional(),
    defaultPaymentMethodId: z.string().min(1).max(20).optional(),
    defaultPaymentTypeId: z.string().min(1).max(20).optional(),
    installments: z.number().int().min(1).max(12).optional(),
  })
  .strict();

export const createPaymentSchema = z
  .object({
    token: z.string().min(1).max(512),
    installments: z.number().int().min(1).max(12).default(1),
    paymentMethodId: z.string().min(1).max(20).optional(),
    externalReference: z.string().min(1).max(128),
    description: z.string().min(1).max(255),
    amount: z.number().positive().max(1_000_000),
    payerEmail: z.string().email().max(254),
  })
  .strict();

export const paymentIdSchema = z
  .object({
    id: z.string().min(1).max(64),
  })
  .strict();

export const verifyPaymentSchema = z
  .object({
    externalReference: z.string().min(1).max(128),
  })
  .strict();

export type CreatePreferenceInput = z.infer<typeof createPreferenceSchema>;
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
