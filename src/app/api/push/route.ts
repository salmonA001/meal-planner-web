import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { ObjectId } from 'mongodb';

async function getCurrentUserId(): Promise<string | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  const payload = await verifyToken(token);
  return payload?.sub || null;
}

// Save push subscription
export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { endpoint, keys } = body; // keys: { p256dh, auth }

    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return NextResponse.json({ detail: 'endpoint and keys (p256dh, auth) required' }, { status: 400 });
    }

    const subscriptions = await getCollection(COLLECTIONS.PUSH_SUBSCRIPTIONS);
    
    // Check if already exists
    const existing = await subscriptions.findOne({ endpoint });
    if (existing) {
      // Update user_id if different
      if (existing.user_id !== userId) {
        await subscriptions.updateOne({ endpoint }, { $set: { user_id: userId } });
      }
      return NextResponse.json({ ok: true, existing: true });
    }

    await subscriptions.insertOne({
      id: new ObjectId().toString(),
      user_id: userId,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      created_at: new Date().toISOString(),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Save push subscription error:', error);
    return NextResponse.json({ detail: 'Failed to save subscription' }, { status: 500 });
  }
}

// Get VAPID public key
export async function GET(request: NextRequest) {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  if (!publicKey) {
    return NextResponse.json({ detail: 'Push notifications not configured' }, { status: 503 });
  }
  return NextResponse.json({ public_key: publicKey });
}

// Delete subscription
export async function DELETE(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const endpoint = searchParams.get('endpoint');

    if (!endpoint) {
      return NextResponse.json({ detail: 'endpoint required' }, { status: 400 });
    }

    const subscriptions = await getCollection(COLLECTIONS.PUSH_SUBSCRIPTIONS);
    const result = await subscriptions.deleteOne({ endpoint, user_id: userId });

    if (result.deletedCount === 0) {
      return NextResponse.json({ detail: 'Subscription not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete push subscription error:', error);
    return NextResponse.json({ detail: 'Failed to delete subscription' }, { status: 500 });
  }
}