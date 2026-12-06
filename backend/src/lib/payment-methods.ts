/**
 * Medios de pago habilitados para Colombia en Mercado Pago.
 *
 * Nota: la mayoría requieren activarse previamente en el panel de comerciante
 * de Mercado Pago (https://www.mercadopago.com/developers/panel > Configuración >
 * Medios de pago). Este archivo solo define qué métodos solicitar a MP al crear
 * la preference; si el comerciante no los tiene activados, MP los ignorará.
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

/**
 * Tipos de pago que NO se ofrecen en este PMS (efectivo en efectivo, etc.).
 * Se excluyen para no mostrar métodos irrelevantes para facturas de hotel.
 */
export const CO_EXCLUDED_PAYMENT_TYPES = [
  { id: "atm" },
  { id: "debit_card" }, // se manejan por method id directo si aplica
] as const;

/** Cuotas máximas por defecto (Mercado Crédito y tarjetas). */
export const CO_DEFAULT_INSTALLMENTS = 6;
