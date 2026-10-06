import { useState, useCallback, useEffect, useRef } from 'react';
import { motion, type PanInfo, type TapInfo } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import type { AlbumPhoto } from '../data/albums';

interface AlbumStackProps {
  slug: string;
  label: string;
  title: string;
  photos: AlbumPhoto[];
  /** How many of the album's photos to show in the stack preview. */
  previewCount?: number;
}

const NAV_COOLDOWN = 400; // ms between card changes
const TAP_SLOP = 10; // px a press may move and still count as a tap

/**
 * AlbumStack: an interactive 3D vertical stack of an album's photos. Scroll
 * (while hovered) or drag to cycle cards; click/tap the front card to open the
 * full album. Contained: the wheel listener is scoped to this element, so the
 * surrounding page scrolls normally. Falls back to a static cover when the user
 * prefers reduced motion.
 */
export default function AlbumStack({
  slug,
  label,
  title,
  photos,
  previewCount = 6,
}: AlbumStackProps) {
  const navigate = useNavigate();
  const cards = photos.slice(0, previewCount);
  const total = cards.length;

  const containerRef = useRef<HTMLDivElement>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  // Touch / coarse-pointer devices flip with a horizontal swipe so that a
  // vertical swipe still scrolls the page (no scroll trap).
  const [coarse, setCoarse] = useState(false);
  const lastNav = useRef(0);
  // Swipe vs tap: framer's onTap still fires on release after a swipe, so track
  // the press start and whether a drag happened, and only open on a real tap.
  const pressStart = useRef({ x: 0, y: 0 });
  const dragged = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    setCoarse(mq.matches);
    const onChange = () => setCoarse(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const cycle = useCallback(
    (dir: number) => {
      const now = Date.now();
      if (now - lastNav.current < NAV_COOLDOWN) return;
      lastNav.current = now;
      setCurrentIndex((prev) => (prev + dir + total) % total);
    },
    [total],
  );

  // Contained wheel (desktop/fine pointers only): scoped to this element (not
  // window), non-passive so we can consume the gesture only while the pointer
  // is over the stack. Touch devices use a horizontal swipe instead.
  useEffect(() => {
    if (reducedMotion || coarse) return;
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      // Always consume vertical wheel over the stack so the page never scrolls
      // while hovering an album; the threshold only gates card advancement.
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // let horizontal/trackpad pans through
      e.preventDefault();
      if (Math.abs(e.deltaY) < 10) return;
      cycle(e.deltaY > 0 ? 1 : -1);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [cycle, reducedMotion, coarse]);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    // Touch: horizontal swipe (left → next). Desktop: vertical drag (up → next).
    // A short, quick flick counts as well as a long drag.
    const offset = coarse ? info.offset.x : info.offset.y;
    const velocity = coarse ? info.velocity.x : info.velocity.y;
    if (offset < -40 || velocity < -400) cycle(1);
    else if (offset > 40 || velocity > 400) cycle(-1);
  };

  const open = () => navigate(`/album/${slug}`);

  const handlePointerDown = (e: React.PointerEvent) => {
    pressStart.current = { x: e.pageX, y: e.pageY };
    dragged.current = false;
  };

  const handleTap = (_: MouseEvent | TouchEvent | PointerEvent, info: TapInfo) => {
    const moved = Math.hypot(
      info.point.x - pressStart.current.x,
      info.point.y - pressStart.current.y,
    );
    if (dragged.current || moved > TAP_SLOP) return;
    open();
  };

  // Diff-based depth styling (ported from the reference VerticalImageStack).
  const getCardStyle = (index: number) => {
    let diff = index - currentIndex;
    if (diff > total / 2) diff -= total;
    if (diff < -total / 2) diff += total;

    // Touch: a horizontal fanned deck that matches the swipe direction and stays
    // inside the screen (neighbours peek out from behind the front card).
    if (coarse) {
      const side = Math.sign(diff);
      switch (Math.abs(diff)) {
        case 0:
          return { x: '0%', y: 0, scale: 1, opacity: 1, zIndex: 5, rotateX: 0, rotate: 0 };
        case 1:
          return { x: `${side * 16}%`, y: 0, scale: 0.9, opacity: 0.55, zIndex: 4, rotateX: 0, rotate: side * 3 };
        default:
          return { x: `${side * 30}%`, y: 0, scale: 0.8, opacity: 0, zIndex: 3, rotateX: 0, rotate: side * 6 };
      }
    }

    switch (diff) {
      case 0:
        return { y: 0, scale: 1, opacity: 1, zIndex: 5, rotateX: 0 };
      case -1:
        return { y: -120, scale: 0.84, opacity: 0.6, zIndex: 4, rotateX: 8 };
      case -2:
        return { y: -210, scale: 0.72, opacity: 0.3, zIndex: 3, rotateX: 15 };
      case 1:
        return { y: 120, scale: 0.84, opacity: 0.6, zIndex: 4, rotateX: -8 };
      case 2:
        return { y: 210, scale: 0.72, opacity: 0.3, zIndex: 3, rotateX: -15 };
      default:
        return {
          y: diff > 0 ? 320 : -320,
          scale: 0.6,
          opacity: 0,
          zIndex: 0,
          rotateX: diff > 0 ? -20 : 20,
        };
    }
  };

  const isVisible = (index: number) => {
    let diff = index - currentIndex;
    if (diff > total / 2) diff -= total;
    if (diff < -total / 2) diff += total;
    return Math.abs(diff) <= 2;
  };

  // --- Reduced-motion / no-photo fallback: a plain static cover link ---------
  if (reducedMotion || total <= 1) {
    const cover = cards[0] ?? photos[0];
    return (
      <Link to={`/album/${slug}`} className="album-stack-static" aria-label={`Open ${label} album`}>
        {cover && <img className="album-stack-img" src={cover.src} alt={label} loading="lazy" />}
        <div className="album-stack-overlay" />
        <div className="album-stack-caption">
          <p className="album-stack-label">{label}</p>
          <h3 className="album-stack-title">{title}</h3>
          <span className="album-stack-cta">View album →</span>
        </div>
      </Link>
    );
  }

  return (
    <div className="album-stack">
      <div className="album-stack-viewport" ref={containerRef} data-lenis-prevent-wheel>
        {cards.map((photo, index) => {
          if (!isVisible(index)) return null;
          const style = getCardStyle(index);
          const isCurrent = index === currentIndex;

          return (
            <motion.div
              key={photo.src}
              className="album-stack-card"
              animate={{
                x: 'x' in style ? style.x : '0%',
                rotate: 'rotate' in style ? style.rotate : 0,
                y: style.y,
                scale: style.scale,
                opacity: style.opacity,
                rotateX: style.rotateX,
                zIndex: style.zIndex,
              }}
              transition={{ type: 'spring', stiffness: 300, damping: 30, mass: 1 }}
              style={{ zIndex: style.zIndex }}
              drag={isCurrent ? (coarse ? 'x' : 'y') : false}
              dragConstraints={
                coarse ? { left: 0, right: 0 } : { top: 0, bottom: 0 }
              }
              dragElastic={coarse ? 0.7 : 0.2}
              onPointerDown={isCurrent ? handlePointerDown : undefined}
              onDragStart={() => {
                dragged.current = true;
              }}
              onDragEnd={handleDragEnd}
              onTap={isCurrent ? handleTap : undefined}
              role={isCurrent ? 'button' : undefined}
              tabIndex={isCurrent ? 0 : -1}
              onKeyDown={
                isCurrent
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        open();
                      }
                    }
                  : undefined
              }
              aria-label={isCurrent ? `Open ${label} album` : undefined}
            >
              <div className="album-stack-card-inner">
                <img
                  className="album-stack-img"
                  src={photo.src}
                  alt={photo.alt}
                  draggable={false}
                  loading={isCurrent ? 'eager' : 'lazy'}
                />
                <div className="album-stack-overlay" />
                {isCurrent && (
                  <div className="album-stack-caption">
                    <p className="album-stack-label">{label}</p>
                    <h3 className="album-stack-title">{title}</h3>
                    <span className="album-stack-cta">View album →</span>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Counter + dots */}
      <div className="album-stack-controls">
        <div className="album-stack-counter">
          <span className="album-stack-counter-current">
            {String(currentIndex + 1).padStart(2, '0')}
          </span>
          <span className="album-stack-counter-sep">/</span>
          <span>{String(total).padStart(2, '0')}</span>
        </div>
        <div className="album-stack-dots" role="group" aria-label={`${label} preview`}>
          {cards.map((_, index) => (
            <button
              key={index}
              type="button"
              className={`album-stack-dot${index === currentIndex ? ' active' : ''}`}
              onClick={() => setCurrentIndex(index)}
              aria-label={`Show photo ${index + 1}`}
            />
          ))}
        </div>
      </div>

      <p className="album-stack-hint">
        {coarse ? 'Swipe to browse · tap to open' : 'Scroll or drag · click to open'}
      </p>
    </div>
  );
}
