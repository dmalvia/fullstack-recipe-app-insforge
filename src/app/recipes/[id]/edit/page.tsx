"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useUser } from "@insforge/nextjs";
import { insforge, type Recipe, CATEGORIES } from "@/lib/insforge";

type Ingredient = { name: string; quantity: string };
type Instruction = { step: number; text: string };

export default function EditRecipePage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;
  const { user, isLoaded } = useUser();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [prepTime, setPrepTime] = useState(10);
  const [cookTime, setCookTime] = useState(20);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [instructions, setInstructions] = useState<Instruction[]>([]);
  const [category, setCategory] = useState<
    "breakfast" | "lunch" | "dinner" | "dessert"
  >("dinner");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data, error: e } = await insforge.database
        .from("recipes")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (e || !data) {
        setLoading(false);
        return;
      }
      const r = data as Recipe;
      setRecipe(r);
      setTitle(r.title);
      setDescription(r.description || "");
      setPrepTime(r.prep_time);
      setCookTime(r.cook_time);
      setIngredients(
        Array.isArray(r.ingredients) && r.ingredients.length
          ? r.ingredients.map((i) => ({
              name: (i as Ingredient).name || "",
              quantity: (i as Ingredient).quantity || "",
            }))
          : [{ name: "", quantity: "" }],
      );
      setInstructions(
        Array.isArray(r.instructions) && r.instructions.length
          ? r.instructions.map((s, i) => ({
              step: i + 1,
              text: (s as Instruction).text || "",
            }))
          : [{ step: 1, text: "" }],
      );
      setCategory(r.category);
      setLoading(false);
    })();
  }, [id]);

  function addIngredient() {
    setIngredients((prev) => [...prev, { name: "", quantity: "" }]);
  }
  function removeIngredient(i: number) {
    setIngredients((prev) => prev.filter((_, idx) => idx !== i));
  }
  function addInstruction() {
    setInstructions((prev) => [...prev, { step: prev.length + 1, text: "" }]);
  }
  function removeInstruction(i: number) {
    setInstructions((prev) =>
      prev
        .filter((_, idx) => idx !== i)
        .map((s, idx) => ({ ...s, step: idx + 1 })),
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user?.id || !recipe) return;
    setError("");
    setSaving(true);
    try {
      let imageUrl = recipe.image_url;
      let imageKey = recipe.image_key;
      if (imageFile) {
        const { data: uploadData, error: uploadError } = await insforge.storage
          .from("recipe-images")
          .uploadAuto(imageFile);
        if (uploadError) throw new Error("Image upload failed");
        if (uploadData) {
          imageUrl = uploadData.url;
          imageKey = uploadData.key;
        }
      }
      const { error: updateError } = await insforge.database
        .from("recipes")
        .update({
          title,
          description: description || null,
          prep_time: prepTime,
          cook_time: cookTime,
          ingredients,
          instructions,
          category,
          image_url: imageUrl,
          image_key: imageKey,
        })
        .eq("id", id);
      if (updateError) throw updateError;
      router.push(`/recipes/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  if (!isLoaded || loading) return <p className="text-stone-500">Loading...</p>;
  if (!recipe) return <p className="text-stone-500">Recipe not found.</p>;
  if (user?.id !== recipe.created_by)
    return <p className="text-stone-500">You can’t edit this recipe.</p>;

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-stone-800 mb-6">Edit Recipe</h1>
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">
            Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full rounded-lg border border-stone-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-stone-300 px-3 py-2"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              Prep time (min)
            </label>
            <input
              type="number"
              min={0}
              value={prepTime}
              onChange={(e) => setPrepTime(Number(e.target.value))}
              className="w-full rounded-lg border border-stone-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              Cook time (min)
            </label>
            <input
              type="number"
              min={0}
              value={cookTime}
              onChange={(e) => setCookTime(Number(e.target.value))}
              className="w-full rounded-lg border border-stone-300 px-3 py-2"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as typeof category)}
            className="w-full rounded-lg border border-stone-300 px-3 py-2"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">
            Recipe image
          </label>
          {recipe.image_url && (
            <p className="text-sm text-stone-500 mb-1">
              Current image in use. Upload a new file to replace.
            </p>
          )}
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
            className="w-full text-sm text-stone-600"
          />
        </div>
        <div>
          <div className="flex justify-between items-center mb-2">
            <label className="text-sm font-medium text-stone-700">
              Ingredients
            </label>
            <button
              type="button"
              onClick={addIngredient}
              className="text-sm text-amber-600 hover:underline"
            >
              + Add
            </button>
          </div>
          <div className="space-y-2">
            {ingredients.map((ing, i) => (
              <div key={i} className="flex gap-2">
                <input
                  placeholder="Quantity"
                  value={ing.quantity}
                  onChange={(e) =>
                    setIngredients((prev) => {
                      const next = [...prev];
                      next[i] = { ...next[i], quantity: e.target.value };
                      return next;
                    })
                  }
                  className="flex-1 rounded border border-stone-300 px-2 py-1.5 text-sm"
                />
                <input
                  placeholder="Ingredient"
                  value={ing.name}
                  onChange={(e) =>
                    setIngredients((prev) => {
                      const next = [...prev];
                      next[i] = { ...next[i], name: e.target.value };
                      return next;
                    })
                  }
                  className="flex-[2] rounded border border-stone-300 px-2 py-1.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => removeIngredient(i)}
                  className="text-red-500 text-sm"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="flex justify-between items-center mb-2">
            <label className="text-sm font-medium text-stone-700">
              Instructions
            </label>
            <button
              type="button"
              onClick={addInstruction}
              className="text-sm text-amber-600 hover:underline"
            >
              + Add step
            </button>
          </div>
          <div className="space-y-2">
            {instructions.map((inst, i) => (
              <div key={i} className="flex gap-2">
                <span className="text-stone-500 w-6">{i + 1}.</span>
                <input
                  placeholder="Step"
                  value={inst.text}
                  onChange={(e) =>
                    setInstructions((prev) => {
                      const next = [...prev];
                      next[i] = { ...next[i], text: e.target.value };
                      return next;
                    })
                  }
                  className="flex-1 rounded border border-stone-300 px-2 py-1.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => removeInstruction(i)}
                  className="text-red-500 text-sm"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
        <div className="flex gap-3">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-amber-500 px-4 py-2 text-white font-medium disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
          <Link
            href={`/recipes/${id}`}
            className="rounded-lg border border-stone-300 px-4 py-2 text-stone-700"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
