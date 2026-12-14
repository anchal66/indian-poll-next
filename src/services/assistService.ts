// Client for /api/assist (similar polls + category/tag suggestions while creating a poll).
import type { User } from 'firebase/auth';
import type { AssistResponse } from '../pages/api/assist';

export type { AssistResponse };

export async function requestAssist(
  user: User,
  input: { title: string; description: string; options: string[] },
  signal?: AbortSignal,
): Promise<AssistResponse | null> {
  const token = await user.getIdToken();
  const res = await fetch('/api/assist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
    signal,
  });
  if (!res.ok) return null;
  return res.json();
}
