import { useEffect, useRef } from 'react';
import { ExternalLink } from 'lucide-react';

interface CustomStreamablePlayerProps {
  videoId: string;
  title: string;
  /** Called once the player has been on screen and then scrolls fully out of view. */
  onLeaveViewport?: () => void;
}

const PROFILE_URL = 'https://x.com/abdelrauof_';

/**
 * Streamable's embedded player with the portfolio branding on top.
 * The iframe loads straight away: Streamable's direct .mp4 links return 403,
 * so there is no point trying them first.
 */
const CustomStreamablePlayer = ({ videoId, title, onLeaveViewport }: CustomStreamablePlayerProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const onLeaveRef = useRef(onLeaveViewport);
  onLeaveRef.current = onLeaveViewport;

  // Stop the video when it scrolls away: unmounting the iframe stops playback and
  // frees its memory; the thumbnail comes back and can be clicked again.
  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    let seen = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        seen = true;
      } else if (seen) {
        onLeaveRef.current?.();
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="relative w-full h-full bg-black overflow-hidden group">
      <iframe
        allow="autoplay; fullscreen; picture-in-picture"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        src={`https://streamable.com/e/${encodeURIComponent(videoId)}?autoplay=1`}
        className="w-full h-full border-none absolute inset-0"
        title={title}
      />
      {/* Personal branding overlay - always visible */}
      <div
        className="absolute top-0 left-0 right-0 bg-gradient-to-b from-black/80 via-black/50 to-transparent pointer-events-none transition-opacity duration-300"
        style={{ padding: '8px 8px 0 8px', zIndex: 50 }}
      >
        <div className="flex items-center gap-3 pointer-events-auto">
          <a
            href={PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="relative group/avatar flex-shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative group">
              <div className="absolute -inset-2 bg-primary/20 rounded-full blur-xl group-hover:bg-primary/30 transition-all duration-500" />
              <div className="relative w-14 h-14 rounded-full overflow-hidden border-2 border-primary/30 group-hover:border-primary/50 transition-all duration-500 shadow-lg">
                <img
                  src="/abdo-pfp-112.webp"
                  width={56}
                  height={56}
                  alt="Abdelraouf Alidrissi"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
            </div>
          </a>

          <div className="flex-1 min-w-0">
            <h3 className="text-white font-semibold text-sm line-clamp-1 drop-shadow-lg">{title}</h3>
            <a
              href={PROFILE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary/90 hover:text-primary text-xs font-medium transition-colors flex items-center gap-1 w-fit"
              onClick={(e) => e.stopPropagation()}
            >
              @abdelrauof_
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomStreamablePlayer;
