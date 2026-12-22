import { randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { expenses } from "../../db/schema.js";
import { AppError } from "../../plugins/error-handler.js";
import type { CreateExpenseInput } from "./schemas.js";
import { offsetOf, paginated, type PaginationInput } from "../../lib/pagination.js";

export async function listExpenses(tenantId: string, filters: PaginationInput) {
  const { page, limit } = filters;
  const conditions = [eq(expenses.tenantId, tenantId)];

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(expenses)
    .where(and(...conditions));
  const total = countRow?.count ?? 0;

  const rows = await db
    .select()
    .from(expenses)
    .where(and(...conditions))
    .orderBy(desc(expenses.date), desc(expenses.createdAt))
    .limit(limit)
    .offset(offsetOf(page, limit));

  return paginated(rows, page, limit, total);
}

export async function createExpense(tenantId: string, input: CreateExpenseInput) {
  const id = randomUUID();
  await db.insert(expenses).values({ id, tenantId, ...input, createdAt: new Date().toISOString() });
  return getExpenseById(tenantId, id);
}

export async function getExpenseById(tenantId: string, id: string) {
  const expense = (
    await db
      .select()
      .from(expenses)
      .where(and(eq(expenses.id, id), eq(expenses.tenantId, tenantId)))
      .limit(1)
  )[0];
  if (!expense) throw new AppError(404, "Gasto no encontrado");
  return expense;
}

export async function deleteExpense(tenantId: string, id: string) {
  await getExpenseById(tenantId, id);
  await db.delete(expenses).where(and(eq(expenses.id, id), eq(expenses.tenantId, tenantId)));
  return { id };
}
