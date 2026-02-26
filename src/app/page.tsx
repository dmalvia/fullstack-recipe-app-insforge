import Link from 'next/link';
import { SignedIn, SignedOut } from '@insforge/nextjs';

export default function Home() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center">
      <h1 className="text-4xl font-bold text-stone-800 mb-3">Recipe Book</h1>
      <p className="text-stone-600 mb-8 max-w-md">
        Discover recipes, save favorites, and create your own. Generate new recipes with AI from ingredients you have.
      </p>
      <div className="flex flex-wrap gap-4 justify-center">
        <Link
          href="/recipes"
          className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-white font-medium hover:bg-amber-600 transition"
        >
          Browse Recipes
        </Link>
        <SignedIn>
          <Link
            href="/recipes/new"
            className="inline-flex items-center gap-2 rounded-lg border border-stone-300 px-5 py-2.5 font-medium hover:bg-stone-100 transition"
          >
            Add Recipe
          </Link>
        </SignedIn>
        <SignedOut>
          <Link
            href="/recipes"
            className="inline-flex items-center gap-2 rounded-lg border border-stone-300 px-5 py-2.5 font-medium hover:bg-stone-100 transition"
          >
            Get Started
          </Link>
        </SignedOut>
      </div>
    </div>
  );
}
