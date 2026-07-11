import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { ObjectId } from 'mongodb';
import { KEYWORD_GROUPS } from '@/lib/constants';

const SPOONACULAR_API_KEY = process.env.SPOONACULAR_API_KEY || '';
const SPOONACULAR_API_URL = 'https://api.spoonacular.com/recipes/complexSearch';

async function requireAdmin(): Promise<boolean> {
  const token = await getTokenFromCookies();
  if (!token) return false;
  
  const payload = await verifyToken(token);
  if (!payload) return false;
  
  const users = await getCollection(COLLECTIONS.USERS);
  const user = await users.findOne({ id: payload.sub }, { projection: { is_admin: 1 } });
  return user?.is_admin || false;
}

export async function GET(request: NextRequest) {
  try {
    const isAdmin = await requireAdmin();
    if (!isAdmin) {
      return NextResponse.json({ detail: 'Admin only' }, { status: 403 });
    }

    if (!SPOONACULAR_API_KEY) {
      return NextResponse.json({ detail: 'SPOONACULAR_API_KEY not configured' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get('query') || 'thai';
    const number = Math.min(parseInt(searchParams.get('number') || '10'), 25);

    const response = await fetch(
      `${SPOONACULAR_API_URL}?apiKey=${SPOONACULAR_API_KEY}&query=${encodeURIComponent(query)}&number=${number}&addRecipeNutrition=true&addRecipeInformation=true`
    );

    if (!response.ok) {
      const error = await response.text();
      return NextResponse.json({ detail: `Spoonacular error: ${error.slice(0, 200)}` }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Spoonacular search error:', error);
    return NextResponse.json({ detail: 'Failed to search recipes' }, { status: 500 });
  }
}