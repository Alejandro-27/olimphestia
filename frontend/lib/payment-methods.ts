/**
 * Medios de pago habilitados para Colombia en Mercado Pago.
 * Se usa para configurar la preference al crear un pago de factura.
 *
 * Nota: la mayoría requieren activarse previamente en el panel de comerciante
 * de Mercado Pago (Configuración > Medios de pago). Este archivo solo define
 * qué métodos solicitar a MP al crear la preference.
 */

/* Tarjetas de crédito y débito */
export const CO_PAYMENT_METHODS_CARDS = [
  { id: "visa" },
  { id: "master" },
  { id: "amex" },
  { id: "diners" },
] as const;

/* Débito bancario online (PSE) */
export const CO_PAYMENT_METHOD_PSE = { id: "pse" } as const;

/* Billeteras digitales */
export const CO_PAYMENT_METHODS_DIGITAL_WALLETS = [{ id: "nequi" }, { id: "daviplata" }] as const;

/* Efectivo en puntos de venta */
export const CO_PAYMENT_METHODS_CASH = [
  { id: "efecty" },
  { id: "baloto" },
  { id: "supergiros" },
] as const;

/** Todos los métodos de pago colombianos soportados por esta integración. */
export const CO_PAYMENT_METHODS = [
  ...CO_PAYMENT_METHODS_CARDS,
  CO_PAYMENT_METHOD_PSE,
  ...CO_PAYMENT_METHODS_DIGITAL_WALLETS,
  ...CO_PAYMENT_METHODS_CASH,
] as const;

export type PaymentMethodId = (typeof CO_PAYMENT_METHODS)[number]["id"];

/** Cuotas máximas por defecto (Mercado Crédito y tarjetas). */
export const CO_DEFAULT_INSTALLMENTS = 6;

/** Etiquetas amigables para mostrar en el UI. */
export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  visa: "Visa",
  master: "Mastercard",
  amex: "American Express",
  diners: "Diners Club",
  pse: "PSE (débito bancario)",
  nequi: "Nequi",
  daviplata: "DaviPlata",
  efecty: "Efecty",
  baloto: "Baloto",
  supergiros: "Súper GIROS",
};
