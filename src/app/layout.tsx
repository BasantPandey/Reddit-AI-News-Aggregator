import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI News | Curated AI articles from Reddit",
  description:
    "Curated AI news from r/MachineLearning, r/LocalLLaMA, r/OpenAI, r/artificial, and r/singularity",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-gray-50 text-gray-900 min-h-screen antialiased">
        <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
            <h1 className="text-lg font-semibold tracking-tight">AI News</h1>
            <nav className="flex gap-4 text-sm">
              <a href="/" className="hover:text-blue-600 transition-colors">
                Feed
              </a>
              <a
                href="/bookmarks"
                className="hover:text-blue-600 transition-colors"
              >
                Bookmarks
              </a>
            </nav>
          </div>
        </header>
        <main className="max-w-4xl mx-auto px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
