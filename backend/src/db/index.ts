import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "../config/env.js";
import * as schema from "./schema.js";

export const client = postgres(env.databaseUrl, {
  // Pool tuning: 10 connections fits Neon free tier and Render memory; idle
  // connections release after 20s, 10s connect timeout avoids hanging requests,
  // and prepared statements are cached per connection for repeated queries.
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
  prepare: true,
});

export const db = drizzle(client, { schema });
export default db;
