import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { Plugin, ResolvedConfig } from "vite";

/**
 * Streamable serves every thumbnail as a full-size JPEG (1920×1080 or 1080×1920),
 * while the cards show them 260–600 px wide. During `vite build` this plugin
 * downloads each thumbnail listed in src/data/videos.json once, writes smaller
 * WebP copies at a few widths into dist/assets/thumbs/, and exposes them as
 * `virtual:streamable-thumbnails` (thumbnail URL -> srcset, src, placeholder color).
 *
 * The build never fails because of Streamable: a thumbnail that can't be fetched
 * or read is skipped and the page uses the original URL for it, as before. The
 * dev server skips the work entirely and always uses the original URLs.
 */

export interface ThumbnailSet {
  src: string;
  srcSet: string;
  color: string;
}

const MODULE_ID = "virtual:streamable-thumbnails";
const RESOLVED_ID = `\0${MODULE_ID}`;

const VIDEOS_FILE = "src/data/videos.json";
const OUTPUT_DIR = "assets/thumbs";
const CACHE_DIR = "node_modules/.cache/streamable-thumbnails";

// Same rule as src/data/videos.ts: only https URLs on streamable.com hosts.
const ALLOWED_HOST = /(^|\.)streamable\.com$/;
const MAX_DOWNLOAD_BYTES = 10 * 1024 * 1024;
const TIMEOUT_MS = 15_000;
const ATTEMPTS = 2;
const CONCURRENCY = 4;

// Card widths: projects (16:9) 300–600 px, reels (9:16) 258–318 px; up to ~2x for sharp screens.
const LANDSCAPE_WIDTHS = [480, 720, 960, 1280];
const PORTRAIT_WIDTHS = [320, 480, 640];
const WEBP = { quality: 80, effort: 6 } as const;

const sha = (data: string | Buffer, length = 16) => createHash("sha256").update(data).digest("hex").slice(0, length);

const thumbnailUrls = (videos: unknown): string[] => {
  const urls = new Set<string>();
  if (!videos || typeof videos !== "object") return [];
  for (const list of Object.values(videos as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const value = (item as { thumbnail?: unknown } | null)?.thumbnail;
      if (typeof value !== "string") continue;
      try {
        const url = new URL(value);
        if (url.protocol === "https:" && ALLOWED_HOST.test(url.hostname)) urls.add(value);
      } catch {
        // Not a URL; the site skips this video anyway.
      }
    }
  }
  return [...urls];
};

const download = async (url: string): Promise<Buffer> => {
  let lastError: unknown;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "follow" });
      const finalHost = new URL(response.url).hostname;
      if (!ALLOWED_HOST.test(finalHost)) throw new Error(`redirected to ${finalHost}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (!(response.headers.get("content-type") ?? "").startsWith("image/")) throw new Error("not an image");
      const length = Number(response.headers.get("content-length") ?? 0);
      if (length > MAX_DOWNLOAD_BYTES) throw new Error("too large");
      const body = Buffer.from(await response.arrayBuffer());
      if (body.length > MAX_DOWNLOAD_BYTES) throw new Error("too large");
      return body;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
};

const toHex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;

export default function streamableThumbnails(): Plugin {
  let config: ResolvedConfig;

  return {
    name: "streamable-thumbnails",

    configResolved(resolved) {
      config = resolved;
    },

    resolveId(id) {
      return id === MODULE_ID ? RESOLVED_ID : undefined;
    },

    async load(id) {
      if (id !== RESOLVED_ID) return undefined;
      if (config.command !== "build") return "export default {};";

      const root = config.root;
      const cacheDir = path.join(root, CACHE_DIR);
      await mkdir(cacheDir, { recursive: true });
      const videos = JSON.parse(await readFile(path.join(root, VIDEOS_FILE), "utf8"));
      this.addWatchFile(path.join(root, VIDEOS_FILE));

      const urls = thumbnailUrls(videos);
      const result: Record<string, ThumbnailSet> = {};
      const failures: string[] = [];
      let bytesBefore = 0;
      let bytesAfter = 0;

      // Resizes one image completely in memory; throws if any step fails, before anything is emitted.
      const resize = async (url: string, original: Buffer) => {
        const { width = 0, height = 0 } = await sharp(original, { failOn: "error", limitInputPixels: 40_000_000 }).metadata();
        if (!width || !height) throw new Error("unreadable image");

        const name = path.basename(new URL(url).pathname).replace(/\.[a-z0-9]+$/i, "").replace(/[^a-z0-9_-]/gi, "") || sha(url, 8);
        const candidates = width >= height ? LANDSCAPE_WIDTHS : PORTRAIT_WIDTHS;
        const widths = candidates.filter((w) => w < width);
        if (widths.length === 0) widths.push(width);

        const files: { fileName: string; width: number; data: Buffer }[] = [];
        for (const w of widths) {
          const data = await sharp(original, { failOn: "error" }).resize({ width: w }).webp(WEBP).toBuffer();
          files.push({ fileName: `${OUTPUT_DIR}/${name}-${w}-${sha(data, 8)}.webp`, width: w, data });
        }
        const [r, g, b] = await sharp(original, { failOn: "error" }).resize(1, 1, { fit: "fill" }).removeAlpha().raw().toBuffer();
        return { files, color: toHex(r, g, b) };
      };

      // Uses the cached download when it still resizes cleanly; otherwise (no cache, or a damaged
      // entry) downloads again and caches the file only after it resized without errors.
      const fetchAndResize = async (url: string) => {
        const cacheFile = path.join(cacheDir, `${sha(url)}.img`);
        const cached = await readFile(cacheFile).catch(() => null);
        if (cached) {
          const resized = await resize(url, cached).catch(() => null);
          if (resized) return { original: cached as Buffer, resized };
          await rm(cacheFile, { force: true });
        }
        const original = await download(url);
        const resized = await resize(url, original);
        await writeFile(cacheFile, original);
        return { original, resized };
      };

      const processOne = async (url: string) => {
        const { original, resized } = await fetchAndResize(url);
        for (const file of resized.files) this.emitFile({ type: "asset", fileName: file.fileName, source: file.data });
        const urlOf = (file: { fileName: string }) => `${config.base}${file.fileName}`;
        // Smallest file that is at least 480 px wide (or the largest) for browsers without srcset.
        const fallback = resized.files.find((f) => f.width >= 480) ?? resized.files[resized.files.length - 1];
        result[url] = {
          src: urlOf(fallback),
          srcSet: resized.files.map((f) => `${urlOf(f)} ${f.width}w`).join(", "),
          color: resized.color,
        };
        bytesBefore += original.length;
        bytesAfter += fallback.data.length;
      };

      const queue = [...urls];
      const worker = async () => {
        for (let url = queue.shift(); url !== undefined; url = queue.shift()) {
          try {
            await processOne(url);
          } catch (error) {
            failures.push(url);
            this.warn(`thumbnail skipped, the page will use the original: ${url} (${error instanceof Error ? error.message : error})`);
          }
        }
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, worker));

      const kib = (n: number) => `${Math.round(n / 1024)} KiB`;
      config.logger.info(
        `streamable-thumbnails: ${Object.keys(result).length}/${urls.length} resized` +
          ` (originals ${kib(bytesBefore)}, mid-size copies ${kib(bytesAfter)})` +
          (failures.length ? `, ${failures.length} kept as original` : ""),
      );

      // Sorted so the generated module (and the bundle hash) only changes when the thumbnails do.
      const sorted = Object.fromEntries(Object.entries(result).sort(([a], [b]) => a.localeCompare(b)));
      return `export default ${JSON.stringify(sorted)};`;
    },
  };
}
