import thumbnails from "virtual:streamable-thumbnails";

interface VideoThumbnailProps {
  /** Original Streamable thumbnail URL from videos.json. */
  src: string;
  alt: string;
  /** Rendered width of the card, so the browser picks the right file. */
  sizes: string;
  className?: string;
}

/**
 * Shows a resized WebP copy of a Streamable thumbnail when the build made one,
 * with the image's average color as a placeholder while it loads. Falls back to
 * the original full-size URL otherwise (dev server, or Streamable unreachable
 * at build time).
 */
const VideoThumbnail = ({ src, alt, sizes, className }: VideoThumbnailProps) => {
  const resized = thumbnails[src];
  return (
    <img
      src={resized?.src ?? src}
      srcSet={resized?.srcSet}
      sizes={resized ? sizes : undefined}
      style={resized ? { backgroundColor: resized.color } : undefined}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
    />
  );
};

export default VideoThumbnail;
