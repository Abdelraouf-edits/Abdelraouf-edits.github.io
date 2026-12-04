/// <reference types="vite/client" />

// Resized copies of the Streamable thumbnails, made at build time (plugins/streamable-thumbnails.ts).
// Keyed by the original thumbnail URL; empty in the dev server.
declare module "virtual:streamable-thumbnails" {
  const thumbnails: Record<string, { src: string; srcSet: string; color: string }>;
  export default thumbnails;
}
