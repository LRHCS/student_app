import { Inter } from "next/font/google";
import "./globals.css";
import { DarkModeProvider } from "./contexts/DarkModeContext";
import { UserProvider } from './contexts/UserContext'
import { TimerProvider } from './contexts/TimerContext'
import { CollaborationProvider } from './contexts/CollaborationContext'
import { OnboardingProvider } from './contexts/OnboardingContext'
import CollaborationIndicators from './components/CollaborationIndicators'
import TimerContainer from "./TimerContainer";
import AchievementService from './components/AchievementService';
import { Toaster } from 'react-hot-toast';
import { viewport } from './config/viewport';
import { sharedMetadata } from './config/metadata';
import dynamic from 'next/dynamic';
import { Analytics } from "@vercel/analytics/react"
import { SpeedInsights } from "@vercel/speed-insights/next"
import JsonLd from './components/JsonLd';

// Dynamically import the client components
const AssistantButton = dynamic(() => import('./components/AssistantButton'));
const LinkClicksFixer = dynamic(() => import('./components/LinkClicksFixer'));
const GameInvitationNotifier = dynamic(() => import('./components/GameInvitationNotifier'));

const inter = Inter({ subsets: ["latin"] });

export { viewport };

export const metadata = {
  metadataBase: new URL('https://learnindoo.com'),
  title: {
    default: 'Learnindoo - The Everything App with AI, For Students',
    template: '%s | Learnindoo'
  },
  description: 'Transform your study experience with Learnindoo, featuring advanced note-taking methods, study routines, pomodoro timers, flashcards, and active recall techniques.',
  keywords: 'student app, note taking, study planner, pomodoro timer, flashcards, active recall, spaced repetition, exam preparation, study groups, education app, student all-in-one app, learnindoo, learnindoo app, learnindoo note taking app, learnindoo study planner, learnindoo pomodoro timer, learnindoo flashcards, learnindoo active recall',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icons/web-app-manifest-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/web-app-manifest-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/icons/web-app-manifest-192x192.png',
    apple: [
      { url: '/icons/web-app-manifest-192x192.png' },
      { url: '/icons/web-app-manifest-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://learnindoo.com',
    siteName: 'Learnindoo',
    title: 'Learnindoo -  The Everything App with AI, For Students',
    description: 'Transform your study experience with Learnindoo, featuring advanced note-taking methods, study routines, pomodoro timers, flashcards, and active recall techniques.',
    images: [
      {
        url: 'https://learnindoo.com/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Learnindoo -  The Everything App with AI, For Students',
      },
    ],
  },
  twitter: {
    card: '/icons/web-app-manifest-512x512.png',
    site: '@learnindoo',
    creator: '@learnindoo',
    title: 'Learnindoo -  The Everything App with AI, For Students',
    description: 'Transform your study experience with Learnindoo, featuring advanced note-taking methods, study routines, pomodoro timers, flashcards, and active recall techniques.',
    images: ['https://learnindoo.com/og-image.png'],
  },
  verification: {
    google: 'aBKapemCLOi8OG6vR1Z-9VneaAVFEK1_O2ZiasHKNgg',
  },
  alternates: {
    canonical: 'https://learnindoo.com',
    languages: {
      'en-US': 'https://learnindoo.com',
    },
  },
  other: {
    // Only disable darkreader on the landing page, but allow it to work in other pages
    'darkreader': 'disable',
    'color-scheme': 'light only',
    'theme-color': '#ffffff'
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <JsonLd />
        {/* Google Analytics */}
        <script async src="https://www.googletagmanager.com/gtag/js?id=G-G3373RHRKJ"></script>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-G3373RHRKJ');
            `,
          }}
        />
      </head>
      <body className={inter.className}>
        <DarkModeProvider>
          <UserProvider>
            <TimerProvider>
              <CollaborationProvider>
                <OnboardingProvider>
                  <Toaster />
                  <JsonLd />
                  <CollaborationIndicators />
                  <TimerContainer />
                  <AchievementService>
                    <LinkClicksFixer />
                    <main className="">
                      {children}
                    </main>
                    <AssistantButton />
                    <GameInvitationNotifier />

                    <Analytics />
                    <SpeedInsights />
                  </AchievementService>
                </OnboardingProvider>
              </CollaborationProvider>
            </TimerProvider>
          </UserProvider>
        </DarkModeProvider>
      </body>
    </html>
  );
}
