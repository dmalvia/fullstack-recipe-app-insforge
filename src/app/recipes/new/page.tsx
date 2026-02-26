'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useUser } from '@insforge/nextjs';
import { insforge, CATEGORIES, CUISINES, DIETARY } from '@/lib/insforge';

type Ingredient = { name: string; quantity: string };
type Instruction = { step: number; text: string };

const emptyIngredient: Ingredient = { name: '', quantity: '' };
const emptyInstruction: Instruction = { step: 1, text: '' };

export default function NewRecipePage() {
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [prepTime, setPrepTime] = useState(10);
  const [cookTime, setCookTime] = useState(20);
  const [ingredients, setIngredients] = useState<Ingredient[]>([{ ...emptyIngredient }]);
  const [instructions, setInstructions] = useState<Instruction[]>([{ ...emptyInstruction }]);
  const [category, setCategory] = useState<'breakfast' | 'lunch' | 'dinner' | 'dessert'>('dinner');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [aiOpen, setAiOpen] = useState(false);
  const [aiIngredients, setAiIngredients] = useState('');
  const [aiCuisine, setAiCuisine] = useState('');
  const [aiDietary, setAiDietary] = useState('none');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [isAiGenerated, setIsAiGenerated] = useState(false);

  async function handleGenerateAi() {
    setAiError('');
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/generate-recipe', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ingredients: aiIngredients,
          cuisine: aiCuisine,
          dietary: aiDietary === 'none' ? '' : aiDietary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.message || data.error || 'Generation failed';
        setAiError(data.detail ? `${msg}: ${data.detail}` : msg);
        return;
      }
      const r = data.recipe;
      setTitle(r.title || '');
      setDescription(r.description || '');
      setPrepTime(r.prep_time || 0);
      setCookTime(r.cook_time || 0);
      setIngredients(
        (r.ingredients && r.ingredients.length) ? r.ingredients : [{ ...emptyIngredient }]
      );
      setInstructions(
        (r.instructions && r.instructions.length)
          ? r.instructions.map((s: { step: number; text: string }, i: number) => ({
              step: i + 1,
              text: s.text || '',
            }))
          : [{ ...emptyInstruction }]
      );
      setCategory(r.category || 'dinner');
      setIsAiGenerated(true);
      setAiOpen(false);
    } catch (e) {
      setAiError('Request failed');
    } finally {
      setAiLoading(false);
    }
  }

  function addIngredient() {
    setIngredients((prev) => [...prev, { ...emptyIngredient }]);
  }
  function removeIngredient(i: number) {
    setIngredients((prev) => prev.filter((_, idx) => idx !== i));
  }
  function addInstruction() {
    setInstructions((prev) => [...prev, { step: prev.length + 1, text: '' }]);
  }
  function removeInstruction(i: number) {
    setInstructions((prev) => prev.filter((_, idx) => idx !== i).map((s, idx) => ({ ...s, step: idx + 1 })));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user?.id) return;
    setError('');
    setSaving(true);
    try {
      let imageUrl: string | null = null;
      let imageKey: string | null = null;
      if (imageFile) {
        const { data: uploadData, error: uploadError } = await insforge.storage
          .from('recipe-images')
          .uploadAuto(imageFile);
        if (uploadError) throw new Error('Image upload failed');
        if (uploadData) {
          imageUrl = uploadData.url;
          imageKey = uploadData.key;
        }
      }
      const { data, error: insertError } = await insforge.database
        .from('recipes')
        .insert([
          {
            title,
            description: description || null,
            prep_time: prepTime,
            cook_time: cookTime,
            ingredients,
            instructions,
            category,
            created_by: user.id,
            is_public: true,
            is_ai_generated: isAiGenerated,
            image_url: imageUrl,
            image_key: imageKey,
          },
        ])
        .select('id')
        .single();
      if (insertError) throw insertError;
      if (data?.id) router.push(`/recipes/${(data as { id: string }).id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  if (!isLoaded) return <p className="text-stone-500">Loading...</p>;
  if (!user) {
    return (
      <p className="text-stone-500">
        <Link href="/recipes" className="text-amber-600 hover:underline">Sign in</Link> to add recipes.
      </p>
    );
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-stone-800 mb-6">Add Recipe</h1>

      <button
        type="button"
        onClick={() => setAiOpen((o) => !o)}
        className="mb-6 rounded-lg border-2 border-dashed border-amber-400 bg-amber-50 px-4 py-3 text-amber-800 font-medium hover:bg-amber-100"
      >
        Generate with AI
      </button>

      {aiOpen && (
        <div className="mb-6 rounded-xl border border-stone-200 bg-white p-4 space-y-3">
          <label className="block text-sm font-medium text-stone-700">
            Ingredients on hand (comma-separated)
          </label>
          <input
            type="text"
            value={aiIngredients}
            onChange={(e) => setAiIngredients(e.target.value)}
            placeholder="e.g. chicken, rice, soy sauce"
            className="w-full rounded-lg border border-stone-300 px-3 py-2"
          />
          <label className="block text-sm font-medium text-stone-700">Cuisine (optional)</label>
          <select
            value={aiCuisine}
            onChange={(e) => setAiCuisine(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 w-full"
          >
            <option value="">Any</option>
            {CUISINES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <label className="block text-sm font-medium text-stone-700">Dietary (optional)</label>
          <select
            value={aiDietary}
            onChange={(e) => setAiDietary(e.target.value)}
            className="rounded-lg border border-stone-300 px-3 py-2 w-full"
          >
            {DIETARY.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          {aiError && <p className="text-red-600 text-sm">{aiError}</p>}
          <button
            type="button"
            onClick={handleGenerateAi}
            disabled={aiLoading}
            className="rounded-lg bg-amber-500 px-4 py-2 text-white font-medium disabled:opacity-50"
          >
            {aiLoading ? 'Generating…' : 'Generate recipe'}
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full rounded-lg border border-stone-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-stone-300 px-3 py-2"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Prep time (min)</label>
            <input
              type="number"
              min={0}
              value={prepTime}
              onChange={(e) => setPrepTime(Number(e.target.value))}
              className="w-full rounded-lg border border-stone-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Cook time (min)</label>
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
          <label className="block text-sm font-medium text-stone-700 mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as typeof category)}
            className="w-full rounded-lg border border-stone-300 px-3 py-2"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">Recipe image (optional)</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
            className="w-full text-sm text-stone-600"
          />
        </div>
        <div>
          <div className="flex justify-between items-center mb-2">
            <label className="text-sm font-medium text-stone-700">Ingredients</label>
            <button type="button" onClick={addIngredient} className="text-sm text-amber-600 hover:underline">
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
                <button type="button" onClick={() => removeIngredient(i)} className="text-red-500 text-sm">
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="flex justify-between items-center mb-2">
            <label className="text-sm font-medium text-stone-700">Instructions</label>
            <button type="button" onClick={addInstruction} className="text-sm text-amber-600 hover:underline">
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
                <button type="button" onClick={() => removeInstruction(i)} className="text-red-500 text-sm">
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
            {saving ? 'Saving…' : 'Save recipe'}
          </button>
          <Link href="/recipes" className="rounded-lg border border-stone-300 px-4 py-2 text-stone-700">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
