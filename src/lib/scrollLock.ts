import type Lenis from 'lenis';

/**
 * Page scroll lock shared by the hero, nav overlay and lightbox. Locks the
 * body (native scroll) and pauses Lenis (smooth wheel scroll) together.
 * Lenis is created after child effects run, so the current lock state is
 * re-applied whenever the instance is registered.
 */
let lenis: Lenis | undefined;
let locked = false;

export function setLenis(instance: Lenis | undefined): void {
  lenis = instance;
  if (locked) lenis?.stop();
  else lenis?.start();
}

export function lockScroll(): void {
  locked = true;
  document.body.style.overflow = 'hidden';
  lenis?.stop();
}

export function unlockScroll(): void {
  locked = false;
  document.body.style.overflow = '';
  lenis?.start();
}

/** Jump the page to a position (no animation). */
export function scrollPageTo(top: number): void {
  if (lenis && !locked) lenis.scrollTo(top, { immediate: true, force: true });
  else window.scrollTo(0, top);
}

// Gentle start and settle, so hand-offs read as one continuous motion.
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const GLIDE_DURATION = 1.1; // seconds

/**
 * Animated hand-off scroll used by the hero in both directions. While it
 * runs, Lenis ignores wheel input so trackpad momentum can't fight it.
 */
export function glidePageTo(top: number, onComplete?: () => void): void {
  if (lenis && !locked) {
    lenis.scrollTo(top, {
      duration: GLIDE_DURATION,
      easing: easeInOutCubic,
      lock: true,
      force: true,
      onComplete: () => onComplete?.(),
    });
  } else {
    window.scrollTo({ top, behavior: 'smooth' });
    if (onComplete) setTimeout(onComplete, GLIDE_DURATION * 1000);
  }
}
