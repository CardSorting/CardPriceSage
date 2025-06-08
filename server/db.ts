import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

// Ultra-aggressive Neon serverless optimization for enterprise performance
neonConfig.webSocketConstructor = ws;
neonConfig.useSecureWebSocket = true;
neonConfig.pipelineConnect = false; // Disable for better connection reuse
neonConfig.fetchConnectionCache = true; // Enable connection caching

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Enterprise-grade connection pool optimized for Neon serverless
export const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  max: 10, // Conservative limit to prevent connection exhaustion
  idleTimeoutMillis: 15000, // Short idle timeout to prevent admin termination
  connectionTimeoutMillis: 3000, // Fast connection timeout for serverless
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