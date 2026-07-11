import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { ObjectId } from 'mongodb';
import { KEYWORD_GROUPS } from '@/lib/constants';

async function requireAdmin(): Promise<boolean> {
  const token = await getTokenFromCookies();
  if (!token) return false;
  
  const payload = await verifyToken(token);
  if (!payload) return false;
  
  const users = await getCollection(COLLECTIONS.USERS);
  const user = await users.findOne({ id: payload.sub }, { projection: { is_admin: 1 } });
  return user?.is_admin || false;
}

function extractCuisines(cuisines: string[] = []): string[] {
  return cuisines
    .map(c => c.toLowerCase())
    .filter(c => KEYWORD_GROUPS.countries.includes(c as any));
}

function extractDiets(diets: string[] = [], recipe: any): string[] {
  const tags = [...diets];
  if (recipe.vegetarian) tags.push('vegetarian');
  if (recipe.vegan) tags.push('vegan');
  if (recipe.glutenFree) tags.push('gluten-free');
  if (recipe.dairyFree) tags.push('dairy-free');
  return tags.map(t => t.toLowerCase());
}

function extractNutrients(nutrients: any[] = []): Record<string, number> {
  const result: Record<string, number> = {};
  for (const n of nutrients) {
    result[n.name.toLowerCase()] = n.amount;
  }
  return result;
}

export async function POST(request: NextRequest) {
  try {
    const isAdmin = await requireAdmin();
    if (!isAdmin) {
      return NextResponse.json({ detail: 'Admin only' }, { status: 403 });
    }

    const body = await request.json();
    const results = body.results || [];
    
    if (!results.length) {
      return NextResponse.json({ inserted: 0 });
    }

    const meals = await getCollection(COLLECTIONS.MEALS);
    let inserted = 0;

    for (const recipe of results) {
      const nutrients = extractNutrients(recipe.nutrition?.nutrients || []);
      const cuisines = extractCuisines(recipe.cuisines);
      const diets = extractDiets(recipe.diets, recipe);
      
      const dietaryTags: string[] = [];
      if (diets.includes('vegetarian')) dietaryTags.push('vegetarian');
      if (diets.includes('vegan')) dietaryTags.push('vegan');
      if (diets.includes('gluten-free')) dietaryTags.push('gluten-free');
      if (diets.includes('dairy-free')) dietaryTags.push('dairy-free');

      const mealDoc = {
        id: new ObjectId().toString(),
        name: recipe.title,
        description: recipe.summary?.replace(/<\/?[^>]+(>|$)/g, '').slice(0, 300) || '',
        image_url: recipe.image || '',
        calories: Math.round(nutrients.calories || 400),
        fat_g: Math.round(nutrients.fat || 0),
        protein_g: Math.round(nutrients.protein || 0),
        carbs_g: Math.round(nutrients.carbohydrates || 0),
        keywords: {
          countries: cuisines,
          cooking_methods: [],
          carbs: [],
          protein: [],
        },
        dietary_tags: dietaryTags,
        allergens: [],
        low_fat: (nutrients.fat || 0) < 15,
      };

      await meals.insertOne(mealDoc);
      inserted++;
    }

    return NextResponse.json({ inserted });
  } catch (error) {
    console.error('Spoonacular import error:', error);
    return NextResponse.json({ detail: 'Failed to import meals' }, { status: 500 });
  }
}