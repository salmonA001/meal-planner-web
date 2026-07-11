import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { ShoppingList, ShoppingItem, ShoppingListInput } from '@/lib/types';
import { ObjectId } from 'mongodb';

async function getCurrentUserId(): Promise<string | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  const payload = await verifyToken(token);
  return payload?.sub || null;
}

export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const weekStart = searchParams.get('week_start');
    
    const shoppingLists = await getCollection<ShoppingList>(COLLECTIONS.SHOPPING_LISTS);
    
    if (weekStart) {
      const list = await shoppingLists.findOne({ user_id: userId, week_start: weekStart });
      return NextResponse.json(list || { week_start: weekStart, items: [] });
    }

    const lists = await shoppingLists.find({ user_id: userId }).sort({ week_start: -1 }).limit(10).toArray();
    return NextResponse.json(lists);
  } catch (error) {
    console.error('Get shopping list error:', error);
    return NextResponse.json({ detail: 'Failed to get shopping list' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body: ShoppingListInput = await request.json();
    const { week_start, items = [] } = body;
    
    if (!week_start) {
      return NextResponse.json({ detail: 'week_start is required' }, { status: 400 });
    }

    const shoppingLists = await getCollection<ShoppingList>(COLLECTIONS.SHOPPING_LISTS);
    const now = new Date().toISOString();
    
    const itemsWithIds = items.map(item => ({
      ...item,
      id: new ObjectId().toString(),
      completed: false,
      sort_order: item.sort_order || 0,
    }));

    const list: ShoppingList = {
      id: new ObjectId().toString(),
      user_id: userId,
      week_start,
      items: itemsWithIds,
      completed_items: [],
      created_at: now,
      updated_at: now,
    };

    await shoppingLists.updateOne(
      { user_id: userId, week_start },
      { $set: list },
      { upsert: true }
    );

    return NextResponse.json(list);
  } catch (error) {
    console.error('Create shopping list error:', error);
    return NextResponse.json({ detail: 'Failed to create shopping list' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { week_start, items, name, completed_items } = body;
    
    if (!week_start) {
      return NextResponse.json({ detail: 'week_start is required' }, { status: 400 });
    }

    const shoppingLists = await getCollection<ShoppingList>(COLLECTIONS.SHOPPING_LISTS);
    const now = new Date().toISOString();
    
    const update: any = { updated_at: now };
    if (items) {
      const itemsWithIds = items.map((item: any) => ({
        ...item,
        id: item.id || new ObjectId().toString(),
        completed: item.completed || false,
        sort_order: item.sort_order || 0,
      }));
      update.items = itemsWithIds;
    }
    if (name) update.name = name;
    if (completed_items) update.completed_items = completed_items;
    
    const result = await shoppingLists.updateOne(
      { user_id: userId, week_start },
      { $set: update }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ detail: 'Shopping list not found' }, { status: 404 });
    }

    const list = await shoppingLists.findOne({ user_id: userId, week_start });
    return NextResponse.json(list);
  } catch (error) {
    console.error('Update shopping list error:', error);
    return NextResponse.json({ detail: 'Failed to update shopping list' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const weekStart = searchParams.get('week_start');
    
    if (!weekStart) {
      return NextResponse.json({ detail: 'week_start is required' }, { status: 400 });
    }

    const shoppingLists = await getCollection<ShoppingList>(COLLECTIONS.SHOPPING_LISTS);
    const result = await shoppingLists.deleteOne({ user_id: userId, week_start: weekStart });
    
    if (result.deletedCount === 0) {
      return NextResponse.json({ detail: 'Shopping list not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete shopping list error:', error);
    return NextResponse.json({ detail: 'Failed to delete shopping list' }, { status: 500 });
  }
}