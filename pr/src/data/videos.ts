import raw from "./videos.json";

/**
 * Video lists shown on the site. The JSON file is edited by the private
 * video manager through the GitHub API, so everything is validated here
 * before it reaches the page: malformed entries are skipped, never rendered.
 */
export interface Video {
  title: string;
  category?: string;
  videoUrl: string;
  embedId: string;
  thumbnail: string;
  platform: "streamable";
}

const EMBED_ID = /^[A-Za-z0-9]{3,32}$/;
const STREAMABLE_HOSTS = new Set(["streamable.com", "www.streamable.com"]);
const THUMBNAIL_HOST = /(^|\.)streamable\.com$/;

const parseHttps = (value: unknown): URL | null => {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
};

const isVideo = (item: unknown): item is Video => {
  if (!item || typeof item !== "object") return false;
  const v = item as Record<string, unknown>;
  const videoUrl = parseHttps(v.videoUrl);
  const thumbnail = parseHttps(v.thumbnail);
  return (
    typeof v.title === "string" &&
    v.title.length > 0 &&
    (v.category === undefined || typeof v.category === "string") &&
    typeof v.embedId === "string" &&
    EMBED_ID.test(v.embedId) &&
    v.platform === "streamable" &&
    videoUrl !== null &&
    STREAMABLE_HOSTS.has(videoUrl.hostname) &&
    thumbnail !== null &&
    THUMBNAIL_HOST.test(thumbnail.hostname)
  );
};

const clean = (list: unknown): Video[] => (Array.isArray(list) ? list.filter(isVideo) : []);

export const projects = clean(raw.projects);
export const reels = clean(raw.reels);
export const entertainmentReels = clean(raw.entertainmentReels);
