import { type NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return NextResponse.json({ authenticated: false, user: null, permissions: [] });
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: session.userId,
        username: session.username,
        name: session.name,
        email: session.email,
        role: session.role,
        branchId: session.branchId,
        branchName: session.branchName,
        branchScope: session.branchScope,
        isActive: true,
      },
      permissions: session.permissions,
    });
  } catch (error) {
    console.error('Error in GET /api/auth/session:', error);
    return NextResponse.json(
      { authenticated: false, user: null, permissions: [] },
      { status: 500 },
    );
  }
}
