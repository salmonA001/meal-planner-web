import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { MealInput } from '@/lib/types';
import { ObjectId } from 'mongodb';

async function requireAdmin(): Promise<{ is_admin: boolean } | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  
  const payload = await verifyToken(token);
  if (!payload || !payload.is_admin) return null;
  
  return { is_admin: true };
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ meal_id: string }> }
) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ detail: 'Admin only' }, { status: 403 });
    }

    const { meal_id } = await params;
    const body: MealInput = await request.json();

    const meals = await getCollection(COLLECTIONS.MEALS);
    const res = await meals.updateOne(
      { id: meal_id },
      { $set: body }
    );

    if (!res.matchedCount) {
      return NextResponse.json({ detail: 'Meal not found' }, { status: 404 });
    }

    const updated = await meals.findOne({ id: meal_id }, { projection: { _id: 0 } });
    return NextResponse.json(updated);
  } catch (error) {
    console.error('Update meal error:', error);
    return NextResponse.json({ detail: 'Failed to update meal' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ meal_id: string }> }
) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ detail: 'Admin only' }, { status: 403 });
    }

    const { meal_id } = await params;
    const meals = await getCollection(COLLECTIONS.MEALS);
    const res = await meals.deleteOne({ id: meal_id });

    if (!res.deletedCount) {
      return NextResponse.json({ detail: 'Meal not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete meal error:', error);
    return NextResponse.json({ detail: 'Failed to delete meal' }, { status: 500 });
  }
}