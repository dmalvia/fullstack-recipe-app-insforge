# Recipe Book

A recipe app built with **Next.js** and **InsForge** (BaaS): browse recipes, save favorites, create your own, and generate recipes with AI from ingredients you have.

## Features

- **Recipes**: Title, description, prep/cook time, ingredients (JSON), instructions (JSON), category (breakfast, lunch, dinner, dessert), optional image
- **Search** by title and filter by category
- **User accounts** (InsForge auth): sign in/up to save and create recipes
- **Favorites**: Save and view favorite recipes
- **My Recipes**: View and manage recipes you created
- **AI recipe generation**: “Generate with AI” on the create page — enter ingredients on hand, optional cuisine and dietary restrictions; edit the result and save (rate limited: 10 per user per day)
- **Real-time**: Recipe list updates when recipes are added/updated/deleted
- **Storage**: One image per recipe in the `recipe-images` bucket

## Tech stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 3.4
- **Backend**: InsForge (PostgreSQL, PostgREST, Auth, Storage, AI, Edge Functions, Realtime)

## Setup

1. **Environment**

   Copy `.env` (or use the existing one) and ensure:

   - `NEXT_PUBLIC_INSFORGE_BASE_URL` – your InsForge backend URL  
   - `NEXT_PUBLIC_INSFORGE_ANON_KEY` – anon key from InsForge (e.g. from backend metadata / dashboard)

2. **Install and run**

   ```bash
   npm install
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

3. **Backend (already configured via InsForge MCP)**

   - **Tables**: `recipes`, `favorites`, `ai_generation_usage` with RLS
   - **Storage**: `recipe-images` bucket (public)
   - **Edge function**: `generate-recipe` (AI + rate limiting)
   - **Realtime**: Channel `recipes` and trigger on `recipes` table changes
   - **Seed data**: 12 sample recipes (e.g. Classic Pancakes, Spaghetti Carbonara, Chicken Stir Fry, etc.)

## API

- **POST /api/ai/generate-recipe** (authenticated): body `{ ingredients, cuisine?, dietary? }` — returns generated recipe and usage info; rate limit 10/user/day.

## Project structure

```
src/
├── app/
│   ├── api/
│   │   ├── auth/route.ts      # InsForge auth cookie sync
│   │   └── ai/generate-recipe/route.ts
│   ├── recipes/
│   │   ├── page.tsx           # List, search, category filter, realtime
│   │   ├── [id]/page.tsx      # Detail + favorite toggle
│   │   ├── [id]/edit/page.tsx
│   │   ├── my/page.tsx
│   │   ├── favorites/page.tsx
│   │   └── new/page.tsx       # Create + AI generate + image upload
│   ├── layout.tsx
│   ├── page.tsx
│   └── providers.tsx
├── lib/insforge.ts            # InsForge client and types
└── middleware.ts              # Auth and public routes
functions/
└── generate-recipe.js         # Edge function: AI + rate limit
```

## Scripts

- `npm run dev` – development server  
- `npm run build` – production build  
- `npm run start` – production server  
- `npm run lint` – lint
