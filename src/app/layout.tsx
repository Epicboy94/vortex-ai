import type { Metadata } from 'next';
import MotionProvider from '@/components/MotionProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'Vortex AI — Precision Fitness & Nutrition Coaching',
  description:
    'Transform your fitness journey with Vortex AI. Natural-language calorie tracking, adaptive workout generation, regional meal planning, and intelligent coaching.',
  keywords:
    'fitness, AI, calorie tracker, workout planner, meal planner, BMI calculator, fitness coach',
  other: {
    'google-adsense-account': 'ca-pub-4207181866314383',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="antialiased">
      <body className="min-h-screen flex flex-col">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <MotionProvider>
          <main id="main-content" className="flex-1">
            {children}
          </main>
        </MotionProvider>
      </body>
    </html>
  );
}