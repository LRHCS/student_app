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
      <body className={inter.className}>
        <UserProvider>
          <DarkModeProvider>
            <TimerProvider>
              <main className="">
                {children}
              </main>
              {/* PomodoroTimer is now conditionally rendered and will only appear
                  when a timer has been started and minimized */}
              <TimerContainer />
            </TimerProvider>
          </DarkModeProvider>
        </UserProvider>
      </body>
    </html>
  );
}
