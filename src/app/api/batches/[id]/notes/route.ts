import { NextRequest, NextResponse } from 'next/server';
import { query, initDatabase, isDatabaseConfigured } from '@/lib/db';
import { getAuthenticatedUserId, resolveOwnedBatchId, sanitizeText } from '@/lib/security';
import { BatchNote } from '@/types';
import crypto from 'crypto';

const ALLOWED_NOTE_TYPES = new Set(['field', 'anomaly', 'decision', 'quality', 'tacit']);

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getAuthenticatedUserId(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    if (!id) return NextResponse.json({ error: 'Missing batch id' }, { status: 400 });

    if (!isDatabaseConfigured) {
      return NextResponse.json({ notes: [], configured: false });
    }

    await initDatabase();

    const resolvedBatchId = await resolveOwnedBatchId(id, userId);
    if (!resolvedBatchId) {
      return NextResponse.json({ error: 'Batch not found' }, { status: 404 });
    }

    const rows = await query<any>(
      `SELECT id, batch_id, user_id, note_type, note, is_confidential, created_at
       FROM batch_notes
       WHERE batch_id = $1 AND user_id = $2
       ORDER BY created_at DESC`,
      [resolvedBatchId, userId]
    );

    const notes: BatchNote[] = rows.map((r) => ({
      id: r.id,
      batch_id: r.batch_id,
      user_id: r.user_id,
      note_type: r.note_type,
      note: r.note,
      content: r.note,
      is_confidential: Boolean(r.is_confidential),
      created_at: new Date(r.created_at).toISOString(),
    }));

    return NextResponse.json({ notes }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[API /api/batches/[id]/notes GET Error]', err);
    return NextResponse.json({ error: 'Failed to fetch notes.' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id) return NextResponse.json({ error: 'Missing batch id' }, { status: 400 });

    if (!isDatabaseConfigured) {
      return NextResponse.json({ error: 'Database is not configured' }, { status: 503 });
    }

    await initDatabase();

    const userId = await getAuthenticatedUserId(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedBatchId = await resolveOwnedBatchId(id, userId);
    if (!resolvedBatchId) {
      return NextResponse.json({ error: 'Batch not found' }, { status: 404 });
    }

    const body = await req.json();
    const cleanNote = sanitizeText(body?.note, 2000);
    const noteType = ALLOWED_NOTE_TYPES.has(body?.noteType) ? body.noteType : 'field';
    if (!cleanNote) {
      return NextResponse.json({ error: 'Note text is required' }, { status: 400 });
    }

    const noteId = `note_${crypto.randomUUID()}`;
    await query(
      `INSERT INTO batch_notes (id, batch_id, user_id, note_type, note, is_confidential, created_at)
       VALUES ($1, $2, $3, $4, $5, true, CURRENT_TIMESTAMP)`,
      [noteId, resolvedBatchId, userId, noteType, cleanNote]
    );

    return NextResponse.json({
      note: {
        id: noteId,
        batch_id: resolvedBatchId,
        user_id: userId,
        note_type: noteType,
        note: cleanNote,
        content: cleanNote,
        is_confidential: true,
        created_at: new Date().toISOString(),
      },
      success: true,
    }, { status: 201 });
  } catch (err) {
    console.error('[API /api/batches/[id]/notes POST Error]', err);
    return NextResponse.json({ error: 'Failed to add note.' }, { status: 500 });
  }
}
