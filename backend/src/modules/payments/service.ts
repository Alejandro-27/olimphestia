import { and, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { invoices } from "../../db/schema.js";
import { AppError } from "../../plugins/error-handler.js";
import { CreatePreferenceInput, CreatePaymentInput } from "./schemas.js";
import { CO_PAYMENT_METHODS, CO_DEFAULT_INSTALLMENTS } from "../../lib/payment-methods.js";

const MP_BASE = "https://api.mercadopago.com";

function getAccessToken(): string {
  const token = process.env.MP_ACCESS_TOKEN ?? process.env.MP_TEST_ACCESS_TOKEN;
  if (!token) {
    throw new AppError(500, "MP_ACCESS_TOKEN / MP_TEST_ACCESS_TOKEN no configurado");
  }
  return token;
}

async function mpRequest(path: string, init: RequestInit = {}): Promise<unknown> {
  const res = await fetch(`${MP_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${getAccessToken()}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  const body = (await res.json().catch(() => null)) as { message?: string };
  if (!res.ok) {
    throw new AppError(502, `Mercado Pago error: ${body?.message ?? res.statusText}`);
  }
  return body;
}

function buildPaymentMethods(input: CreatePreferenceInput) {
  const excludedMethods = input.excludedPaymentMethods?.map((id) => ({ id })) ?? [];
  const excludedTypes = input.excludedPaymentTypes?.map((id) => ({ id })) ?? [];

  return {
    // Cuando el comerciante active los métodos locales en el panel de MP,
    // estarán disponibles para el comprador. Aquí no excluimos nada por defecto
    // para que MP muestre todos los habilitados en la cuenta.
    excluded_payment_methods: excludedMethods,
    excluded_payment_types: excludedTypes,
    ...(input.defaultPaymentMethodId
      ? { default_payment_method_id: input.defaultPaymentMethodId }
      : {}),
    ...(input.defaultPaymentTypeId ? { default_payment_type_id: input.defaultPaymentTypeId } : {}),
    ...(input.installments !== undefined
      ? { installments: input.installments }
      : { installments: CO_DEFAULT_INSTALLMENTS }),
  };
}

export async function createPreference(input: CreatePreferenceInput) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const preference = {
    external_reference: `inv_${input.invoiceId}`,
    items: [{ title: input.description, quantity: 1, unit_price: input.amount }],
    payer: { email: input.payerEmail },
    back_urls: {
      success: input.successUrl ?? `${siteUrl}/billing?mp_status=approved`,
      failure: input.failureUrl ?? `${siteUrl}/billing?mp_status=rejected`,
      pending: input.pendingUrl ?? `${siteUrl}/billing?mp_status=pending`,
    },
    auto_return: "approved",
    statement_descriptor: "HOTELMANAGER",
    payment_methods: buildPaymentMethods(input),
    // Metadata para identificar el origen colombiano y los métodos esperados.
    metadata: {
      country: "CO",
      supported_methods: CO_PAYMENT_METHODS.map((m) => m.id),
    },
  };

  return (await mpRequest("/checkout/preferences", {
    method: "POST",
    body: JSON.stringify(preference),
  })) as { id: string; init_point: string };
}

export async function createPayment(input: CreatePaymentInput) {
  const payment = {
    transaction_amount: input.amount,
    token: input.token,
    description: input.description,
    external_reference: input.externalReference,
    installments: input.installments,
    payment_method_id: input.paymentMethodId,
    payer: { email: input.payerEmail },
  };

  return mpRequest("/v1/payments", { method: "POST", body: JSON.stringify(payment) });
}

export async function getPayment(id: string) {
  return mpRequest(`/v1/payments/${id}`);
}

export async function verifyPaymentByExternalReference(externalReference: string) {
  const body = await mpRequest(
    `/v1/payments/search?external_reference=${encodeURIComponent(externalReference)}`,
  );
  const results: { status?: string }[] =
    (body as { results?: { status?: string }[] })?.results ?? [];
  const approved = results.filter((p) => p.status === "approved");
  return approved.length > 0 ? approved[0] : null;
}

export async function markInvoicePaidByMp(invoiceId: string, amount: number, _mpPaymentId: string) {
  const invoice = (await db.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1))[0];
  if (!invoice) throw new AppError(404, "Factura no encontrada");

  const newPaid = Math.round((invoice.advancePayment + amount) * 100) / 100;
  const newTotalDue = Math.max(Math.round((invoice.totalDue - amount) * 100) / 100, 0);
  const status = newTotalDue <= 0 ? "pagada" : "parcial";

  await db
    .update(invoices)
    .set({ advancePayment: newPaid, totalDue: newTotalDue, status })
    .where(and(eq(invoices.id, invoiceId), eq(invoices.tenantId, invoice.tenantId)));

  return (await db.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1))[0];
}
