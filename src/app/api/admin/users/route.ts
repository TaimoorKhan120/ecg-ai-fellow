import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { getSession } from '@/lib/auth';
import { getAllUsers, createUser } from '@/lib/db';

async function requireAdmin() {
  const session = await getSession();
  if (!session || session.role !== 'admin') return null;
  return session;
}

export async function GET() {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const users = await getAllUsers();
  // Never expose pin hashes
  const safe = users.map(({ pin_hash: _ph, ...u }) => u);
  return NextResponse.json({ users: safe });
}

export async function POST(req: Request) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  let body: { name: string; email: string; pin: string; role?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { name, email, pin, role = 'doctor' } = body;
  if (!name || !email || !pin) {
    return NextResponse.json({ error: 'name, email and pin are required' }, { status: 400 });
  }
  if (pin.length < 4) {
    return NextResponse.json({ error: 'PIN must be at least 4 digits' }, { status: 400 });
  }
  if (!['doctor', 'admin'].includes(role)) {
    return NextResponse.json({ error: 'role must be doctor or admin' }, { status: 400 });
  }

  try {
    const pinHash = await bcrypt.hash(pin, 10);
    const id = randomUUID();
    await createUser(id, name, email, pinHash, role);
    return NextResponse.json({ success: true, id });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('UNIQUE')) {
      return NextResponse.json({ error: 'Email already exists' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  }
}
