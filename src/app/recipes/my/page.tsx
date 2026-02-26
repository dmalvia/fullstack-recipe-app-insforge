'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useUser } from '@insforge/nextjs';
import { insforge, type Recipe } from '@/lib/insforge';

export default function MyRecipesPage() {
  const { user, isLoaded } = useUser();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoaded || !user?.id) {
      setLoading(false);
      return;
    }
    (async () => {
      const { data, error } = await insforge.database
        .from('recipes')
        .select('*')
        .eq('created_by', user.id)
        .order('created_at', { ascending: false });
      if (!error && data) setRecipes(data as Recipe[]);
      setLoading(false);
    })();
  }, [isLoaded, user?.id]);

  if (!isLoaded || loading) return <p className="text-stone-500">Loading...</p>;
  if (!user) return <p className="text-stone-500">Sign in to view your recipes.</p>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-stone-800">My Recipes</h1>
        <Link
          href="/recipes/new"
          className="rounded-lg bg-amber-500 px-4 py-2 text-white text-sm hover:bg-amber-600"
        >
          Add Recipe
        </Link>
      </div>
      {recipes.length === 0 ? (
        <p className="text-stone-500">You haven&apos;t created any recipes yet.</p>
      ) : (
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {recipes.map((r) => (
            <li key={r.id}>
              <Link
                href={`/recipes/${r.id}`}
                className="block rounded-xl border border-stone-200 bg-white p-4 shadow-sm hover:shadow-md transition"
              >
                {r.image_url ? (
                  <img src={r.image_url} alt="" className="w-full aspect-video object-cover rounded-lg mb-3" />
                ) : (
                  <div className="w-full aspect-video bg-stone-200 rounded-lg mb-3 flex items-center justify-center text-stone-400">No image</div>
                )}
                <h2 className="font-semibold text-stone-800 truncate">{r.title}</h2>
                <p className="text-sm text-stone-500 capitalize">{r.category}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
