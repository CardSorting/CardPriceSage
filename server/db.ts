import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

// Aggressive Neon serverless optimization
neonConfig.webSocketConstructor = ws;
neonConfig.useSecureWebSocket = true;
neonConfig.pipelineConnect = false; // Disable for better connection reuse
neonConfig.fetchConnectionCache = true; // Enable connection caching

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Optimized connection pool for serverless performance
export const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  max: 20, // Optimized for serverless concurrency
  idleTimeoutMillis: 30000, // 30 second idle timeout
  connectionTimeoutMillis: 2000, // Fast connection timeout
});

// High-performance Drizzle configuration with optimizations
export const db = drizzle({ 
  client: pool, 
  schema,
  logger: false // Disable logging in production for performance
});

// Warm connection pool on startup
setTimeout(() => {
  pool.query('SELECT 1').catch(() => {});
}, 100);

export { schema };