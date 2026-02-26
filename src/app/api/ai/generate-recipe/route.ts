import { NextResponse } from 'next/server';
import { auth } from '@insforge/nextjs/server';
import { createClient } from '@insforge/sdk';

const RATE_LIMIT = 10;

const SYSTEM_PROMPT = `You are a recipe assistant. Respond with a single valid JSON object (no markdown, no code fence) with exactly these keys:
- title (string)
- description (string, 1-2 sentences)
- prep_time (number, minutes)
- cook_time (number, minutes)
- ingredients (array of objects with "name" and "quantity" strings)
- instructions (array of objects with "step" (number) and "text" (string))
- category (one of: breakfast, lunch, dinner, dessert)`;

export async function POST(request: Request) {
  try {
    const { token, userId } = await auth();
    if (!token || !userId) {
      return NextResponse.json(
        { error: 'Sign in required', message: 'Sign in to generate recipes.' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const ingredients =
      typeof body.ingredients === 'string' ? body.ingredients : (body.ingredients || []).join(', ');
    const cuisine = body.cuisine || '';
    const dietary = body.dietary || '';

    const baseUrl = process.env.NEXT_PUBLIC_INSFORGE_BASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY;
    if (!baseUrl) {
      return NextResponse.json(
        { error: 'Server misconfiguration: missing INSFORGE base URL' },
        { status: 500 }
      );
    }

    const client = createClient({
      baseUrl,
      edgeFunctionToken: token,
      anonKey: anonKey || undefined,
    });

    const today = new Date().toISOString().slice(0, 10);
    const { data: usageRows } = await client.database
      .from('ai_generation_usage')
      .select('id, count')
      .eq('user_id', userId)
      .eq('usage_date', today)
      .maybeSingle();

    const currentCount = (usageRows as { id: string; count: number } | null)?.count ?? 0;
    if (currentCount >= RATE_LIMIT) {
      return NextResponse.json(
        {
          error: 'Rate limit exceeded',
          message: `You can generate up to ${RATE_LIMIT} recipes per day. Try again tomorrow.`,
        },
        { status: 429 }
      );
    }

    const userPrompt = `Generate a recipe using these ingredients: ${ingredients}. ${cuisine ? `Cuisine: ${cuisine}.` : ''} ${dietary ? `Dietary: ${dietary}.` : ''} Return only the JSON object.`;

    let completion;
    try {
      completion = await client.ai.chat.completions.create({
        model: 'openai/gpt-4o-mini',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        maxTokens: 2000,
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Unknown error';
      return NextResponse.json(
        { error: 'AI generation failed', message: 'AI generation failed', detail },
        { status: 502 }
      );
    }

    const rawContent = completion?.choices?.[0]?.message?.content?.trim() || '';
    let recipe: Record<string, unknown>;
    try {
      const jsonStr = rawContent.replace(/^```\w*\n?|\n?```$/g, '').trim();
      recipe = JSON.parse(jsonStr) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        {
          error: 'Invalid AI response',
          message: 'Invalid AI response',
          detail: rawContent.slice(0, 200),
        },
        { status: 502 }
      );
    }

    if (
      !recipe.title ||
      !Array.isArray(recipe.ingredients) ||
      !Array.isArray(recipe.instructions)
    ) {
      return NextResponse.json(
        { error: 'Recipe missing required fields', message: 'Recipe missing required fields' },
        { status: 502 }
      );
    }

    const category = ['breakfast', 'lunch', 'dinner', 'dessert'].includes(
      String(recipe.category)
    )
      ? (recipe.category as 'breakfast' | 'lunch' | 'dinner' | 'dessert')
      : 'dinner';
    const normalized = {
      title: String(recipe.title),
      description: recipe.description ? String(recipe.description) : '',
      prep_time: Math.max(0, parseInt(String(recipe.prep_time), 10) || 0),
      cook_time: Math.max(0, parseInt(String(recipe.cook_time), 10) || 0),
      ingredients: Array.isArray(recipe.ingredients)
        ? (recipe.ingredients as { name?: string; quantity?: string }[]).map((i) => ({
            name: String(i?.name ?? ''),
            quantity: String(i?.quantity ?? ''),
          }))
        : [],
      instructions: Array.isArray(recipe.instructions)
        ? (recipe.instructions as { step?: number; text?: string }[]).map((s, i) => ({
            step: i + 1,
            text: String(s?.text ?? s ?? ''),
          }))
        : [],
      category,
    };

    const usageRow = usageRows as { id: string; count: number } | null;
    if (usageRow?.id) {
      await client.database
        .from('ai_generation_usage')
        .update({ count: currentCount + 1 })
        .eq('id', usageRow.id);
    } else {
      await client.database.from('ai_generation_usage').insert([
        { user_id: userId, usage_date: today, count: 1 },
      ]);
    }

    return NextResponse.json({
      success: true,
      recipe: normalized,
      usage: { used: currentCount + 1, limit: RATE_LIMIT },
    });
  } catch (err) {
    console.error('generate-recipe API error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
