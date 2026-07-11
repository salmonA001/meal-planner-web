import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { MealInput } from '@/lib/types';
import { ObjectId } from 'mongodb';

async function requireAdmin(): Promise<boolean> {
  const token = await getTokenFromCookies();
  if (!token) return false;
  
  const payload = await verifyToken(token);
  if (!payload) return false;
  
  const users = await getCollection(COLLECTIONS.USERS);
  const user = await users.findOne({ id: payload.sub }, { projection: { is_admin: 1 } });
  return user?.is_admin || false;
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ mealId: string }> }
) {
  try {
    const isAdmin = await requireAdmin();
    if (!isAdmin) {
      return NextResponse.json({ detail: 'Admin only' }, { status: 403 });
    }

    const { mealId } = await params;
    const body: MealInput = await request.json();
    
    const meals = await getCollection(COLLECTIONS.MEALS);
    const doc = {
      ...body,
      keywords: body.keywords || { countries: [], cooking_methods: [], carbs: [], protein: [] },
      dietary_tags: body.dietary_tags || [],
      allergens: body.allergens || [],
      low_fat: body.low_fat || false,
    };
    
    const res = await meals.updateOne(
      { id: mealId },
      { $set: doc }
    );
    
    if (!res.matchedCount) {
      return NextResponse.json({ detail: 'Meal not found' }, { status: 404 });
    }
    
    const updated = await meals.findOne({ id: mealId }, { projection: { _id: 0 } });
    return NextResponse.json(updated);
  } catch (error) {
    console.error('Update meal error:', error);
    return NextResponse.json({ detail: 'Failed to update meal' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ mealId: string }> }
) {
  try {
    const isAdmin = await requireAdmin();
    if (!isAdmin) {
      return NextResponse.json({ detail: 'Admin only' }, { status: 403 });
    }

    const { mealId } = await params;
    const meals = await getCollection(COLLECTIONS.MEALS);
    
    const res = await meals.deleteOne({ id: mealId });
    if (!res.deletedCount) {
      return NextResponse.json({ detail: 'Meal not found' }, { status: 404 });
    }
    
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete meal error:', error);
    return NextResponse.json({ detail: 'Failed to delete meal' }, { status: 500 });
  }
}