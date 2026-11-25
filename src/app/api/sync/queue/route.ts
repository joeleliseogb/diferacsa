import { NextRequest, NextResponse } from 'next/server';
import { enqueueSync, getPendingSyncEvents } from '@/lib/sync-service';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '100', 10);
    const events = await getPendingSyncEvents(limit);
    return NextResponse.json({ total: events.length, events });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { entityType, action, entityId, payload, originBranch } = body;

    if (!entityType || !action || !entityId || !payload) {
      return NextResponse.json(
        { error: 'Faltan campos obligatorios (entityType, action, entityId, payload)' },
        { status: 400 }
      );
    }

    const eventId = await enqueueSync(entityType, action, entityId, payload, originBranch);
    return NextResponse.json({ success: true, eventId });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
