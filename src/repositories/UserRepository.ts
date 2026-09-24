import { delay, getDb, mutate, uid } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import type { ID, User } from "@/types";
import type { UserRepository } from "./types";

export class MockUserRepository implements UserRepository {
  async getUsers(): Promise<User[]> {
    return [...getDb().users];
  }

  async getUser(id: ID): Promise<User | undefined> {
    return getDb().users.find((u) => u.id === id);
  }

  async createUser(data: Omit<User, "id">): Promise<ID> {
    await delay();
    const id = uid("usr");
    mutate((db) => {
      db.users.push({ ...data, id });
    });
    return id;
  }

  async updateUser(id: ID, data: Partial<User>): Promise<void> {
    await delay();
    mutate((db) => {
      const idx = db.users.findIndex((u) => u.id === id);
      if (idx >= 0) db.users[idx] = { ...db.users[idx], ...data };
    });
  }
}

export class SupabaseUserRepository implements UserRepository {
  async getUsers(): Promise<User[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("users").select("*");
    if (error) throw error;
    return (data as User[]) ?? [];
  }

  async getUser(id: ID): Promise<User | undefined> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("users").select("*").eq("id", id).single();
    if (error) return undefined;
    return data as User;
  }

  async createUser(data: Omit<User, "id">): Promise<ID> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: created, error } = await (supabase.from as any)("users")
      .insert(data)
      .select("id")
      .single();
    if (error) throw error;
    return created.id;
  }

  async updateUser(id: ID, data: Partial<User>): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase.from as any)("users").update(data).eq("id", id);
    if (error) throw error;
  }
}
