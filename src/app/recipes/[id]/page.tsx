"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { insforge, type Recipe } from "@/lib/insforge";
import { useUser } from "@insforge/nextjs";

export default function RecipeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;
  const { user } = useUser();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [favId, setFavId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data, error } = await insforge.database
        .from("recipes")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error || !data) {
        setRecipe(null);
        setLoading(false);
        return;
      }
      setRecipe(data as Recipe);
      setLoading(false);
    })();
  }, [id]);

  useEffect(() => {
    if (!user?.id || !id) return;
    (async () => {
      const { data } = await insforge.database
        .from("favorites")
        .select("id")
        .eq("user_id", user.id)
        .eq("recipe_id", id)
        .maybeSingle();
      if (data) {
        setIsFavorite(true);
        setFavId((data as { id: string }).id);
      } else {
        setIsFavorite(false);
        setFavId(null);
      }
    })();
  }, [user?.id, id]);

  async function toggleFavorite() {
    if (!user?.id || !id) return;
    if (isFavorite && favId) {
      await insforge.database.from("favorites").delete().eq("id", favId);
      setIsFavorite(false);
      setFavId(null);
    } else {
      const { data } = await insforge.database
        .from("favorites")
        .insert([{ user_id: user.id, recipe_id: id }])
        .select("id")
        .single();
      if (data) {
        setIsFavorite(true);
        setFavId((data as { id: string }).id);
      }
    }
  }

  if (loading) return <p className="text-stone-500">Loading...</p>;
  if (!recipe) return <p className="text-stone-500">Recipe not found.</p>;

  const ingredients = Array.isArray(recipe.ingredients)
    ? recipe.ingredients
    : [];
  const instructions = Array.isArray(recipe.instructions)
    ? recipe.instructions
    : [];

  return (
    <div className="max-w-3xl">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-stone-800">{recipe.title}</h1>
          <p className="text-stone-500 capitalize">{recipe.category}</p>
          <p className="text-sm text-stone-600 mt-2">
            Prep: {recipe.prep_time} min · Cook: {recipe.cook_time} min
            {recipe.is_ai_generated && (
              <span className="ml-2 text-amber-600">AI generated</span>
            )}
          </p>
        </div>
        {user && (
          <button
            type="button"
            onClick={toggleFavorite}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm hover:bg-stone-100"
          >
            {isFavorite ? "♥ Favorited" : "♡ Favorite"}
          </button>
        )}
      </div>
      {recipe.image_url && (
        <img
          src={recipe.image_url}
          alt=""
          className="w-full aspect-video object-cover rounded-xl mb-6"
        />
      )}
      {recipe.description && (
        <p className="text-stone-600 mb-6">{recipe.description}</p>
      )}
      <section className="mb-6">
        <h2 className="font-semibold text-stone-800 mb-2">Ingredients</h2>
        <ul className="list-disc list-inside text-stone-600 space-y-1">
          {ingredients.map((i, idx) => (
            <li key={idx}>
              {typeof i === "object" && i !== null && "name" in i
                ? `${(i as { quantity?: string }).quantity || ""} ${(i as { name: string }).name}`.trim()
                : String(i)}
            </li>
          ))}
        </ul>
      </section>
      <section className="mb-6">
        <h2 className="font-semibold text-stone-800 mb-2">Instructions</h2>
        <ol className="list-decimal list-inside text-stone-600 space-y-2">
          {instructions.map((s, idx) => (
            <li key={idx}>
              {typeof s === "object" && s !== null && "text" in s
                ? (s as { text: string }).text
                : String(s)}
            </li>
          ))}
        </ol>
      </section>
      {user && recipe.created_by === user.id && (
        <Link
          href={`/recipes/${recipe.id}/edit`}
          className="inline-block rounded-lg bg-amber-500 px-4 py-2 text-white text-sm hover:bg-amber-600"
        >
          Edit Recipe
        </Link>
      )}
      <Link
        href="/recipes"
        className="block mt-4 text-stone-500 hover:text-stone-700 text-sm"
      >
        ← Back to recipes
      </Link>
    </div>
  );
}
