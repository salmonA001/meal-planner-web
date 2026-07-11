import { NextResponse } from 'next/server';
import { DEFAULT_KEYWORDS } from '@/lib/constants';

export async function GET() {
  return NextResponse.json(DEFAULT_KEYWORDS);
}