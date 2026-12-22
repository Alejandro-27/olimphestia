import type {
  Room,
  Guest,
  Reservation,
  Product,
  SaleItem,
  Sale,
  Invoice,
  Expense,
  BusinessSettings,
  Paginated,
  Pagination,
} from "./types";

export type { Paginated, Pagination };

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "pendiente" | "admin" | "recepcion" | "superadmin";
  status: string;
  tenantId: string | null;
  tenantName: string | null;
  termsAcceptedAt?: string | null;
}

export interface AuthResponse {
  user: AuthUser;
}

export interface PendingRequest {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  createdAt: string;
  tenantId: string | null;
  tenantName: string | null;
}

export interface TenantInfo {
  id: string;
  name: string;
  slug: string;
  status: string;
  hasSuperadmin?: boolean;
}

export interface SystemOverview {
  totalTenants: number;
  totalUsers: number;
  activeUsers: number;
  pendingUsers: number;
  totalRooms: number;
  occupiedRooms: number;
  totalReservations: number;
  activeReservations: number;
  totalSales: number;
  totalRevenue: number;
}

export interface TenantStats {
  id: string;
  name: string;
  slug: string;
  userCount: number;
  roomCount: number;
  reservationCount: number;
  revenue: number;
}

export interface ApproveRequestInput {
  userId: string;
  role: "admin" | "recepcion";
  tenantId: string;
}

export interface RejectRequestInput {
  userId: string;
}

export interface CreateTenantInput {
  name: string;
  slug: string;
}

export interface UpdateTenantInput {
  name?: string;
  slug?: string;
  status?: string;
}

export interface CreateRecepcionInput {
  name: string;
  email: string;
  password: string;
  tenantId?: string;
}

export interface DashboardReport {
  occupancyRate: number;
  dailyRevenue: number;
  pendingCheckins: Reservation[];
  lowStockProducts: Product[];
}

export interface FinancialReport {
  monthlyRevenue: { month: string; ingresos: number; gastos: number }[];
  totalRevenue: number;
  totalPaid: number;
}

export interface OccupancyReport {
  rate: number;
  totalRooms: number;
  occupiedRooms: number;
  byType: { type: string; total: number; occupied: number }[];
  byStatus: { status: string; count: number }[];
}

function buildQuery(params?: Record<string, string | number | undefined>): string {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "" && value !== "all") {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

const SESSION_EXPIRED_EVENT = "session-expired";
const publicEndpoints = new Set([
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/me",
  "/api/auth/refresh",
]);

// GET cache TTL by resource: catalog/settings change rarely (30s); transactional
// data (reservations/sales/invoices) stays at 10s so the UI remains fresh.
const GET_CACHE_TTL_DEFAULT = 10_000;
const GET_CACHE_TTL_LONG = 30_000;
const LONG_CACHE_PREFIXES = ["/api/rooms", "/api/guests", "/api/products", "/api/settings"];

function getCacheTtl(endpoint: string): number {
  return LONG_CACHE_PREFIXES.some((prefix) => endpoint.startsWith(prefix))
    ? GET_CACHE_TTL_LONG
    : GET_CACHE_TTL_DEFAULT;
}

const getCache = new Map<string, { at: number; data: unknown }>();
const inflightGets = new Map<string, Promise<unknown>>();

export function clearGetCache(): void {
  getCache.clear();
  inflightGets.clear();
}

export function emitSessionExpired(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
  }
}

export function onSessionExpired(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(SESSION_EXPIRED_EVENT, callback);
  return () => window.removeEventListener(SESSION_EXPIRED_EVENT, callback);
}

async function doRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    credentials: "include",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
    ...options,
  });

  const json = await res.json().catch(() => null);

  if (!res.ok) {
    const message = json?.error ?? json?.message ?? `Error en la petición (${res.status})`;
    throw new ApiError(res.status, message);
  }

  if ((options.method ?? "GET").toUpperCase() !== "GET") clearGetCache();

  return json as T;
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = api.auth
      .refresh()
      .then(() => true)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const cacheable = method === "GET" && !endpoint.startsWith("/api/auth");

  if (cacheable) {
    const hit = getCache.get(endpoint);
    if (hit && Date.now() - hit.at < getCacheTtl(endpoint)) return hit.data as T;
    const pending = inflightGets.get(endpoint);
    if (pending) return pending as Promise<T>;
  }

  const run = (async () => {
    try {
      return await doRequest<T>(endpoint, options);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && !publicEndpoints.has(endpoint)) {
        const refreshed = await tryRefreshSession();
        if (refreshed) {
          return doRequest<T>(endpoint, options);
        }
        emitSessionExpired();
      }
      throw error;
    }
  })();

  if (!cacheable) return run;

  inflightGets.set(endpoint, run);
  try {
    const data = await run;
    getCache.set(endpoint, { at: Date.now(), data });
    return data;
  } finally {
    inflightGets.delete(endpoint);
  }
}

async function getAllPages<T>(buildEndpoint: (page: number) => string): Promise<T[]> {
  const first = await request<Paginated<T>>(buildEndpoint(1));
  if (first.pagination.totalPages <= 1) return first.data;
  const rest = await Promise.all(
    Array.from({ length: first.pagination.totalPages - 1 }, (_, index) =>
      request<Paginated<T>>(buildEndpoint(index + 2)),
    ),
  );
  return [...first.data, ...rest.flatMap((page) => page.data)];
}

export const api = {
  auth: {
    login: (data: { email: string; password: string }) =>
      request<AuthResponse>("/api/auth/login", { method: "POST", body: JSON.stringify(data) }),
    register: (data: {
      name: string;
      email: string;
      password: string;
      hotelName?: string;
      acceptTerms: boolean;
    }) =>
      request<AuthResponse>("/api/auth/register", { method: "POST", body: JSON.stringify(data) }),
    me: () => request<AuthUser>("/api/auth/me"),
    logout: () => request<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
    refresh: () => doRequest<AuthResponse>("/api/auth/refresh", { method: "POST" }),
    updateProfile: (data: { name?: string; hotelName?: string | null }) =>
      request<AuthUser>("/api/auth/profile", { method: "PATCH", body: JSON.stringify(data) }),
    changePassword: (data: { currentPassword: string; newPassword: string }) =>
      request<{ ok: boolean }>("/api/auth/password", {
        method: "POST",
        body: JSON.stringify(data),
      }),

    /* ---------- Administración de solicitudes y tenants ---------- */

    pendingRequests: () => request<{ requests: PendingRequest[] }>("/api/auth/pending-requests"),
    approveRequest: (input: ApproveRequestInput) =>
      request<{ user: AuthUser }>(`/api/auth/pending-requests/${input.userId}/approve`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    rejectRequest: (input: RejectRequestInput) =>
      request<{ ok: boolean }>(`/api/auth/pending-requests/${input.userId}/reject`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    tenants: () => request<{ tenants: TenantInfo[] }>("/api/auth/tenants"),
    createTenant: (input: CreateTenantInput) =>
      request<{ id: string; name: string; slug: string }>("/api/auth/tenants", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    updateTenant: (tenantId: string, input: UpdateTenantInput) =>
      request<TenantInfo>(`/api/auth/tenants/${tenantId}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    deleteTenant: (tenantId: string) =>
      request<{ ok: boolean }>(`/api/auth/tenants/${tenantId}`, { method: "DELETE" }),

    /* ---------- Informes del sistema (solo superadmin) ---------- */

    getSystemOverview: () => request<SystemOverview>("/api/auth/system-reports/overview"),
    getTenantsWithStats: () =>
      request<{ tenants: TenantStats[] }>("/api/auth/system-reports/tenants"),

    createRecepcion: (input: CreateRecepcionInput) =>
      request<{ user: AuthUser }>("/api/auth/recepcion", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  },

  rooms: {
    get: (params?: {
      status?: string;
      type?: string;
      floor?: number;
      page?: number;
      limit?: number;
    }) => request<Paginated<Room>>(`/api/rooms${buildQuery(params)}`),
    getAll: (params?: { status?: string; type?: string; floor?: number }) =>
      getAllPages<Room>((page) => `/api/rooms${buildQuery({ ...params, page, limit: 50 })}`),
    create: (data: Omit<Room, "id" | "status">) =>
      request<Room>("/api/rooms", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Room>) =>
      request<Room>(`/api/rooms/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    updateStatus: (id: string, status: Room["status"]) =>
      request<Room>(`/api/rooms/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
  },

  guests: {
    get: (params?: { q?: string; country?: string; page?: number; limit?: number }) =>
      request<Paginated<Guest>>(`/api/guests${buildQuery(params)}`),
    getAll: (params?: { q?: string; country?: string }) =>
      getAllPages<Guest>((page) => `/api/guests${buildQuery({ ...params, page, limit: 50 })}`),
    create: (data: {
      name: string;
      document: string;
      country?: string;
      email?: string;
      phone?: string;
    }) => request<Guest>("/api/guests", { method: "POST", body: JSON.stringify(data) }),
    update: (
      id: string,
      data: Partial<Pick<Guest, "name" | "document" | "country" | "email" | "phone">>,
    ) => request<Guest>(`/api/guests/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  },

  reservations: {
    get: (params?: {
      status?: string;
      roomId?: string;
      guestId?: string;
      page?: number;
      limit?: number;
    }) => request<Paginated<Reservation>>(`/api/reservations${buildQuery(params)}`),
    getAll: (params?: { status?: string; roomId?: string; guestId?: string }) =>
      getAllPages<Reservation>(
        (page) => `/api/reservations${buildQuery({ ...params, page, limit: 50 })}`,
      ),
    create: (data: {
      guestId: string;
      roomId: string;
      checkIn: string;
      checkOut: string;
      guests: number;
      paymentMethod: Reservation["paymentMethod"];
      advancePayment?: number;
      notes?: string;
      acceptCancellationPolicy: boolean;
    }) => request<Reservation>("/api/reservations", { method: "POST", body: JSON.stringify(data) }),
    checkin: (id: string) =>
      request<Reservation>(`/api/reservations/${id}/checkin`, { method: "PATCH" }),
    checkout: (id: string) =>
      request<Reservation>(`/api/reservations/${id}/checkout`, { method: "PATCH" }),
    cancel: (id: string) =>
      request<Reservation>(`/api/reservations/${id}/cancel`, { method: "PATCH" }),
  },

  products: {
    get: (params?: { category?: string; page?: number; limit?: number }) =>
      request<Paginated<Product>>(`/api/products${buildQuery(params)}`),
    getAll: (params?: { category?: string }) =>
      getAllPages<Product>((page) => `/api/products${buildQuery({ ...params, page, limit: 50 })}`),
    create: (data: {
      name: string;
      category: Product["category"];
      price: number;
      currentStock?: number;
      minStock?: number;
      image?: string;
    }) => request<Product>("/api/products", { method: "POST", body: JSON.stringify(data) }),
    updateStock: (id: string, currentStock: number) =>
      request<Product>(`/api/products/${id}/stock`, {
        method: "PATCH",
        body: JSON.stringify({ currentStock }),
      }),
    update: (
      id: string,
      data: Partial<{
        name: string;
        category: Product["category"];
        price: number;
        currentStock: number;
        minStock: number;
        image: string;
        active: boolean;
      }>,
    ) => request<Product>(`/api/products/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    remove: (id: string) => request<null>(`/api/products/${id}`, { method: "DELETE" }),
  },

  sales: {
    get: (params?: { date?: string; page?: number; limit?: number }) =>
      request<Paginated<Sale>>(`/api/sales${buildQuery(params)}`),
    getAll: (params?: { date?: string }) =>
      getAllPages<Sale>((page) => `/api/sales${buildQuery({ ...params, page, limit: 50 })}`),
    create: (data: { items: SaleItem[]; paymentMethod: string; roomId?: string }) =>
      request<Sale>("/api/sales", { method: "POST", body: JSON.stringify(data) }),
  },

  invoices: {
    get: (params?: { status?: string; guestId?: string; page?: number; limit?: number }) =>
      request<Paginated<Invoice>>(`/api/invoices${buildQuery(params)}`),
    getAll: (params?: { status?: string; guestId?: string }) =>
      getAllPages<Invoice>((page) => `/api/invoices${buildQuery({ ...params, page, limit: 50 })}`),
    pay: (id: string, data: { amount: number; paymentMethod?: Reservation["paymentMethod"] }) =>
      request<Invoice>(`/api/invoices/${id}/pay`, { method: "POST", body: JSON.stringify(data) }),
  },

  expenses: {
    get: (params?: { page?: number; limit?: number }) =>
      request<Paginated<Expense>>(`/api/expenses${buildQuery(params)}`),
    getAll: () => getAllPages<Expense>((page) => `/api/expenses${buildQuery({ page, limit: 50 })}`),
    create: (data: {
      category: Expense["category"];
      amount: number;
      date: string;
      note?: string;
    }) => request<Expense>("/api/expenses", { method: "POST", body: JSON.stringify(data) }),
    remove: (id: string) => request<Expense>(`/api/expenses/${id}`, { method: "DELETE" }),
  },

  reports: {
    dashboard: () => request<DashboardReport>("/api/reports/dashboard"),
    financial: (months = 6) => request<FinancialReport>(`/api/reports/financial?months=${months}`),
    occupancy: () => request<OccupancyReport>("/api/reports/occupancy"),
  },

  settings: {
    get: () => request<BusinessSettings>("/api/settings"),
    update: (data: Partial<BusinessSettings>) =>
      request<BusinessSettings>("/api/settings", { method: "PATCH", body: JSON.stringify(data) }),
  },

  payments: {
    createPreference: (data: {
      invoiceId: string;
      description: string;
      amount: number;
      payerEmail: string;
      successUrl?: string;
      failureUrl?: string;
      pendingUrl?: string;
      excludedPaymentMethods?: string[];
      excludedPaymentTypes?: string[];
      defaultPaymentMethodId?: string;
      defaultPaymentTypeId?: string;
      installments?: number;
    }) =>
      request<{ preferenceId: string; initPoint: string }>("/api/payments/preference", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    createPayment: (data: {
      token: string;
      installments?: number;
      paymentMethodId?: string;
      externalReference: string;
      description: string;
      amount: number;
      payerEmail: string;
    }) =>
      request<{ id: string; status: string; transaction_amount: number }>("/api/payments", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    get: (id: string) => request<{ id: string; status: string }>(`/api/payments/${id}`),
    verify: (externalReference: string) =>
      request<{ id: string; status: string; transaction_amount: number } | null>(
        `/api/payments/verify/${externalReference}`,
      ),
  },
};
