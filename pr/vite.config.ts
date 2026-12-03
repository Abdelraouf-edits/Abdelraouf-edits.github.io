import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// Content-Security-Policy for the built site. GitHub Pages can't send custom
// headers, so it goes in a <meta> tag. Injected only into production builds:
// the Vite dev server needs inline scripts for hot reload.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  // React/GSAP set inline style attributes at runtime.
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: https://*.streamable.com",
  "media-src 'self' https://*.streamable.com",
  "frame-src https://streamable.com https://www.youtube-nocookie.com",
  "connect-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "upgrade-insecure-requests",
].join("; ");

const contentSecurityPolicy = (): Plugin => ({
  name: "inject-content-security-policy",
  apply: "build",
  // Right after <meta charset> so it covers every script and stylesheet tag.
  transformIndexHtml: (html) =>
    html.replace(
      /(<meta charset="UTF-8" \/>)/,
      `$1\n    <meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}" />`,
    ),
});

// Preload the Latin Inter file so headings don't visibly swap fonts after load.
const preloadMainFont = (): Plugin => ({
  name: "preload-main-font",
  apply: "build",
  transformIndexHtml: (_html, ctx) => {
    const file = Object.keys(ctx.bundle ?? {}).find((name) => /inter-latin-wght-normal.*\.woff2$/.test(name));
    if (!file) return [];
    return [{
      tag: "link",
      attrs: { rel: "preload", as: "font", type: "font/woff2", href: `/${file}`, crossorigin: "" },
      injectTo: "head",
    }];
  },
});

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), contentSecurityPolicy(), preloadMainFont(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  base: "/",
  build: {
    outDir: "dist",
    assetsDir: "assets",
    sourcemap: false,
    minify: "terser",
    terserOptions: {
      compress: {
        drop_console: true,
      },
    },
  },
  optimizeDeps: {
    include: ["gsap", "lucide-react"],
  },
}));
