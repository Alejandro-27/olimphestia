import { z } from "zod/v4";
import type { Paginated, Pagination } from "@hotel/types";

export const paginationQueryShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
};

export interface PaginationInput {
  page: number;
  limit: number;
}

export function offsetOf(page: number, limit: number): number {
  return (page - 1) * limit;
}

export function paginated<T>(data: T[], page: number, limit: number, total: number): Paginated<T> {
  const pagination: Pagination = {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
  return { data, pagination };
}
