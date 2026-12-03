import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect } from "react";
import Lenis from "lenis";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import gsap from "gsap";
import Index from "./pages/Index";
import { prefersReducedMotion } from "@/lib/motion";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

// The site has a single page; GitHub Pages serves public/404.html for
// unknown paths, so this only matters for the dev/preview servers.
const isHomePath = (pathname: string) => pathname === "/" || pathname === "/index.html";

const App = () => {
  // Smooth wheel scrolling on desktop. Touch scrolling stays native (syncTouch off):
  // phones scroll on the compositor thread, which is smoother than JS-driven scrolling.
  // Skipped entirely when the visitor prefers reduced motion.
  useEffect(() => {
    ScrollTrigger.config({ ignoreMobileResize: true });
    if (prefersReducedMotion()) return;

    const lenis = new Lenis({
      duration: 1.0,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 0.8,
      infinite: false,
      syncTouch: false,
    });

    lenis.on('scroll', ScrollTrigger.update);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  }, []);

  // Recalculate pinned sections once fonts and images have settled.
  useEffect(() => {
    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);
    if (document.readyState === 'complete') return;
    window.addEventListener('load', refresh, { once: true });
    return () => window.removeEventListener('load', refresh);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        {isHomePath(window.location.pathname) ? <Index /> : <NotFound />}
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
