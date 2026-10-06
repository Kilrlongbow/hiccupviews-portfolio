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

/** True at the top of the page, or when a Lenis glide is already heading there. */
export function isAtPageTop(): boolean {
  return window.scrollY <= 0 || (lenis !== undefined && lenis.targetScroll <= 0);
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

/** Scroll the page, through Lenis when it is running. */
export function scrollPageTo(top: number, smooth = false): void {
  if (lenis && !locked) {
    lenis.scrollTo(top, { immediate: !smooth, force: true });
  } else {
    window.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
  }
}
