import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { Meal, MealInput, RandomMealInput, KeywordsResponse } from '@/lib/types';
import { mealMatchesUser, mealMatchesKeywords, DEFAULT_KEYWORDS } from '@/lib/constants';
import { ObjectId } from 'mongodb';

async function getCurrentUser(): Promise<{ id: string; profile: any; is_admin: boolean } | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  
  const payload = await verifyToken(token);
  if (!payload) return null;
  
  const users = await getCollection(COLLECTIONS.USERS);
  const user = await users.findOne({ id: payload.sub }, { projection: { profile: 1, is_admin: 1 } });
  if (!user) return null;
  
  return { id: user.id, profile: user.profile, is_admin: user.is_admin || false };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q');
    
    const meals = await getCollection(COLLECTIONS.MEALS);
    const query: any = {};
    if (q) {
      query.name = { $regex: q, $options: 'i' };
    }
    
    const docs = await meals.find(query, { projection: { _id: 0 } }).limit(500).toArray();
    return NextResponse.json(docs);
  } catch (error) {
    console.error('List meals error:', error);
    return NextResponse.json({ detail: 'Failed to list meals' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.is_admin) {
      return NextResponse.json({ detail: 'Admin only' }, { status: 403 });
    }

    const body: MealInput = await request.json();
    
    if (!body.name || !body.calories) {
      return NextResponse.json({ detail: 'Name and calories required' }, { status: 400 });
    }

    const mealId = new ObjectId().toString();
    const mealDoc: Meal = {
      id: mealId,
      name: body.name,
      description: body.description || '',
      image_url: body.image_url || '',
      calories: body.calories,
      fat_g: body.fat_g || 0,
      protein_g: body.protein_g || 0,
      carbs_g: body.carbs_g || 0,
      keywords: body.keywords || { countries: [], cooking_methods: [], carbs: [], protein: [] },
      dietary_tags: body.dietary_tags || [],
      allergens: body.allergens || [],
      low_fat: body.low_fat || false,
    };

    await getCollection(COLLECTIONS.MEALS).insertOne(mealDoc);
    return NextResponse.json(mealDoc);
  } catch (error) {
    console.error('Create meal error:', error);
    return NextResponse.json({ detail: 'Failed to create meal' }, { status: 500 });
  }
}