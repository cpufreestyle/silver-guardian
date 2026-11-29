import { eq } from "drizzle-orm";
import { db } from "../client";
import { users, type User } from "../schema/users";

export async function getUserById(id: string): Promise<User | undefined> {
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return rows[0];
}

export async function getUserByEmail(email: string): Promise<User | undefined> {
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return rows[0];
}

export async function upsertUser(data: {
  id: string;
  email?: string | null;
  name?: string | null;
  avatarUrl?: string | null;
}): Promise<User> {
  const rows = await db
    .insert(users)
    .values(data)
    .onConflictDoUpdate({
      target: users.id,
      set: {
        email: data.email ?? null,
        name: data.name ?? null,
        avatarUrl: data.avatarUrl ?? null,
        updatedAt: new Date(),
      },
    })
    .returning();
  return rows[0];
}

export async function updateUser(
  id: string,
  data: { name?: string | null; avatarUrl?: string | null }
): Promise<User | undefined> {
  if (Object.keys(data).length === 0) return getUserById(id);

  const rows = await db
    .update(users)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(users.id, id))
    .returning();
  return rows[0];
}

export async function deleteUser(id: string): Promise<boolean> {
  const rows = await db.delete(users).where(eq(users.id, id)).returning({ id: users.id });
  return rows.length > 0;
}

/**
 * 确保匿名访客在 users 表中有对应行，满足各业务表对 users.id 的外键约束。
 * 仅对 guest_ 前缀的访客 ID 生效；真实用户由 UserSyncEffect 负责入库。
 * 幂等：已存在则不改动。写入类接口在鉴权后调用一次即可。
 */
export async function ensureGuestUser(id: string): Promise<void> {
  if (!id.startsWith("guest_")) return;
  await db
    .insert(users)
    .values({ id, name: null, email: null, avatarUrl: null })
    .onConflictDoNothing({ target: users.id });
}
