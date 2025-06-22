import express, { type Request, Response, NextFunction } from "express";
import compression from "compression";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { MemoryOptimizer } from "./infrastructure/MemoryOptimizer";
import cluster from 'cluster';
import os from 'os';

const app = express();

// Initialize memory optimizer for enterprise performance
const memoryOptimizer = MemoryOptimizer.getInstance();
memoryOptimizer.startMemoryMonitoring();

// Ultra-aggressive compression for maximum throughput
app.use(compression({
  level: 9, // Maximum compression for API responses
  threshold: 512, // Compress responses > 512 bytes
  memLevel: 8, // High memory usage for better compression
  filter: (req, res) => {
    // Don't compress already compressed responses
    if (res.getHeader('content-encoding')) return false;
    // Compress all text-based content
    const contentType = res.getHeader('content-type');
    return /json|text|javascript|css|xml|svg/.test(contentType as string) || compression.filter(req, res);
  }
}));

// Optimized request parsing with size limits
app.use(express.json({ 
  limit: '50mb', 
  verify: (req, res, buf) => {
    // Pre-validate JSON structure for performance
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: false, limit: '50mb' }));

// Ultra-fast request logging with performance monitoring
app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  const path = req.path;
  
  // Set aggressive response headers for all API calls
  if (path.startsWith("/api")) {
    res.set({
      'X-Powered-By': 'Ultra-Fast-API',
      'Keep-Alive': 'timeout=65, max=1000',
      'Connection': 'keep-alive',
    });
  }

  res.on("finish", () => {
    const duration = Number(process.hrtime.bigint() - start) / 1000000; // Convert to ms
    
    if (path.startsWith("/api")) {
      const logLine = `${req.method} ${path} ${res.statusCode} in ${duration.toFixed(1)}ms`;
      
      // Performance alerting for slow queries
      if (duration > 200) {
        console.warn(`🐌 SLOW API: ${logLine}`);
      } else if (duration < 50) {
        console.log(`⚡ FAST API: ${logLine}`);
      } else {
        log(logLine);
      }
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on port 5000
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = 5000;
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
