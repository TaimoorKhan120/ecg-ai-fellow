import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { deleteUser, updateUserRole, getUserById } from '@/lib/db';

async function requireAdmin() {
  const session = await getSession();
  if (!session || session.role !== 'admin') return null;
  return session;
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  if (params.id === session.sub) {
    return NextResponse.json({ error: 'Cannot delete your own account' }, { status: 400 });
  }

  const user = await getUserById(params.id);
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  await deleteUser(params.id);
  return NextResponse.json({ success: true });
}

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { role } = await req.json();
  if (!['doctor', 'admin'].includes(role)) {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
  }

  await updateUserRole(params.id, role);
  return NextResponse.json({ success: true });
}
