import { Inter } from "next/font/google";
import "./globals.css";
import { DarkModeProvider } from "./contexts/DarkModeContext";
import { UserProvider } from './contexts/UserContext'
import { TimerProvider } from './contexts/TimerContext'
import { CollaborationProvider } from './contexts/CollaborationContext'
import CollaborationIndicators from './components/CollaborationIndicators'
import TimerContainer from "./TimerContainer";

const inter = Inter({ subsets: ["latin"] });


export const metadata = {
  title: 'Learnindoo',
  description: 'A comprehensive student management application',
  manifest: '/manifest.json',
  themeColor: '#000000',
  viewport: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Learnindoo',
  },
  icons: {
    icon: '/icons/web-app-manifest-192x192.png',
    shortcut: '/icons/web-app-manifest-192x192.png',
    apple: '/icons/web-app-manifest-192x192.png',
  },
};


export default function RootLayout({ children }) {


  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" sizes="512x512" href="/icons/web-app-manifest-512x512.png" />
        <link rel="icon" type="image/png" sizes="512x512" href="/icons/web-app-manifest-512x512.png" />
        <link rel="icon" type="image/png" sizes="128x128" href="/icons/web-app-manifest-128x128.png" />
        <link rel="shortcut icon" href="/favicon.ico" />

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
        <UserProvider>
          <DarkModeProvider>
            <TimerProvider>
              <CollaborationProvider>
                <main className="">
                  {children}
                </main>
                <CollaborationIndicators />
                <TimerContainer />
              </CollaborationProvider>
            </TimerProvider>
          </DarkModeProvider>
        </UserProvider>
      </body>
    </html>

  );
}
