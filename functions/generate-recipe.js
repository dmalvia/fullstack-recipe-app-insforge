// InsForge Edge Function: Generate recipe with AI (rate limited: 10/user/day)
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

async function handleOptions() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

module.exports = async function (request) {
  if (request.method === 'OPTIONS') return handleOptions();
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const { createClient } = await import('npm:@insforge/sdk');
  const baseUrl = Deno.env.get('INSFORGE_BASE_URL') || Deno.env.get('BASE_URL');
  const anonKey = Deno.env.get('ANON_KEY');
  if (!baseUrl) {
    return new Response(
      JSON.stringify({ error: 'Server misconfiguration', message: 'Missing INSFORGE_BASE_URL' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ error: 'Invalid JSON body', message: 'Invalid JSON body' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const authHeader = request.headers.get('Authorization');
  const userToken =
    (authHeader ? authHeader.replace('Bearer ', '') : null) || body.accessToken || null;

  const client = createClient({
    baseUrl,
    edgeFunctionToken: userToken || undefined,
    anonKey: anonKey || undefined,
  });

  const { data: userData } = await client.auth.getCurrentUser();
  if (!userData?.user?.id) {
    return new Response(
      JSON.stringify({
        error: 'Unauthorized',
        message: 'Sign in required or session expired. Please sign in again.',
      }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
  const userId = userData.user.id;

  const RATE_LIMIT = 10;
  const today = new Date().toISOString().slice(0, 10);

  const { data: usageRows } = await client.database
    .from('ai_generation_usage')
    .select('id, count')
    .eq('user_id', userId)
    .eq('usage_date', today)
    .maybeSingle();

  const currentCount = usageRows?.count ?? 0;
  if (currentCount >= RATE_LIMIT) {
    return new Response(
      JSON.stringify({
        error: 'Rate limit exceeded',
        message: `You can generate up to ${RATE_LIMIT} recipes per day. Try again tomorrow.`,
      }),
      { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const ingredientsInput = body.ingredients || '';
  const cuisine = body.cuisine || '';
  const dietary = body.dietary || '';

  const systemPrompt = `You are a recipe assistant. Respond with a single valid JSON object (no markdown, no code fence) with exactly these keys:
- title (string)
- description (string, 1-2 sentences)
- prep_time (number, minutes)
- cook_time (number, minutes)
- ingredients (array of objects with "name" and "quantity" strings)
- instructions (array of objects with "step" (number) and "text" (string))
- category (one of: breakfast, lunch, dinner, dessert)`;

  const userPrompt = `Generate a recipe using these ingredients: ${ingredientsInput}. ${cuisine ? `Cuisine: ${cuisine}.` : ''} ${dietary ? `Dietary: ${dietary}.` : ''} Return only the JSON object.`;

  let completion;
  try {
    completion = await client.ai.chat.completions.create({
      model: 'openai/gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
      maxTokens: 2000,
    });
  } catch (err) {
    const detail = err?.message || err?.toString?.() || 'Unknown error';
    return new Response(
      JSON.stringify({
        error: 'AI generation failed',
        message: 'AI generation failed',
        detail,
      }),
      { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const rawContent = completion?.choices?.[0]?.message?.content?.trim() || '';
  let recipe;
  try {
    const jsonStr = rawContent.replace(/^```\w*\n?|\n?```$/g, '').trim();
    recipe = JSON.parse(jsonStr);
  } catch {
    return new Response(
      JSON.stringify({
        error: 'Invalid AI response',
        message: 'Invalid AI response',
        detail: rawContent.slice(0, 200),
      }),
      { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  if (!recipe.title || !Array.isArray(recipe.ingredients) || !Array.isArray(recipe.instructions)) {
    return new Response(
      JSON.stringify({
        error: 'Recipe missing required fields',
        message: 'Recipe missing required fields',
      }),
      { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const category = ['breakfast', 'lunch', 'dinner', 'dessert'].includes(recipe.category)
    ? recipe.category
    : 'dinner';
  const normalized = {
    title: String(recipe.title),
    description: recipe.description ? String(recipe.description) : '',
    prep_time: Math.max(0, parseInt(recipe.prep_time, 10) || 0),
    cook_time: Math.max(0, parseInt(recipe.cook_time, 10) || 0),
    ingredients: Array.isArray(recipe.ingredients)
      ? recipe.ingredients.map((i) => ({ name: String(i.name || ''), quantity: String(i.quantity || '') }))
      : [],
    instructions: Array.isArray(recipe.instructions)
      ? recipe.instructions.map((s, i) => ({ step: i + 1, text: String(s.text || s) }))
      : [],
    category,
  };

  if (usageRows?.id) {
    await client.database
      .from('ai_generation_usage')
      .update({ count: currentCount + 1 })
      .eq('id', usageRows.id);
  } else {
    await client.database.from('ai_generation_usage').insert([
      { user_id: userId, usage_date: today, count: 1 },
    ]);
  }

  return new Response(
    JSON.stringify({
      success: true,
      recipe: normalized,
      usage: { used: currentCount + 1, limit: RATE_LIMIT },
    }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
};
