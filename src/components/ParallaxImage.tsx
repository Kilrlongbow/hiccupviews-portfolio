import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';

type Props = {
  src: string;
  alt: string;
  className?: string;
  /** How far (in % of the image height) the photo drifts while scrolling past. */
  distance?: number;
};

/**
 * Photo inside a clipping frame that drifts slowly against the scroll and
 * settles from a slight zoom as it enters, giving the page some depth.
 * Static when the visitor prefers reduced motion.
 */
export default function ParallaxImage({ src, alt, className, distance = 8 }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [`-${distance}%`, `${distance}%`]);
  const scale = useTransform(scrollYProgress, [0, 0.4], [1.25, 1.15]);

  return (
    <div ref={ref} className={`parallax-frame${className ? ` ${className}` : ''}`}>
      <motion.img
        src={src}
        alt={alt}
        loading="lazy"
        style={reduceMotion ? undefined : { y, scale, willChange: 'transform' }}
      />
    </div>
  );
}
