import { NextRequest, NextResponse } from 'next/server';
import { exportSyncPackageData, processIncomingSyncEvents, markSyncEventsProcessed } from '@/lib/sync-service';

// Descargar paquete de sincronización diferida
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const targetBranch = searchParams.get('targetBranch') || undefined;
    const pkg = await exportSyncPackageData(targetBranch);

    return new NextResponse(JSON.stringify(pkg, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="diferacsa-sync-${pkg.originBranch}-${new Date().toISOString().split('T')[0]}.json"`,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// Cargar / Importar paquete de sincronización diferida (ej. desde archivo USB)
export async function POST(request: NextRequest) {
  try {
    const pkg = await request.json();

    if (!pkg.events || !Array.isArray(pkg.events)) {
      return NextResponse.json({ error: 'Formato de paquete de sincronización inválido' }, { status: 400 });
    }

    const originBranch = pkg.originBranch || 'PAQUETE-OFFLINE';
    const result = await processIncomingSyncEvents(pkg.events, originBranch);

    return NextResponse.json({
      success: true,
      originBranch,
      totalEvents: pkg.events.length,
      processed: result.processed,
      errors: result.errors,
      details: result.details,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
