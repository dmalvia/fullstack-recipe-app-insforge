import type { Metadata } from "next";
import "./globals.css";
import { InsforgeProvider } from "./providers";
import {
  SignedIn,
  SignedOut,
  SignInButton,
  SignUpButton,
  UserButton,
} from "@insforge/nextjs";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Recipe Book",
  description: "Save and discover recipes. Generate with AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased min-h-screen bg-stone-50 text-stone-900">
        <InsforgeProvider>
          <header className="border-b border-stone-200 bg-white/80 backdrop-blur sticky top-0 z-10">
            <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
              <Link
                href="/"
                className="font-semibold text-stone-800 hover:text-amber-700 transition"
              >
                Recipe Book
              </Link>
              <nav className="flex items-center gap-4">
                <Link
                  href="/recipes"
                  className="text-stone-600 hover:text-stone-900 text-sm"
                >
                  Recipes
                </Link>
                <SignedIn>
                  <Link
                    href="/recipes/my"
                    className="text-stone-600 hover:text-stone-900 text-sm"
                  >
                    My Recipes
                  </Link>
                  <Link
                    href="/recipes/favorites"
                    className="text-stone-600 hover:text-stone-900 text-sm"
                  >
                    Favorites
                  </Link>
                  <Link
                    href="/recipes/new"
                    className="text-sm bg-amber-500 text-white px-3 py-1.5 rounded-md hover:bg-amber-600"
                  >
                    Add Recipe
                  </Link>
                  <UserButton afterSignOutUrl="/" />
                </SignedIn>
                <SignedOut>
                  <SignInButton />
                  <SignUpButton />
                </SignedOut>
              </nav>
            </div>
          </header>
          <main className="max-w-6xl mx-auto px-4 py-8">{children}</main>
        </InsforgeProvider>
      </body>
    </html>
  );
}
