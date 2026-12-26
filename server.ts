import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from './src/db/index.ts';
import { createServer as createViteServer } from 'vite';
import authRoutes from './src/server/routes/authRoutes.ts';
import customerRoutes from './src/server/routes/customerRoutes.ts';
import adminRoutes from './src/server/routes/adminRoutes.ts';
import webhookRoutes from './src/server/routes/webhookRoutes.ts';
import developerApiRoutes, { customerApiKeyRoutes } from './src/server/routes/developerApiRoutes.ts';
import megadata4uRoutes from './src/server/routes/megadata4uRoutes.ts';
import optimizerRoutes from './src/server/routes/optimizerRoutes.ts';
import vtuCustomerRoutes from './src/server/routes/vtuCustomerRoutes.ts';
import { DEFAULT_SITE_THEME, loadSiteTheme } from './src/server/siteTheme.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env['PORT'] || 3000);
const isProduction = process.env['NODE_ENV'] === 'production';
let databaseReady = false;

// Verify required schema objects without attempting DDL at runtime.
// The production application account is intentionally not required to own tables.
async function verifyStartupSchema() {
  // Fail clearly when required connection settings were not supplied. Never log their values.
  const requiredSettings = ['SQL_HOST', 'SQL_USER', 'SQL_PASSWORD', 'SQL_DB_NAME'];
  const missingSettings = requiredSettings.filter((name) => !process.env[name]);
  if (missingSettings.length > 0) {
    throw new Error(`Missing required database settings: ${missingSettings.join(', ')}`);
  }

  const client = await pool.connect();
  try {
    const result = await client.query(
      `SELECT
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = current_schema()
            AND table_name = 'users'
            AND column_name = 'profile_picture_data_url'
        ) AS profile_picture_column_exists,
        to_regclass('public.dedicated_virtual_accounts') IS NOT NULL AS dva_table_exists`,
    );
    const row = result.rows[0] as {
      profile_picture_column_exists: boolean;
      dva_table_exists: boolean;
    } | undefined;

    const missingObjects: string[] = [];
    if (!row?.profile_picture_column_exists) {
      missingObjects.push('users.profile_picture_data_url');
    }
    if (!row?.dva_table_exists) {
      missingObjects.push('public.dedicated_virtual_accounts');
    }
    if (missingObjects.length > 0) {
      throw new Error(
        `Required database schema is missing: ${missingObjects.join(', ')}. Apply the existing SQL migrations using the database owner/admin account; the application account must not perform table-owner operations.`,
      );
    }

    console.log('Required database schema verified; no runtime DDL was executed.');
  } finally {
    client.release();
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Security headers compatible with iframe preview and Capacitor WebView
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    }
    if (isProduction) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
      res.setHeader('Content-Security-Policy', "base-uri 'self'; object-src 'none'; frame-ancestors 'self'");
    } else {
      res.setHeader('Content-Security-Policy', "base-uri 'self'; object-src 'none'");
    }
    next();
  });

  // Strict allowlist CORS for split Cloudflare Pages frontend + separate API subdomain.
  // Never reflects arbitrary origins or uses wildcard '*' with credentials.
  const normalizeOrigin = (raw: string): string => raw.trim().replace(/\/+$/, '');
  const allowedOrigins = new Set(
    [
      ...(process.env['ALLOWED_ORIGINS'] || '').split(','),
      process.env['APP_URL'] || '',
    ]
      .map(normalizeOrigin)
      .filter((origin) => /^https?:\/\/[^/\s]+$/i.test(origin)),
  );

  app.use((req, res, next) => {
    const reqOrigin = typeof req.headers.origin === 'string' ? normalizeOrigin(req.headers.origin) : '';
    if (reqOrigin && allowedOrigins.has(reqOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, X-Slip-Source');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  // Capture raw body for payment webhook HMAC signature verification
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as unknown as { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    }),
  );

  // Health probe
  app.get('/api/health', (_req, res) => {
    res.status(databaseReady ? 200 : 503).json({
      ok: databaseReady,
      ready: databaseReady,
      service: 'SmartVarfy API',
      database: databaseReady ? 'ready' : 'initializing',
    });
  });

  // Public website theme (safe defaults if DB is still initializing)
  app.get('/api/theme', async (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60');
    if (!databaseReady) {
      res.json({ ok: true, theme: DEFAULT_SITE_THEME });
      return;
    }
    const theme = await loadSiteTheme();
    res.json({ ok: true, theme });
  });

  // Keep API requests safe until both existing database migrations finish.
  app.use('/api', (req, res, next) => {
    if (req.path === '/health' || req.path === '/theme') return next();
    if (!databaseReady) {
      return res.status(503).json({
        error: 'Service is initializing. Please retry shortly.',
        code: 'DATABASE_INITIALIZING',
      });
    }
    next();
  });

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/webhooks', webhookRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/admin/megadata4u', megadata4uRoutes);
  app.use('/api/admin/optimizer', optimizerRoutes);
  app.use('/api/v1', developerApiRoutes);
  app.use('/api/customer/vtu', vtuCustomerRoutes);
  app.use('/api/customer', customerApiKeyRoutes);
  app.use('/api', customerRoutes);

  // Unknown API route JSON 404
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Prepare production static assets before listening. In AI Studio/dev mode,
  // defer Vite startup until AFTER the HTTP listener has bound the platform port.
  let frontendReady = isProduction;
  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        etag: true,
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, '/');
          if (normalized.endsWith('/index.html') || normalized.endsWith('/sw.js')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (/\/assets\/(services|slips|vtu)\//.test(normalized)) {
            res.setHeader('Cache-Control', 'public, max-age=604800');
          } else if (/\/assets\/.*\.(js|mjs|css|woff2?)$/i.test(normalized)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    app.use((_req, res, next) => {
      if (!frontendReady) {
        return res.status(503).send('SmartVarfy frontend is initializing. Please retry shortly.');
      }
      next();
    });
  }

  // Global error handler (sanitized, never leaks stack traces or DB internals)
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled server error:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  // Bind the required platform port before connecting to SQL or applying migrations.
  // This lets Google AI Studio finish its container startup while initialization runs.
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartVarfy server listening on http://0.0.0.0:${PORT}`);
  });

  server.on('error', (err) => {
    console.error('SmartVarfy HTTP server error:', err);
    process.exitCode = 1;
  });

  // Initialize Vite only after the HTTP listener is bound. This prevents Vite startup
  // from blocking Cloud Run / AI Studio's required PORT listener.
  if (!isProduction) {
    process.env['DISABLE_HMR'] = process.env['DISABLE_HMR'] ?? 'true';
    const disableHmr = process.env['DISABLE_HMR'] === 'true';

    // AI Studio preview uses a WebSocket-free Vite client when HMR is disabled.
    if (disableHmr) {
      const noWsViteClient = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  if (typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + hash;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
const BaseElement = typeof HTMLElement !== 'undefined' ? HTMLElement : class {};
export class ErrorOverlay extends BaseElement {}
`;
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(noWsViteClient);
      });
    }

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !disableHmr,
        ws: !disableHmr ? undefined : false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    frontendReady = true;
    console.log('SmartVarfy Vite frontend initialization completed.');
  }

  // Verify required schema after the HTTP listener is ready. The app account performs
  // read-only catalog checks; schema changes are applied separately by the DB owner.
  let retryDelayMs = 5000;
  while (!databaseReady) {
    try {
      await verifyStartupSchema();
      databaseReady = true;
      console.log('SmartVarfy database initialization completed.');
    } catch (err) {
      console.error('Database initialization failed; will retry:', err instanceof Error ? err.message : 'unknown error');
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
      retryDelayMs = Math.min(retryDelayMs * 2, 60000);
    }
  }
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
