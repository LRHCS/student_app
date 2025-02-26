import { Inter } from "next/font/google";
import "./globals.css";
import { DarkModeProvider } from "./contexts/DarkModeContext";
import { UserProvider } from './contexts/UserContext'
import { TimerProvider } from './context/TimerContext'
import TimerContainer from "./TimerContainer";

const inter = Inter({ subsets: ["latin"] });


export const metadata = {
  title: "Study",
  description: "A platform for effective studying",
};


export default function RootLayout({ children }) {


  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" sizes="512x512" href="/apple-touch-icon.png" />
        <link rel="icon" type="image/png" sizes="512x512" href="/icons/icon-512x512.png" />
        <link rel="icon" type="image/png" sizes="128x128" href="/icons/icon-128x128.png" />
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
              <main className="">
                {children}
              </main>
              <TimerContainer />
            </TimerProvider>
          </DarkModeProvider>
        </UserProvider>
      </body>
    </html>

  );
}
