'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { insforge, type Recipe } from '@/lib/insforge';

export default function RecipesPage() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('');

  const fetchRecipes = useCallback(async () => {
    let q = insforge.database.from('recipes').select('*').eq('is_public', true);
    if (search.trim()) {
      q = q.ilike('title', `%${search.trim()}%`);
    }
    if (category) {
      q = q.eq('category', category);
    }
    q = q.order('created_at', { ascending: false });
    const { data, error } = await q;
    if (error) return [];
    return (data as Recipe[]) || [];
  }, [search, category]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const data = await fetchRecipes();
      if (!cancelled) {
        setRecipes(data);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [fetchRecipes]);

  useEffect(() => {
    const refresh = () => fetchRecipes().then(setRecipes);
    insforge.realtime.connect().then(() => insforge.realtime.subscribe('recipes'));
    insforge.realtime.on('INSERT_recipe', refresh);
    insforge.realtime.on('UPDATE_recipe', refresh);
    insforge.realtime.on('DELETE_recipe', refresh);
    return () => {
      insforge.realtime.unsubscribe('recipes');
      insforge.realtime.off('INSERT_recipe', refresh);
      insforge.realtime.off('UPDATE_recipe', refresh);
      insforge.realtime.off('DELETE_recipe', refresh);
    };
  }, [fetchRecipes]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-stone-800 mb-6">Recipes</h1>
      <div className="flex flex-wrap gap-4 mb-6">
        <input
          type="search"
          placeholder="Search by title..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="rounded-lg border border-stone-300 px-3 py-2 w-64 focus:ring-2 focus:ring-amber-400 focus:border-amber-500"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-stone-300 px-3 py-2 focus:ring-2 focus:ring-amber-400"
        >
          <option value="">All categories</option>
          <option value="breakfast">Breakfast</option>
          <option value="lunch">Lunch</option>
          <option value="dinner">Dinner</option>
          <option value="dessert">Dessert</option>
        </select>
      </div>
      {loading ? (
        <p className="text-stone-500">Loading recipes...</p>
      ) : recipes.length === 0 ? (
        <p className="text-stone-500">No recipes found.</p>
      ) : (
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {recipes.map((r) => (
            <li key={r.id}>
              <Link
                href={`/recipes/${r.id}`}
                className="block rounded-xl border border-stone-200 bg-white p-4 shadow-sm hover:shadow-md transition"
              >
                {r.image_url ? (
                  <img
                    src={r.image_url}
                    alt=""
                    className="w-full aspect-video object-cover rounded-lg mb-3"
                  />
                ) : (
                  <div className="w-full aspect-video bg-stone-200 rounded-lg mb-3 flex items-center justify-center text-stone-400">
                    No image
                  </div>
                )}
                <h2 className="font-semibold text-stone-800 truncate">{r.title}</h2>
                <p className="text-sm text-stone-500 capitalize">{r.category}</p>
                <p className="text-sm text-stone-600 mt-1 line-clamp-2">{r.description || ''}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
