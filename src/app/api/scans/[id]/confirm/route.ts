import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getScanById, confirmScan } from '@/lib/db';

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  const scan = await getScanById(params.id);
  if (!scan) {
    return NextResponse.json({ error: 'Scan not found' }, { status: 404 });
  }

  if (session.role !== 'admin' && scan.user_id !== session.sub) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { action, reason } = (await req.json()) as {
    action: 'confirm' | 'override';
    reason?: string;
  };

  if (!['confirm', 'override'].includes(action)) {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  }

  await confirmScan(params.id, action === 'confirm', reason);

  return NextResponse.json({ success: true, action });
}
