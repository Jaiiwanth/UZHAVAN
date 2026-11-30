import { NextRequest, NextResponse } from 'next/server';
import { query, initDatabase, hashPassword, createSessionToken } from '@/lib/db';
import { checkRateLimit, getClientIp, isValidEmail, sanitizeText } from '@/lib/security';
import { cookies } from 'next/headers';
import crypto from 'crypto';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`signup:${ip}`, 5, 60 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many registration attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const fullName = sanitizeText(body?.fullName, 120);
    const preferredLanguage = body?.preferredLanguage === 'ta' ? 'ta' : 'en';

    if (!email || !isValidEmail(email) || !password) {
      return NextResponse.json({ error: 'Valid email and password are required.' }, { status: 400 });
    }

    if (password.length < 8 || password.length > 128) {
      return NextResponse.json({ error: 'Password must be between 8 and 128 characters.' }, { status: 400 });
    }

    await initDatabase();

    const existing = await query('SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [email]);
    if (existing.length > 0) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    const userId = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    const displayName = fullName || email.split('@')[0].slice(0, 60);

    await query(
      `INSERT INTO users (id, email, password_hash, full_name, preferred_language, role, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [userId, email, passwordHash, displayName, preferredLanguage, 'farmer']
    );

    const token = createSessionToken(userId);
    const cookieStore = await cookies();
    cookieStore.set('uzhavar_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 3600,
    });

    const user = {
      id: userId,
      email,
      fullName: displayName,
      preferredLanguage: preferredLanguage as 'en' | 'ta',
      role: 'farmer' as const,
      phone: '',
    };

    return NextResponse.json({ user, success: true }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[API /api/auth/signup Error]', err);
    return NextResponse.json({ error: 'Registration failed.' }, { status: 500 });
  }
}
