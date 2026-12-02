import { Link } from 'react-router-dom';
import ScrollAssembleText from '../components/ScrollAssembleText';
import ParallaxImage from '../components/ParallaxImage';

const DETAILS = [
  { src: '/photos/events/DSC09514-full.jpg', alt: 'A small moment caught at an event' },
  { src: '/photos/portraits/KLR01083-full.jpg', alt: 'Detail from a portrait session' },
  { src: '/photos/events/KLR01235-full.jpg', alt: 'An unguarded expression in the crowd' },
];

const CRAFTS = [
  {
    num: '02',
    title: 'Portraits',
    type: 'portrait',
    img: '/photos/portraits/KLR00562-full.jpg',
    alt: 'Portrait by Hiccupviews',
    lead: 'More than just a photograph of someone.',
    body: "It's about capturing personality, character and the things that make us human.",
  },
  {
    num: '03',
    title: 'Events',
    type: 'event',
    img: '/photos/events/KLR02013-full.jpg',
    alt: 'Event photography by Hiccupviews',
    lead: 'From the energy of a crowd to the quieter, more intimate moments in between.',
    body: 'Capturing an experience as it genuinely felt.',
  },
];

const VALUES = [
  ['Authenticity', "I don't construct moments. I reveal them. Real energy, real emotion."],
  ['Craft', 'Every frame is intentional. Lighting, composition, timing, all considered.'],
  ['Presence', "I blend into every environment to capture what's real, not what's posed."],
  ['Delivery', 'Fast turnaround, consistent quality, clear communication throughout.'],
];

function ChapterMark({ num, label }: { num: string; label: string }) {
  return (
    <div className="about-chapter-mark reveal">
      <span className="about-chapter-num">{num}</span>
      <span className="section-label">{label}</span>
    </div>
  );
}

export default function About() {
  return (
    <>
      {/* Page header */}
      <header className="page-header" aria-label="About header">
        <div className="container">
          <p className="section-label">About</p>
          <h1 className="about-logo-heading">
            <img src="/logo.png" alt="Hiccupviews" className="about-logo" />
          </h1>
          <div className="divider divider--center"></div>
          <p>Capturing people, moments and experiences from a different perspective.</p>
        </div>
      </header>

      {/* Prologue */}
      <section className="about-story section" aria-label="How it started">
        <div className="container">
          <div className="about-story-inner">
            <div className="about-story-sticky">
              <p className="section-label">My Story</p>
              <h2 className="about-tagline">
                Seeing what others miss. Capturing what others forget.
              </h2>
              <div className="divider"></div>
              <blockquote className="about-quote">
                "Photography is not about the camera. It's about the eye, the instinct, and the
                willingness to be present."
              </blockquote>
            </div>

            <div className="about-story-text">
              <p className="about-lead reveal">
                When I first picked up a camera, I became interested in how a single image could
                tell a story without saying a word.
              </p>
              <p className="reveal reveal-delay-1">
                That curiosity became Hiccupviews, and a simple obsession: the moments between
                moments. The laugh before the performance. The stillness after the crowd has gone.
                The expression nobody else noticed.
              </p>
              <p className="reveal reveal-delay-2">
                People come to me when they want photography that goes beyond documentation. When
                they want images that make you feel the room, even from the other side of the world.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 01: perspective */}
      <section className="about-chapter about-perspective" aria-label="My perspective">
        <div className="container">
          <ChapterMark num="01" label="My Perspective" />
          <div className="about-perspective-grid">
            <div className="about-perspective-text">
              <p className="about-statement reveal">
                I look beyond what is happening in front of the camera.{' '}
                <em>The expressions, the atmosphere and the little details</em> that often go
                unnoticed are what make an image meaningful.
              </p>
              <div className="about-details" aria-label="Little details">
                {DETAILS.map((d, i) => (
                  <div key={d.src} className={`about-detail reveal reveal-delay-${i + 1}`}>
                    <img src={d.src} alt={d.alt} loading="lazy" />
                  </div>
                ))}
              </div>
            </div>
            <ParallaxImage
              className="about-perspective-img"
              src="/photos/portraits/KLR00664-full.jpg"
              alt="A quiet portrait moment"
              distance={10}
            />
          </div>
        </div>
      </section>

      {/* Chapters 02 & 03: portraits and events */}
      {CRAFTS.map((c, i) => (
        <section
          key={c.num}
          className={`about-chapter about-split${i % 2 === 1 ? ' about-split--reverse' : ''}`}
          aria-label={c.title}
        >
          <div className="container about-split-inner">
            <ParallaxImage className="about-split-img" src={c.img} alt={c.alt} />
            <div className="about-split-text">
              <ChapterMark num={c.num} label={c.title} />
              <ScrollAssembleText text={c.lead} className="about-split-lead" />
              <div className="divider"></div>
              <p className="reveal reveal-delay-1">{c.body}</p>
              <div className="about-split-links reveal reveal-delay-2">
                <Link to="/portfolio" className="btn btn--outline">
                  See the work
                </Link>
                <Link to={`/contact?type=${c.type}`} className="about-text-link">
                  Book {c.title.toLowerCase()} →
                </Link>
              </div>
            </div>
          </div>
        </section>
      ))}

      {/* How I work */}
      <section className="about-values-band" aria-label="How I work">
        <div className="container">
          <p className="section-label reveal">How I Work</p>
          <div className="about-values">
            {VALUES.map(([title, body], i) => (
              <div className={`about-value reveal reveal-delay-${i + 1}`} key={title}>
                <h4 className="about-value-title">{title}</h4>
                <p>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Chapter 04: photographer */}
      <section className="about-portrait section" aria-label="The photographer">
        <div className="container">
          <div className="about-photographer">
            <ChapterMark num="04" label="Behind the Lens" />
            <h2 className="about-name reveal">Eugene Chivurayise</h2>
            <p className="about-role reveal">Photographer &amp; Creative · Zimbabwe → Netherlands</p>
            <div className="divider divider--center"></div>

            <div className="about-bio">
              <p className="reveal">
                Originally from Zimbabwe and now based in the Netherlands, I'm a photographer and
                creative who enjoys exploring different ways of telling stories through visual
                media.
              </p>
              <p className="reveal reveal-delay-1">
                Hiccupviews is an extension of my curiosity, creativity and appreciation for the
                world around me.
              </p>
              <p className="reveal reveal-delay-2">
                Whether it's a room full of people or a single face, my goal is the same: to make
                images that still feel like the moment they came from.
              </p>
            </div>

            <img
              src="/logo.png"
              alt=""
              aria-hidden="true"
              className="about-signature reveal reveal-delay-3"
            />

            <div className="about-social-links reveal reveal-delay-3">
              <a href="#" className="about-social-link" aria-label="Instagram">
                <svg viewBox="0 0 24 24">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
                @hiccupviews
              </a>
              <a href="mailto:hello@hiccupviews.com" className="about-social-link" aria-label="Email">
                <svg viewBox="0 0 24 24">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
                hello@hiccupviews.com
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Closing finale + CTA */}
      <section className="about-cta about-finale" aria-label="Closing">
        <div className="about-cta-content container">
          <img
            src="/logo-icon.png"
            alt=""
            aria-hidden="true"
            className="about-finale-mark reveal"
          />
          <div className="about-finale-lines">
            <ScrollAssembleText text="Different people." />
            <ScrollAssembleText text="Different experiences." />
            <ScrollAssembleText text="Different perspectives." className="about-finale-accent" />
          </div>
          <p className="about-finale-sub reveal">Every moment has a story worth capturing.</p>
          <div className="about-finale-actions reveal reveal-delay-1">
            <Link to="/contact" className="btn btn--primary">
              Start a Project
            </Link>
            <Link to="/portfolio" className="btn btn--outline">
              View Portfolio
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
