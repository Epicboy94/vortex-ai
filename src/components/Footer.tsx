import Link from 'next/link';
import { Zap } from 'lucide-react';

const footerSections = {
  Platform: [
    { href: '#showcase', label: '3D Tour' },
    { href: '#features', label: 'Features' },
    { href: '#demo', label: 'Live Demo' },
    { href: '#pricing', label: 'Pricing' },
  ],
  Account: [
    { href: '/login', label: 'Log in', isRoute: true },
    { href: '/signup', label: 'Create account', isRoute: true },
    { href: '/terms', label: 'Terms & Conditions', isRoute: true },
    { href: '/terms#privacy', label: 'Privacy Policy', isRoute: true },
  ],
};

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-white/10 bg-surface-950/60" role="contentinfo">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-7 h-7 rounded-lg bg-brand-500 flex items-center justify-center">
                <Zap className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="text-base font-bold text-surface-50">
                Vortex<span className="text-brand-400">AI</span>
              </span>
            </div>
            <p className="text-sm text-surface-400 max-w-sm leading-relaxed">
              Precision calorie intelligence, adaptive training, and AI fitness coaching grounded in real metabolic science.
            </p>
          </div>

          {Object.entries(footerSections).map(([title, links]) => (
            <div key={title}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-surface-300 mb-3">
                {title}
              </h3>
              <ul className="space-y-2">
                {links.map((link) => (
                  <li key={link.label}>
                    {'isRoute' in link && link.isRoute ? (
                      <Link href={link.href} className="text-sm text-surface-400 hover:text-surface-100 transition-colors">
                        {link.label}
                      </Link>
                    ) : (
                      <a href={link.href} className="text-sm text-surface-400 hover:text-surface-100 transition-colors">
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-surface-500">&copy; {year} Vortex AI. All rights reserved.</p>
          <p className="text-xs text-surface-500">Built with science-first telemetry</p>
        </div>
      </div>
    </footer>
  );
}