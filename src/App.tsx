import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { ReactLenis, useLenis } from 'lenis/react';
import Nav from './components/Nav';
import Footer from './components/Footer';
import { useScrollReveal } from './hooks/useScrollReveal';
import { scrollPageTo, setLenis } from './lib/scrollLock';
import Home from './pages/Home';
import Portfolio from './pages/Portfolio';
import Services from './pages/Services';
import About from './pages/About';
import Contact from './pages/Contact';
import Album from './pages/Album';

export default function App() {
  return (
    // Site-wide smooth wheel scrolling. Touch stays native; Lenis also turns
    // itself off for prefers-reduced-motion.
    <ReactLenis root options={{ lerp: 0.08, smoothWheel: true }}>
      <Site />
    </ReactLenis>
  );
}

function Site() {
  const { pathname } = useLocation();
  const lenis = useLenis();

  // Share the Lenis instance with the scroll-lock helper.
  useEffect(() => {
    setLenis(lenis);
    return () => setLenis(undefined);
  }, [lenis]);

  // Jump to top on route change.
  useEffect(() => {
    scrollPageTo(0);
  }, [pathname]);

  // Drive the V1 `.reveal` scroll animations across page changes.
  useScrollReveal();

  return (
    <>
      <Nav />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/portfolio" element={<Portfolio />} />
          <Route path="/services" element={<Services />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/album/:slug" element={<Album />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}
