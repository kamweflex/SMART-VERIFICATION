import { Router } from 'express';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { z } from 'zod';
import { requireAdmin } from '../auth.ts';

const execFileAsync = promisify(execFile);
const router = Router();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../..');
const PUBLIC_ASSETS_ROOT = path.join(PROJECT_ROOT, 'public', 'assets');
const DIST_DIR = path.join(PROJECT_ROOT, 'dist');

const ALLOWED_FOLDERS = ['services', 'slips', 'vtu'] as const;
type AllowedFolder = (typeof ALLOWED_FOLDERS)[number];

const SAFE_FILENAME_RE = /^[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/i;
const IDENTIFY_TIMEOUT_MS = 10_000;
const CONVERT_TIMEOUT_MS = 25_000;

interface ImageAssetRow {
  folder: AllowedFolder;
  name: string;
  url: string;
  bytes: number;
  width: number;
  height: number;
  format: string;
}

interface BundleChunkRow {
  name: string;
  kind: 'js' | 'css' | 'worker' | 'other';
  bytes: number;
}

interface OptimizationFileResult {
  folder: AllowedFolder;
  name: string;
  beforeBytes: number;
  afterBytes: number;
  savedBytes: number;
  status: 'optimized' | 'already_optimal' | 'failed';
  error?: string;
}

interface LastRunSummary {
  ranAt: string;
  scope: string;
  colors: number;
  quality: number;
  processed: number;
  optimizedCount: number;
  alreadyOptimalCount: number;
  failedCount: number;
  beforeBytes: number;
  afterBytes: number;
  savedBytes: number;
}

let isOptimizing = false;
let lastRunSummary: LastRunSummary | null = null;

function resolveAllowedFolder(folder: AllowedFolder): string {
  const dir = path.resolve(PUBLIC_ASSETS_ROOT, folder);
  if (!dir.startsWith(PUBLIC_ASSETS_ROOT + path.sep)) {
    throw new Error('Invalid asset folder.');
  }
  return dir;
}

function resolveAllowedImagePath(folder: AllowedFolder, filename: string): string {
  if (!SAFE_FILENAME_RE.test(filename)) {
    throw new Error('Invalid image filename.');
  }
  const baseDir = resolveAllowedFolder(folder);
  const fullPath = path.resolve(baseDir, filename);
  if (!fullPath.startsWith(baseDir + path.sep)) {
    throw new Error('Resolved path outside allowed asset directory.');
  }
  return fullPath;
}

async function readImageMetadata(filePath: string): Promise<{ width: number; height: number; format: string }> {
  try {
    const { stdout } = await execFileAsync(
      'identify',
      ['-format', '%w %h %m', filePath],
      { timeout: IDENTIFY_TIMEOUT_MS, maxBuffer: 64 * 1024 },
    );
    const parts = stdout.trim().split(/\s+/);
    return {
      width: Number.parseInt(parts[0] || '0', 10) || 0,
      height: Number.parseInt(parts[1] || '0', 10) || 0,
      format: (parts[2] || '').toUpperCase(),
    };
  } catch {
    return { width: 0, height: 0, format: path.extname(filePath).slice(1).toUpperCase() };
  }
}

async function scanActiveImages(): Promise<ImageAssetRow[]> {
  const items: ImageAssetRow[] = [];
  for (const folder of ALLOWED_FOLDERS) {
    const dir = resolveAllowedFolder(folder);
    let entries: string[] = [];
    try {
      entries = await fs.readdir(dir);
    } catch {
      continue;
    }
    for (const name of entries.sort()) {
      if (!SAFE_FILENAME_RE.test(name)) continue;
      const fullPath = resolveAllowedImagePath(folder, name);
      try {
        const stat = await fs.lstat(fullPath);
        if (!stat.isFile() || stat.isSymbolicLink()) continue;
        const meta = await readImageMetadata(fullPath);
        items.push({
          folder,
          name,
          url: `/assets/${folder}/${name}`,
          bytes: stat.size,
          width: meta.width,
          height: meta.height,
          format: meta.format,
        });
      } catch {
        // Skip unreadable entries
      }
    }
  }
  return items;
}

async function scanReferenceFolder(): Promise<{ fileCount: number; bytes: number }> {
  const refDir = path.resolve(PUBLIC_ASSETS_ROOT, 'aistudio');
  if (!refDir.startsWith(PUBLIC_ASSETS_ROOT + path.sep)) {
    return { fileCount: 0, bytes: 0 };
  }
  let fileCount = 0;
  let bytes = 0;
  try {
    const entries = await fs.readdir(refDir);
    for (const name of entries) {
      const fullPath = path.resolve(refDir, name);
      if (!fullPath.startsWith(refDir + path.sep)) continue;
      const stat = await fs.lstat(fullPath).catch(() => null);
      if (stat && stat.isFile() && !stat.isSymbolicLink()) {
        fileCount += 1;
        bytes += stat.size;
      }
    }
  } catch {
    return { fileCount: 0, bytes: 0 };
  }
  return { fileCount, bytes };
}

async function scanDistBundles(): Promise<{
  available: boolean;
  totalBytes: number;
  jsBytes: number;
  cssBytes: number;
  chunks: BundleChunkRow[];
}> {
  const assetsDir = path.join(DIST_DIR, 'assets');
  let entries: string[] = [];
  try {
    entries = await fs.readdir(assetsDir);
  } catch {
    return { available: false, totalBytes: 0, jsBytes: 0, cssBytes: 0, chunks: [] };
  }

  const chunks: BundleChunkRow[] = [];
  let jsBytes = 0;
  let cssBytes = 0;
  let totalBytes = 0;

  for (const name of entries) {
    const fullPath = path.resolve(assetsDir, name);
    if (!fullPath.startsWith(assetsDir + path.sep)) continue;
    const stat = await fs.lstat(fullPath).catch(() => null);
    if (!stat || !stat.isFile()) continue;

    const ext = path.extname(name).toLowerCase();
    if (!['.js', '.mjs', '.css'].includes(ext)) continue;

    let kind: BundleChunkRow['kind'] = 'other';
    if (ext === '.css') {
      kind = 'css';
      cssBytes += stat.size;
    } else if (/worker/i.test(name) || ext === '.mjs') {
      kind = 'worker';
      jsBytes += stat.size;
    } else {
      kind = 'js';
      jsBytes += stat.size;
    }
    totalBytes += stat.size;
    chunks.push({ name, kind, bytes: stat.size });
  }

  chunks.sort((a, b) => b.bytes - a.bytes);
  return { available: true, totalBytes, jsBytes, cssBytes, chunks };
}

async function buildReport() {
  const [images, referenceFolder, bundle] = await Promise.all([
    scanActiveImages(),
    scanReferenceFolder(),
    scanDistBundles(),
  ]);

  const folderTotals: Record<AllowedFolder, { count: number; bytes: number }> = {
    services: { count: 0, bytes: 0 },
    slips: { count: 0, bytes: 0 },
    vtu: { count: 0, bytes: 0 },
  };
  let totalImageBytes = 0;
  for (const img of images) {
    folderTotals[img.folder].count += 1;
    folderTotals[img.folder].bytes += img.bytes;
    totalImageBytes += img.bytes;
  }

  return {
    images,
    totalImageCount: images.length,
    totalImageBytes,
    folderTotals,
    referenceFolder,
    bundle,
    lastRun: lastRunSummary,
    optimizationsEnabled: [
      {
        label: 'Lazy-loaded portal views',
        detail: 'Auth, Customer Portal, and Admin Console load only when opened.',
        active: true,
      },
      {
        label: 'Vendor code splitting',
        detail: 'React, icons, charts, and PDF tools are split into cacheable chunks.',
        active: true,
      },
      {
        label: 'Offline cache exclusion',
        detail: 'Unused reference screenshots are excluded from the PWA precache.',
        active: true,
      },
      {
        label: 'Browser cache headers',
        detail: 'Long-term immutable caching for production JS/CSS and 7-day image caching.',
        active: true,
      },
    ],
  };
}

const optimizeSchema = z.object({
  scope: z.enum(['all', 'services', 'slips', 'vtu']).default('all'),
  colors: z.union([z.literal(64), z.literal(128), z.literal(256)]).default(128),
  quality: z.number().int().min(60).max(95).default(82),
  target: z
    .object({
      folder: z.enum(['services', 'slips', 'vtu']),
      name: z.string().regex(SAFE_FILENAME_RE),
    })
    .optional(),
});

async function optimizeSingleImage(
  folder: AllowedFolder,
  name: string,
  colors: number,
  quality: number,
): Promise<OptimizationFileResult> {
  const fullPath = resolveAllowedImagePath(folder, name);
  const stat = await fs.lstat(fullPath);
  if (!stat.isFile() || stat.isSymbolicLink()) {
    return {
      folder,
      name,
      beforeBytes: 0,
      afterBytes: 0,
      savedBytes: 0,
      status: 'failed',
      error: 'Target is not a regular file.',
    };
  }

  const beforeBytes = stat.size;
  const ext = path.extname(name).toLowerCase();
  const baseDir = resolveAllowedFolder(folder);
  const tempPath = path.join(baseDir, `.opt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);

  try {
    let args: string[];
    if (ext === '.png') {
      args = [
        fullPath,
        '-strip',
        '-colors',
        String(colors),
        '-define',
        'png:compression-level=9',
        '-define',
        'png:compression-strategy=1',
        `PNG8:${tempPath}`,
      ];
    } else if (ext === '.jpg' || ext === '.jpeg') {
      args = [
        fullPath,
        '-strip',
        '-interlace',
        'Plane',
        '-quality',
        String(quality),
        tempPath,
      ];
    } else {
      args = [fullPath, '-strip', '-quality', String(quality), tempPath];
    }

    await execFileAsync('convert', args, { timeout: CONVERT_TIMEOUT_MS, maxBuffer: 256 * 1024 });

    const tempStat = await fs.stat(tempPath);
    if (tempStat.size > 0 && tempStat.size < beforeBytes) {
      await fs.rename(tempPath, fullPath);
      return {
        folder,
        name,
        beforeBytes,
        afterBytes: tempStat.size,
        savedBytes: beforeBytes - tempStat.size,
        status: 'optimized',
      };
    }

    return {
      folder,
      name,
      beforeBytes,
      afterBytes: beforeBytes,
      savedBytes: 0,
      status: 'already_optimal',
    };
  } catch (err) {
    return {
      folder,
      name,
      beforeBytes,
      afterBytes: beforeBytes,
      savedBytes: 0,
      status: 'failed',
      error: err instanceof Error ? err.message.slice(0, 120) : 'Compression failed.',
    };
  } finally {
    await fs.unlink(tempPath).catch(() => {});
  }
}

router.get('/report', requireAdmin('api_config:manage'), async (_req, res) => {
  try {
    const report = await buildReport();
    return res.json(report);
  } catch {
    return res.status(500).json({ error: 'Unable to scan site assets right now.' });
  }
});

router.post('/optimize', requireAdmin('api_config:manage'), async (req, res) => {
  const parsed = optimizeSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid optimization settings.' });
  }

  if (isOptimizing) {
    return res.status(409).json({ error: 'An optimization run is already in progress. Please wait.' });
  }

  isOptimizing = true;
  try {
    const { scope, colors, quality, target } = parsed.data;
    const queue: Array<{ folder: AllowedFolder; name: string }> = [];

    if (target) {
      // Ensure target resolves safely inside allowlisted directory
      resolveAllowedImagePath(target.folder, target.name);
      queue.push({ folder: target.folder, name: target.name });
    } else {
      const folders: readonly AllowedFolder[] = scope === 'all' ? ALLOWED_FOLDERS : [scope];
      for (const folder of folders) {
        const dir = resolveAllowedFolder(folder);
        let entries: string[] = [];
        try {
          entries = await fs.readdir(dir);
        } catch {
          continue;
        }
        for (const name of entries.sort()) {
          if (SAFE_FILENAME_RE.test(name)) {
            queue.push({ folder, name });
          }
        }
      }
    }

    const results: OptimizationFileResult[] = [];
    for (const item of queue) {
      results.push(await optimizeSingleImage(item.folder, item.name, colors, quality));
    }

    const beforeBytes = results.reduce((sum, r) => sum + r.beforeBytes, 0);
    const afterBytes = results.reduce((sum, r) => sum + r.afterBytes, 0);
    const savedBytes = results.reduce((sum, r) => sum + r.savedBytes, 0);
    const optimizedCount = results.filter((r) => r.status === 'optimized').length;
    const alreadyOptimalCount = results.filter((r) => r.status === 'already_optimal').length;
    const failedCount = results.filter((r) => r.status === 'failed').length;

    lastRunSummary = {
      ranAt: new Date().toISOString(),
      scope: target ? `${target.folder}/${target.name}` : scope,
      colors,
      quality,
      processed: results.length,
      optimizedCount,
      alreadyOptimalCount,
      failedCount,
      beforeBytes,
      afterBytes,
      savedBytes,
    };

    const report = await buildReport();
    return res.json({
      results,
      summary: lastRunSummary,
      report,
    });
  } catch {
    return res.status(500).json({ error: 'Image optimization failed.' });
  } finally {
    isOptimizing = false;
  }
});

export default router;
