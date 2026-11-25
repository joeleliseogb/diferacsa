import { NextResponse } from 'next/server';
import { getSyncSystemStatus } from '@/lib/sync-service';

export async function GET() {
  try {
    const status = await getSyncSystemStatus();
    return NextResponse.json(status);
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Error al consultar estado de sincronización', message: error.message },
      { status: 500 }
    );
  }
}
