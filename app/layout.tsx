import "./globals.css";
export const metadata = { title: "Bahi - Send the bill. Your books are done." };
export default function Root({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1" /></head><body className="min-h-screen">{children}</body></html>);
}
