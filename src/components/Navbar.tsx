'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { motion, useScroll, useSpring } from 'framer-motion';
import { Menu, X, Zap, ArrowUpRight } from 'lucide-react';

const navLinks = [
  { href: '#showcase', label: '3D Tour' },
  { href: '#features', label: 'Platform' },
  { href: '#demo', label: 'Live Demo' },
  { href: '#pricing', label: 'Pricing' },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  return (
    <header className="fixed top-0 left-0 right-0 z-50">
      <motion.div
        className="h-[2px] bg-gradient-to-r from-brand-500 via-brand-400 to-teal-400 origin-left"
        style={{ scaleX }}
        aria-hidden="true"
      />

      <nav
        className={`transition-all duration-300 ${
          scrolled ? 'glass shadow-2xl shadow-black/25' : 'bg-transparent'
        }`}
        aria-label="Primary navigation"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link href="/" className="flex items-center gap-2.5 group" aria-label="Vortex AI home">
              <div className="w-8 h-8 rounded-lg bg-brand-500 flex items-center justify-center shadow-sm shadow-brand-500/30 transition-transform duration-200 group-hover:scale-105">
                <Zap className="w-4 h-4 text-white" />
              </div>
              <span className="text-lg font-bold tracking-tight text-surface-50">
                Vortex<span className="text-brand-400">AI</span>
              </span>
            </Link>

            <div className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => (
                <a key={link.href} href={link.href} className="btn-ghost">
                  {link.label}
                </a>
              ))}
              <div className="w-px h-5 bg-white/10 mx-2" aria-hidden="true" />
              <Link href="/login" className="btn-ghost">
                Log in
              </Link>
              <Link href="/signup" className="btn-primary !py-2 !px-4 !text-sm ml-1">
                Start free <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-lg text-surface-300 hover:text-surface-50 hover:bg-white/5 transition-colors"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          {menuOpen && (
            <div className="md:hidden pb-4 animate-slide-up">
              <div className="flex flex-col gap-1 pt-3 border-t border-white/10 bg-surface-900/95 rounded-b-xl px-2">
                {navLinks.map((link) => (
                  <a key={link.href} href={link.href} onClick={closeMenu} className="btn-ghost justify-start">
                    {link.label}
                  </a>
                ))}
                <div className="h-px bg-white/10 my-2" />
                <Link href="/login" onClick={closeMenu} className="btn-ghost justify-start">
                  Log in
                </Link>
                <Link href="/signup" onClick={closeMenu} className="btn-primary justify-center mt-1">
                  Start free
                </Link>
              </div>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}