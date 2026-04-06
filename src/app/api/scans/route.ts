import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getScansByUser, getAllScans } from '@/lib/db';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  const scans = session.role === 'admin'
    ? await getAllScans(100)
    : await getScansByUser(session.sub, 50);

  return NextResponse.json({ scans });
}
