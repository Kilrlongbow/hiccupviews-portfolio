import { useState, useEffect, useMemo, useRef } from 'react';
import {
  motion,
  AnimatePresence,
  animate,
  useTransform,
  useSpring,
  useMotionValue,
  useMotionValueEvent,
  type MotionValue,
} from 'framer-motion';
import { sphereImages } from '../data/sphereImages';
import { eventPhotos, portraitPhotos } from '../data/generatedPhotos';
import { heroSlides } from '../data/heroSlides';
import Lightbox from './Lightbox';
import { glidePageTo, lockScroll, scrollPageTo, unlockScroll } from '../lib/scrollLock';

type Phase = 'scatter' | 'line' | 'circle';

interface Target {
  x: number;
  y: number;
  rotation: number;
  scale: number;
  opacity: number;
}

// Mobile shows a subset of the sphere photos (see `images` below).
const MOBILE_IMAGE_COUNT = 18;
// Mobile cards are drawn smaller in the intro circle so they all fit the ring.
const MOBILE_CIRCLE_SCALE = 0.75;
// Mobile arc: fixed angle between neighbouring cards (the strip scrolls past the screen).
const MOBILE_ARC_STEP = 9.2;
// Mobile touch: scroll gain and fling momentum (per-16ms decay).
const TOUCH_GAIN = 1.6;
const FLING_DECAY = 0.95;
// Fixed site header height (nav.css: 38px logo + 1.5rem padding top/bottom).
const NAV_HEIGHT = 86;
// Virtual scroll range (wheel/touch delta accumulated): 600 for the circle ->
// arc morph, then SLIDE_SCROLL per story chapter so each one has time to be read.
const SLIDE_SCROLL = 450;
const MAX_SCROLL = 600 + heroSlides.length * SLIDE_SCROLL;
// Labels printed on the backs of the photo cards.
const CARD_LABELS = ['Events', 'Portraits'];

type HeroImage = { id: string; src: string; full?: string; alt: string; label: string };

// Desktop: extra portfolio photos that only join once the ring opens into the
// arc, so the arc keeps sliding through fresh photos for every story chapter
// and is still full at the last one. Portraits and events alternate; photos
// already in the ring are skipped.
const DESKTOP_EXTRA_COUNT = 24;
const photoId = (src: string) => src.split('/').pop()!.replace(/-(grid|thumb|full)\.jpg$/, '');
const ringIds = new Set(sphereImages.map((img) => img.id));
const ARC_EXTRA_IMAGES: HeroImage[] = (() => {
  const toHero = (label: string) => (p: { src: string; full: string; alt: string }) => ({
    id: `extra-${photoId(p.src)}`,
    src: p.src,
    full: p.full,
    alt: p.alt,
    label,
  });
  const portraits = portraitPhotos.filter((p) => !ringIds.has(photoId(p.src))).map(toHero('Portraits'));
  const events = eventPhotos.filter((p) => !ringIds.has(photoId(p.src))).map(toHero('Events'));
  const mixed: HeroImage[] = [];
  for (let i = 0; i < Math.max(portraits.length, events.length); i++) {
    if (portraits[i]) mixed.push(portraits[i]);
    if (events[i]) mixed.push(events[i]);
  }
  return mixed.slice(0, DESKTOP_EXTRA_COUNT);
})();

const IMG_WIDTH = 64;
const IMG_HEIGHT = 86;

const lerp = (start: number, end: number, t: number) => start * (1 - t) + end * t;
const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
/** Wrap an angle (degrees) into (-180, 180]. */
const normalizeAngle = (a: number) => a - 360 * Math.ceil((a - 180) / 360);

// Single smoothing stage for scroll-driven values: overdamped, so no overshoot.
const SCROLL_SPRING = { stiffness: 90, damping: 26, restDelta: 0.0005 };
const INTRO_EASE = [0.22, 1, 0.36, 1] as const;
// Max virtual-scroll distance a single wheel event may contribute.
const MAX_WHEEL_STEP = 80;

interface Size {
  width: number;
  height: number;
}

// Logo PNG aspect (height / width) and the "Scroll to explore" hint block below it.
const LOGO_ASPECT = 388 / 739;
const LOGO_HINT_BLOCK = 40;
const LOGO_MAX_WIDTH = 560;
// Minimum breathing room above and below the logo once it docks over the text.
const LOGO_DOCK_PAD = 24;
// Breathing room between the ring of cards and the logo / info text.
const RING_GAP = 16;
const INFO_GAP = 20;

const isMobileSize = (size: Size) => size.width < 768;
const circleRadiusFor = (size: Size) => Math.min(Math.min(size.width, size.height) * 0.35, 330);
const circleScaleFor = (size: Size) => (isMobileSize(size) ? MOBILE_CIRCLE_SCALE : 1);

/** Bottom arc ("rainbow", convex up) geometry, relative to the stage centre. */
function arcGeometry(size: Size) {
  const isMobile = isMobileSize(size);
  const baseRadius = Math.min(size.width, size.height * 1.5);
  const arcRadius = baseRadius * (isMobile ? 1.4 : 1.1);
  const arcApexY = size.height * (isMobile ? 0.3 : 0.28);
  return {
    isMobile,
    arcRadius,
    arcApexY,
    arcCenterY: arcApexY + arcRadius,
    spreadAngle: isMobile ? 100 : 130,
    arcScale: isMobile ? 1.35 : 1.7,
  };
}

/**
 * Widest logo whose block (logo + hint), centred on the stage, fits inside the
 * ring of cards: solves (w/2)^2 + ((a*w + hint)/2)^2 = inner^2 for w.
 */
function logoWidthFor(size: Size) {
  const inner = circleRadiusFor(size) - (IMG_HEIGHT / 2) * circleScaleFor(size) - RING_GAP;
  if (inner <= 0) return 0;
  const a = LOGO_ASPECT;
  const h = LOGO_HINT_BLOCK;
  const qa = 1 + a * a;
  const qb = 2 * a * h;
  const qc = h * h - 4 * inner * inner;
  const w = (-qb + Math.sqrt(qb * qb - 4 * qa * qc)) / (2 * qa);
  return clamp(w, 0, LOGO_MAX_WIDTH);
}

/** Y (from the top of the stage) of the top edge of the arc's apex card. */
function arcTopFor(size: Size) {
  const { arcApexY, arcScale } = arcGeometry(size);
  return size.height / 2 + arcApexY - (IMG_HEIGHT / 2) * arcScale;
}

/**
 * Pure layout for card `i`. `intro` runs 0 (scatter) -> 1 (line) -> 2 (circle);
 * once at 2, `morph` blends circle -> bottom arc and `progress` (0-1) slides the arc.
 * Cards with i >= ringCount are arc-only extras: hidden under a ring card until
 * the arc forms, then they fade in and slide along with the rest.
 */
function computeTarget(
  i: number,
  total: number,
  ringCount: number,
  size: Size,
  scatter: Target,
  intro: number,
  morph: number,
  progress: number,
  parallax: number,
): Target {
  const isExtra = i >= ringCount;
  const ringIndex = i % ringCount; // extras hide underneath this ring card
  const spacing = 70;
  const line: Target = {
    x: ringIndex * spacing - (ringCount * spacing) / 2,
    y: 0,
    rotation: 0,
    scale: 1,
    opacity: isExtra ? 0 : 1,
  };

  if (intro <= 1) {
    const t = clamp(intro, 0, 1);
    return {
      x: lerp(scatter.x, line.x, t),
      y: lerp(scatter.y, line.y, t),
      rotation: lerp(scatter.rotation, line.rotation, t),
      scale: lerp(scatter.scale, line.scale, t),
      opacity: lerp(scatter.opacity, line.opacity, t),
    };
  }
  const m = clamp(morph, 0, 1);

  // Circle
  const circleRadius = circleRadiusFor(size);
  const circleAngle = (ringIndex / ringCount) * 360;
  const circleRad = (circleAngle * Math.PI) / 180;
  const circleRotation = normalizeAngle(circleAngle + 90);

  // Bottom arc
  const { isMobile, arcRadius, arcCenterY, spreadAngle, arcScale } = arcGeometry(size);
  let arcAngle: number;
  if (isMobile) {
    // A strip longer than the screen that scrolls through the visible window:
    // first card at the left edge at progress 0, last card at the right edge at 1.
    const halfView = (Math.asin(Math.min(1, size.width / 2 / arcRadius)) * 180) / Math.PI;
    const strip = MOBILE_ARC_STEP * (total - 1);
    const travel = Math.max(0, strip - 2 * halfView);
    arcAngle = -90 - halfView + i * MOBILE_ARC_STEP - progress * travel;
  } else {
    // The first ringCount cards fill the arc at progress 0; the strip then
    // slides so the last ringCount cards fill it at progress 1.
    const startAngle = -90 - spreadAngle / 2;
    const step = spreadAngle / (ringCount - 1);
    const travel = Math.max(step * (total - ringCount), spreadAngle * 0.8);
    arcAngle = startAngle + i * step - progress * travel;
  }
  const arcRad = (arcAngle * Math.PI) / 180;
  // Take the shortest way round from the circle's rotation to the arc's.
  const arcRotation = circleRotation + normalizeAngle(arcAngle + 90 - circleRotation);

  const shaped: Target = {
    x: lerp(Math.cos(circleRad) * circleRadius, Math.cos(arcRad) * arcRadius + parallax, m),
    y: lerp(Math.sin(circleRad) * circleRadius, Math.sin(arcRad) * arcRadius + arcCenterY, m),
    rotation: lerp(circleRotation, arcRotation, m),
    scale: lerp(circleScaleFor(size), arcScale, m),
    opacity: isExtra ? clamp((m - 0.4) / 0.6, 0, 1) : 1,
  };

  const t = clamp(intro - 1, 0, 1);
  return {
    x: lerp(line.x, shaped.x, t),
    y: lerp(line.y, shaped.y, t),
    rotation: lerp(line.rotation, shaped.rotation, t),
    scale: lerp(line.scale, shaped.scale, t),
    opacity: isExtra ? (t < 1 ? 0 : shaped.opacity) : 1,
  };
}

/* ---------------- FlipCard ---------------- */

function FlipCard({
  src,
  alt,
  label,
  layout,
  onClick,
}: {
  src: string;
  alt: string;
  label: string;
  /** Per-frame target, derived from shared motion values (no React re-render). */
  layout: MotionValue<Target>;
  onClick: () => void;
}) {
  const x = useTransform(layout, (t) => t.x);
  const y = useTransform(layout, (t) => t.y);
  const rotate = useTransform(layout, (t) => t.rotation);
  const scale = useTransform(layout, (t) => t.scale);
  const opacity = useTransform(layout, (t) => t.opacity);
  // Hidden extras must not catch hovers/clicks meant for the ring card beneath.
  const pointerEvents = useTransform(layout, (t) => (t.opacity < 0.5 ? 'none' : 'auto'));

  return (
    <motion.div
      style={{
        position: 'absolute',
        width: IMG_WIDTH,
        height: IMG_HEIGHT,
        transformStyle: 'preserve-3d',
        x,
        y,
        rotate,
        scale,
        opacity,
        pointerEvents,
      }}
      className="scroll-hero-card group"
      onClick={onClick}
    >
      <motion.div
        className="scroll-hero-card-inner"
        style={{ transformStyle: 'preserve-3d' }}
        transition={{ duration: 0.6, type: 'spring', stiffness: 260, damping: 20 }}
        whileHover={{ rotateY: 180 }}
      >
        {/* Front */}
        <div className="scroll-hero-face scroll-hero-face--front">
          <img src={src} alt={alt} className="scroll-hero-img" loading="eager" decoding="async" />
          <div className="scroll-hero-img-shade" />
        </div>
        {/* Back */}
        <div className="scroll-hero-face scroll-hero-face--back">
          <span className="scroll-hero-back-label">{label}</span>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Binds one card's layout to the shared motion values. */
function HeroCard({
  index,
  total,
  ringCount,
  size,
  scatter,
  intro,
  morph,
  rotate,
  parallax,
  ...card
}: {
  index: number;
  total: number;
  ringCount: number;
  size: Size;
  scatter: Target;
  intro: MotionValue<number>;
  morph: MotionValue<number>;
  rotate: MotionValue<number>;
  parallax: MotionValue<number>;
  src: string;
  alt: string;
  label: string;
  onClick: () => void;
}) {
  const layout = useTransform(
    [intro, morph, rotate, parallax],
    ([introV, morphV, rotateV, parallaxV]: number[]) =>
      computeTarget(index, total, ringCount, size, scatter, introV, morphV, clamp(rotateV / 360, 0, 1), parallaxV),
  );
  return <FlipCard {...card} layout={layout} />;
}

/* ---------------- ScrollHero ---------------- */

export default function ScrollHero() {
  const containerRef = useRef<HTMLElement>(null);

  const [phase, setPhase] = useState<Phase>('scatter');
  const [containerSize, setContainerSize] = useState<Size>({ width: 0, height: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isMobileView, setIsMobileView] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Mirrors used inside imperative event handlers (avoid stale closures).
  const engagedRef = useRef(false);
  const scrollRef = useRef(0);
  const lightboxOpenRef = useRef(false);
  const glidingRef = useRef(false); // page hand-off glide in progress

  // Mobile shows fewer photos so the circle/arc isn't crowded on small screens.
  // Ring photos (the intro circle), plus arc-only extras on desktop.
  const ringImages = useMemo<HeroImage[]>(
    () =>
      (isMobileView ? sphereImages.slice(0, MOBILE_IMAGE_COUNT) : sphereImages).map((img, i) => ({
        ...img,
        label: CARD_LABELS[i % CARD_LABELS.length],
      })),
    [isMobileView],
  );
  const images = useMemo(
    () => (isMobileView ? ringImages : [...ringImages, ...ARC_EXTRA_IMAGES]),
    [isMobileView, ringImages],
  );
  const ringCount = ringImages.length;
  const total = images.length;

  // Intro timeline: 0 = scatter, 1 = line, 2 = circle.
  const intro = useMotionValue(0);
  const virtualScroll = useMotionValue(0);

  // Morph: circle (0) -> bottom arc (1) over the first slice of scroll.
  const morphProgress = useTransform(virtualScroll, [0, 600], [0, 1]);
  const smoothMorph = useSpring(morphProgress, SCROLL_SPRING);
  // Shuffle / info progress over the remaining scroll.
  const scrollRotate = useTransform(virtualScroll, [600, MAX_SCROLL], [0, 360]);
  const smoothScrollRotate = useSpring(scrollRotate, SCROLL_SPRING);

  // Mouse parallax.
  const mouseX = useMotionValue(0);
  const smoothMouseX = useSpring(mouseX, { stiffness: 50, damping: 25 });

  // As the arc forms, the logo stays visible and glides up into the gap
  // between the header and the chapter text, shrinking just enough to fit.
  // `infoHeight` is the tallest chapter's height (see the sizer in the info
  // block), so the logo holds still while the chapters change.
  const infoRef = useRef<HTMLDivElement>(null);
  const [infoHeight, setInfoHeight] = useState(0);
  const logoDock = useMemo(() => {
    if (!containerSize.height) return { dy: 0, scale: 1 };
    const logoH = logoWidthFor(containerSize) * LOGO_ASPECT;
    const textTop = arcTopFor(containerSize) - INFO_GAP - infoHeight;
    const gap = textTop - NAV_HEIGHT;
    const scale = logoH > 0 ? clamp((gap - 2 * LOGO_DOCK_PAD) / logoH, 0.3, 1) : 1;
    const targetCenter = NAV_HEIGHT + gap / 2;
    // At rest the logo sits half a hint-block above the stage centre.
    const restCenter = containerSize.height / 2 - LOGO_HINT_BLOCK / 2;
    return { dy: targetCenter - restCenter, scale };
  }, [containerSize, infoHeight]);
  const logoY = useTransform(smoothMorph, (m) => lerp(0, logoDock.dy, clamp(m, 0, 1)));
  const logoScale = useTransform(smoothMorph, (m) => lerp(1, logoDock.scale, clamp(m, 0, 1)));
  const hintOpacity = useTransform(smoothMorph, [0, 0.3], [1, 0]);
  const contentOpacity = useTransform(smoothMorph, [0.75, 1], [0, 1]);
  const contentY = useTransform(smoothMorph, [0.75, 1], [20, 0]);

  // Only re-render when the info step actually changes (React bails out on equal state).
  useMotionValueEvent(smoothScrollRotate, 'change', (v) => {
    const progress = clamp(v / 360, 0, 1);
    setActiveStep(Math.min(Math.floor(progress * heroSlides.length), heroSlides.length - 1));
  });

  /* --- reduced motion + intro sequence --- */
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      setReducedMotion(true);
      setPhase('circle');
      intro.set(2);
      // Park at full morph (arc) but first info step.
      scrollRef.current = 600;
      virtualScroll.set(600);
      return;
    }
    scrollPageTo(0);
    engagedRef.current = true;
    lockScroll();
    const toLine = animate(intro, 1, { delay: 0.5, duration: 1.6, ease: INTRO_EASE });
    let toCircle: ReturnType<typeof animate> | undefined;
    const t1 = setTimeout(() => setPhase('line'), 500);
    const t2 = setTimeout(() => {
      setPhase('circle');
      toCircle = animate(intro, 2, { duration: 1.4, ease: INTRO_EASE });
    }, 2500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      toLine.stop();
      toCircle?.stop();
      unlockScroll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --- container size (rAF-throttled; ignores mobile URL-bar height jitter) --- */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    let raf = 0;
    const set = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const next = { width: el.offsetWidth, height: el.offsetHeight };
        setContainerSize((prev) => {
          if (prev.width === next.width && prev.height === next.height) return prev;
          const heightOnly = prev.width === next.width && prev.height > 0;
          if (coarse && heightOnly && Math.abs(prev.height - next.height) < 150) return prev;
          return next;
        });
      });
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  /* --- info block height (mobile logo sits above it) --- */
  useEffect(() => {
    const el = infoRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setInfoHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* --- mobile breakpoint (drives photo count + logo behaviour) --- */
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    setIsMobileView(mq.matches);
    const onChange = () => setIsMobileView(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  /* --- scroll-jack wheel + touch --- */
  useEffect(() => {
    if (reducedMotion) return;

    const heroHeight = () => containerRef.current?.offsetHeight ?? window.innerHeight;

    const releaseDown = () => {
      engagedRef.current = false;
      unlockScroll();
      glidingRef.current = true;
      glidePageTo(heroHeight(), () => {
        glidingRef.current = false;
      });
    };

    const reengage = () => {
      engagedRef.current = true;
      scrollPageTo(0);
      lockScroll();
    };

    // Mirror of releaseDown: glide the page back up to the hero, then hand
    // input back to it (it resumes where it was left).
    const returnUp = () => {
      glidingRef.current = true;
      glidePageTo(0, () => {
        glidingRef.current = false;
        reengage();
      });
    };

    const advance = (delta: number) => {
      const current = scrollRef.current;
      if (delta > 0 && current >= MAX_SCROLL) {
        releaseDown();
        return;
      }
      const next = clamp(current + delta, 0, MAX_SCROLL);
      scrollRef.current = next;
      virtualScroll.set(next);
    };

    const onWheel = (e: WheelEvent) => {
      if (lightboxOpenRef.current) return; // lightbox owns input while open
      if (glidingRef.current) {
        e.preventDefault(); // a hand-off glide is running; let it finish
        return;
      }
      if (!engagedRef.current) {
        // Scrolling up with any part of the hero in view glides back to it.
        if (e.deltaY < 0 && window.scrollY <= heroHeight()) {
          e.preventDefault();
          if (window.scrollY <= 0) reengage();
          else returnUp();
        }
        return;
      }
      e.preventDefault();
      // Normalise line/page units to pixels and cap big mouse-wheel jumps.
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 16;
      else if (e.deltaMode === 2) delta *= window.innerHeight;
      advance(clamp(delta, -MAX_WHEEL_STEP, MAX_WHEEL_STEP));
    };

    // Fling: keep gliding after the finger lifts, like native scrolling.
    let touchY = 0;
    let lastMoveT = 0;
    let velocity = 0; // virtual px per ms
    let flingRaf = 0;
    const stopFling = () => cancelAnimationFrame(flingRaf);
    const fling = () => {
      let prev = performance.now();
      const step = (now: number) => {
        const dt = Math.min(now - prev, 64);
        prev = now;
        velocity *= Math.pow(FLING_DECAY, dt / 16);
        if (!engagedRef.current || Math.abs(velocity) < 0.02) return;
        const next = clamp(scrollRef.current + velocity * dt, 0, MAX_SCROLL);
        scrollRef.current = next;
        virtualScroll.set(next);
        if (next === 0 || next === MAX_SCROLL) return; // stop at the ends; release needs a real swipe
        flingRaf = requestAnimationFrame(step);
      };
      flingRaf = requestAnimationFrame(step);
    };

    const onTouchStart = (e: TouchEvent) => {
      stopFling();
      velocity = 0;
      touchY = e.touches[0].clientY;
      lastMoveT = e.timeStamp;
    };
    const onTouchEnd = (e: TouchEvent) => {
      // Only fling if the finger was still moving when it lifted.
      if (engagedRef.current && e.timeStamp - lastMoveT < 80) fling();
    };
    const onTouchMove = (e: TouchEvent) => {
      if (lightboxOpenRef.current) return; // lightbox owns input while open
      const y = e.touches[0].clientY;
      const delta = touchY - y;
      touchY = y;
      if (!engagedRef.current) {
        if (delta < 0 && window.scrollY <= 0) {
          reengage();
          e.preventDefault();
        }
        return;
      }
      e.preventDefault();
      const scaled = delta * TOUCH_GAIN;
      const dt = Math.max(1, e.timeStamp - lastMoveT);
      lastMoveT = e.timeStamp;
      velocity = 0.8 * (scaled / dt) + 0.2 * velocity;
      advance(scaled);
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: false });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    return () => {
      stopFling();
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion]);

  /* --- mouse parallax --- */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseX.set(nx * 80);
    };
    el.addEventListener('mousemove', onMove);
    return () => el.removeEventListener('mousemove', onMove);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --- scatter positions --- */
  const scatterPositions = useMemo<Target[]>(
    () =>
      images.map(() => ({
        x: (Math.random() - 0.5) * 1500,
        y: (Math.random() - 0.5) * 1000,
        rotation: (Math.random() - 0.5) * 180,
        scale: 0.6,
        opacity: 0,
      })),
    [images],
  );

  const slide = heroSlides[activeStep];
  const logoWidth = containerSize.width ? logoWidthFor(containerSize) : 0;

  /* --- lightbox: keep ref in sync; re-assert scroll lock on close while engaged --- */
  useEffect(() => {
    const open = lightboxIndex !== null;
    lightboxOpenRef.current = open;
    // Lightbox restores body.overflow='' on close; if the hero is still engaged,
    // re-assert the scroll lock so the page can't leak-scroll behind it.
    if (!open && engagedRef.current) {
      lockScroll();
    }
  }, [lightboxIndex]);

  const lightboxPhotos = useMemo(
    () => images.map((img) => ({ src: img.full ?? img.src, alt: img.alt })),
    [images],
  );

  return (
    <section ref={containerRef} className="scroll-hero" aria-label="Hero">
      <div className="scroll-hero-stage">
        {/* Intro: logo (docks above the chapter text as the arc forms) */}
        <motion.div
          className="scroll-hero-intro"
          initial={{ opacity: 0 }}
          animate={{ opacity: phase === 'circle' ? 1 : 0 }}
          transition={{ duration: 1 }}
        >
          <motion.div style={{ y: logoY }} className="scroll-hero-intro-inner">
            <motion.img
              src="/logo.png"
              alt="Hiccupviews"
              className="scroll-hero-logo"
              style={logoWidth ? { width: logoWidth, scale: logoScale } : { scale: logoScale }}
            />
            <motion.p className="scroll-hero-hint" style={{ opacity: hintOpacity }}>
              Scroll to explore
            </motion.p>
          </motion.div>
        </motion.div>

        {/* Changing info (fades in with the arc) */}
        <div
          className="scroll-hero-info"
          style={containerSize.height ? { top: arcTopFor(containerSize) - INFO_GAP } : undefined}
        >
          <motion.div
            style={{ opacity: contentOpacity as MotionValue<number>, y: contentY }}
            ref={infoRef}
            className="scroll-hero-info-inner"
          >
            {/* Invisible copies of every chapter, stacked in the same grid cell, so
                the block is always as tall as the longest one. */}
            {heroSlides.map((s, i) => (
              <div key={`sizer-${i}`} className="scroll-hero-info-sizer" aria-hidden="true">
                <p className="scroll-hero-info-label">00 / 00 {s.label}</p>
                <p className="scroll-hero-info-title">{s.title}</p>
                <p className="scroll-hero-info-text">{s.text}</p>
              </div>
            ))}
            <AnimatePresence mode="wait">
              <motion.div
                key={activeStep}
                className="scroll-hero-info-slide"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.4 }}
              >
                <p className="scroll-hero-info-label">
                  <span className="scroll-hero-info-step">
                    {String(activeStep + 1).padStart(2, '0')} / {String(heroSlides.length).padStart(2, '0')}
                  </span>
                  {slide.label}
                </p>
                <h1 className="scroll-hero-info-title">{slide.title}</h1>
                <p className="scroll-hero-info-text">{slide.text}</p>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>

        {/* Cards */}
        <div className="scroll-hero-cards">
          {images.map((img, i) => (
            <HeroCard
              key={img.id}
              index={i}
              total={total}
              ringCount={ringCount}
              size={containerSize}
              scatter={scatterPositions[i]}
              intro={intro}
              morph={smoothMorph}
              rotate={smoothScrollRotate}
              parallax={smoothMouseX}
              src={img.src}
              alt={img.alt}
              label={img.label}
              onClick={() => setLightboxIndex(i)}
            />
          ))}
        </div>
      </div>

      <Lightbox
        photos={lightboxPhotos}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={setLightboxIndex}
      />
    </section>
  );
}
