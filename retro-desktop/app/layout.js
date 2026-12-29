import './globals.css';
import { RetroPromptProvider } from '../components/RetroPrompt';
export const metadata = { title: 'Retro Desktop' };
export default function RootLayout({ children }) {
  return <html lang="en">
    <body>
      <RetroPromptProvider>{children}</RetroPromptProvider>
    </body>
  </html>;
}
