import { NextRequest, NextResponse } from 'next/server';
import { query, initDatabase, verifyPassword, createSessionToken, isDatabaseConfigured } from '@/lib/db';
import { checkRateLimit, getClientIp, isValidEmail } from '@/lib/security';
import { cookies } from 'next/headers';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`login:${ip}`, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !isValidEmail(email) || !password) {
      return NextResponse.json({ error: 'Valid email and password are required.' }, { status: 400 });
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json(
        { error: 'Database service is unavailable.' },
        { status: 503 }
      );
    }

    await initDatabase();

    const users = await query<{
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      preferred_language: string;
      role: string;
      phone: string;
    }>('SELECT id, email, password_hash, full_name, preferred_language, role, phone FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [email]);

    if (users.length === 0) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const userRecord = users[0];
    const isMatch = verifyPassword(password, userRecord.password_hash);
    if (!isMatch) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const token = createSessionToken(userRecord.id);
    const cookieStore = await cookies();
    cookieStore.set('uzhavar_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 3600,
    });

    const user = {
      id: userRecord.id,
      email: userRecord.email,
      fullName: userRecord.full_name,
      preferredLanguage: userRecord.preferred_language as 'en' | 'ta',
      role: userRecord.role as 'farmer' | 'trader' | 'fpo_admin' | 'inspector',
      phone: userRecord.phone || '',
    };

    return NextResponse.json({ user, success: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[API /api/auth/login Error]', err);
    return NextResponse.json({ error: 'Authentication failed.' }, { status: 500 });
  }
}
