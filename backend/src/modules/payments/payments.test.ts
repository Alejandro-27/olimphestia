import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  createPreferenceSchema,
  createPaymentSchema,
  paymentIdSchema,
  verifyPaymentSchema,
} from "./schemas.js";
import { AppError } from "../../plugins/error-handler.js";

// Mock de fetch para Mercado Pago
const mockFetch = vi.fn();
globalThis.fetch = mockFetch;

beforeEach(() => {
  mockFetch.mockReset();
  process.env.MP_ACCESS_TOKEN = "TEST-123";
  process.env.MP_PUBLIC_KEY = "TEST-PUBLIC";
  process.env.MP_WEBHOOK_SECRET = "TEST-WEBHOOK-SECRET";
  process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
});

afterEach(() => {
  delete process.env.MP_ACCESS_TOKEN;
  delete process.env.MP_PUBLIC_KEY;
  delete process.env.MP_WEBHOOK_SECRET;
  delete process.env.NEXT_PUBLIC_SITE_URL;
});

describe("schemas de pagos", () => {
  it("createPreferenceSchema rechaza campos desconocidos (.strict)", () => {
    const result = createPreferenceSchema.safeParse({
      invoiceId: "inv_1",
      description: "Factura 1",
      amount: 100,
      payerEmail: "a@b.com",
      campoExtra: "no deberia pasar",
    });
    expect(result.success).toBe(false);
  });

  it("createPreferenceSchema rechaza amount negativo", () => {
    const result = createPreferenceSchema.safeParse({
      invoiceId: "inv_1",
      description: "Factura 1",
      amount: -10,
      payerEmail: "a@b.com",
    });
    expect(result.success).toBe(false);
  });

  it("createPaymentSchema rechaza token vacio", () => {
    const result = createPaymentSchema.safeParse({
      token: "",
      externalReference: "inv_1",
      description: "Pago",
      amount: 100,
      payerEmail: "a@b.com",
    });
    expect(result.success).toBe(false);
  });

  it("paymentIdSchema acepta ID valido", () => {
    const result = paymentIdSchema.safeParse({ id: "pay_123" });
    expect(result.success).toBe(true);
  });

  it("verifyPaymentSchema rechaza externalReference muy largo", () => {
    const result = verifyPaymentSchema.safeParse({
      externalReference: "a".repeat(129),
    });
    expect(result.success).toBe(false);
  });
});

describe("AppError", () => {
  it("tiene statusCode y message", () => {
    const err = new AppError(400, "Test error");
    expect(err.statusCode).toBe(400);
    expect(err.message).toBe("Test error");
  });
});
