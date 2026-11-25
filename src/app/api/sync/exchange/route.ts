import { NextRequest, NextResponse } from 'next/server';
import {
  processIncomingSyncEvents,
  markSyncEventsProcessed,
  getPendingSyncEvents,
  getLocalBranchCode,
} from '@/lib/sync-service';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { originBranch, events, acknowledgedIds } = body;

    const remoteBranch = originBranch || 'SUCURSAL-REMOTA';
    let processedResult = { processed: 0, errors: 0, details: [] as string[] };

    // 1. Marcar como sincronizados los eventos locales que el cliente confirma haber recibido
    if (Array.isArray(acknowledgedIds) && acknowledgedIds.length > 0) {
      await markSyncEventsProcessed(acknowledgedIds);
    }

    // 2. Procesar eventos entrantes enviados por la otra sucursal
    if (Array.isArray(events) && events.length > 0) {
      processedResult = await processIncomingSyncEvents(events, remoteBranch);
    }

    // 3. Obtener eventos locales pendientes para responder a la otra sucursal
    const outgoingEvents = await getPendingSyncEvents(100);

    return NextResponse.json({
      success: true,
      localBranch: getLocalBranchCode(),
      received: {
        total: (events || []).length,
        processed: processedResult.processed,
        errors: processedResult.errors,
        details: processedResult.details,
      },
      outgoingEvents,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Error durante el intercambio de sincronización', message: error.message },
      { status: 500 }
    );
  }
}
