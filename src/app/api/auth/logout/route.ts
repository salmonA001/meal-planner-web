import { NextRequest, NextResponse } from 'next/server';
import { clearTokenCookie } from '@/lib/auth/jwt';

export async function POST(request: NextRequest) {
  try {
    await clearTokenCookie();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Logout error:', error);
    return NextResponse.json({ detail: 'Logout failed' }, { status: 500 });
  }
}