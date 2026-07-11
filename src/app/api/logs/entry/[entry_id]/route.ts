import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { ObjectId } from 'mongodb';

async function getCurrentUserId(): Promise<string | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  
  const payload = await verifyToken(token);
  if (!payload) return null;
  
  return payload.sub;
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ entry_id: string }> }
) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { entry_id } = await params;
    const today = new Date().toISOString().split('T')[0];
    
    const res = await getCollection(COLLECTIONS.LOGS).updateOne(
      { user_id: userId, date: today },
      { $pull: { entries: { entry_id } } }
    );

    if (!res.modifiedCount) {
      return NextResponse.json({ detail: 'Entry not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete entry error:', error);
    return NextResponse.json({ detail: 'Failed to delete entry' }, { status: 500 });
  }
}