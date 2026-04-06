import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getScanById } from '@/lib/db';

export async function GET(
  _req: Request,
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

  // Doctors can only view their own scans (admins can view all)
  if (session.role !== 'admin' && scan.user_id !== session.sub) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return NextResponse.json({ scan });
}
