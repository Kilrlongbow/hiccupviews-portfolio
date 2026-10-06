import { CSSProperties, Fragment, useRef } from 'react';
import { motion, MotionValue, useReducedMotion, useScroll, useTransform } from 'framer-motion';

type Props = {
  /** Heading text; pass an array for explicit line breaks. */
  text: string | string[];
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
  style?: CSSProperties;
};

// Horizontal spread / tilt per character of distance from the line's centre.
const SPREAD = 50;

type CharProps = {
  char: string;
  offset: number; // index minus the line's centre index
  progress: MotionValue<number>;
};

function Char({ char, offset, progress }: CharProps) {
  const x = useTransform(progress, [0, 1], [offset * SPREAD, 0]);
  const rotateX = useTransform(progress, [0, 1], [offset * SPREAD, 0]);
  const opacity = useTransform(progress, [0, 0.6], [0, 1]);
  return (
    <motion.span style={{ display: 'inline-block', x, rotateX, opacity }}>{char}</motion.span>
  );
}

/**
 * Heading whose letters start spread out and tilted, then slide together as
 * the heading scrolls into view (Skiper31 "CharacterV1"). Words never break
 * mid-word; screen readers get the plain text via aria-label.
 */
export default function ScrollAssembleText({ text, as = 'h2', className, style }: Props) {
  const ref = useRef<HTMLHeadingElement>(null);
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    // Assemble while the heading travels from the bottom edge to just above centre.
    offset: ['start 95%', 'start 55%'],
  });

  const lines = Array.isArray(text) ? text : [text];
  const label = lines.join(' ');
  const Tag = as;

  if (reduceMotion) {
    return (
      <Tag ref={ref} className={className} style={style}>
        {lines.map((line, i) => (
          <Fragment key={i}>
            {i > 0 && <br />}
            {line}
          </Fragment>
        ))}
      </Tag>
    );
  }

  return (
    <Tag ref={ref} className={className} style={{ perspective: 500, ...style }} aria-label={label}>
      {lines.map((line, li) => {
        const center = Math.floor(line.length / 2);
        let index = 0;
        return (
          <Fragment key={li}>
            {li > 0 && <br />}
            {line.split(' ').map((word, wi) => {
              const start = index;
              index += word.length + 1; // +1 for the space after the word
              return (
                <Fragment key={wi}>
                  {wi > 0 && ' '}
                  <span
                    aria-hidden="true"
                    style={{ display: 'inline-block', whiteSpace: 'nowrap', transformStyle: 'preserve-3d' }}
                  >
                    {word.split('').map((char, ci) => (
                      <Char
                        key={ci}
                        char={char}
                        offset={start + ci - center}
                        progress={scrollYProgress}
                      />
                    ))}
                  </span>
                </Fragment>
              );
            })}
          </Fragment>
        );
      })}
    </Tag>
  );
}
