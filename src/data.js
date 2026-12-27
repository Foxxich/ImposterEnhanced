// Całe dane: Supabase, a bez kluczy (tylko `npm run dev`) localStorage.
import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const db = url && key ? createClient(url, key) : null;
export const isLocal = !db && import.meta.env.DEV;

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const email = (u) => `${u.trim().toLowerCase()}@imposter.local`;
const localUsers = () => read("imp_users", [{ id: "admin", username: "admin", password: "admin", role: "admin" }]);
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const toUser = (u) => ({ id: u.id, username: u.email.split("@")[0], role: u.app_metadata?.role || "player" });

async function adminCall(body) {
  const { data, error } = await db.functions.invoke("admin-create-user", { body });
  if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error || error.message);
  return data;
}

export const api = {
  async current() {
    if (isLocal) return read("imp_session", null);
    const { data } = await db.auth.getSession();
    return data.session ? toUser(data.session.user) : null;
  },
  async login(username, password) {
    if (isLocal) {
      const u = localUsers().find((x) => x.username === username.trim().toLowerCase() && x.password === password);
      if (!u) throw new Error("Zły login lub hasło.");
      const user = { id: u.id, username: u.username, role: u.role };
      write("imp_session", user);
      return user;
    }
    const { data, error } = await db.auth.signInWithPassword({ email: email(username), password });
    if (error) throw new Error("Nie udało się zalogować. Sprawdź login i hasło.");
    return toUser(data.user);
  },
  async logout() { if (isLocal) localStorage.removeItem("imp_session"); else await db.auth.signOut(); },
  async users() {
    if (isLocal) return localUsers();
    return ok(await db.from("profiles").select("id, username, role").order("username"));
  },
  async addUser(username, password) {
    if (!isLocal) return adminCall({ action: "create", username, password });
    const all = localUsers();
    if (all.some((u) => u.username === username)) throw new Error("Taki użytkownik już istnieje.");
    write("imp_users", [...all, { id: String(Date.now()), username, password, role: "player" }]);
  },
  async removeUser(id) {
    if (!isLocal) return adminCall({ action: "delete", id });
    write("imp_users", localUsers().filter((u) => u.id !== id));
  },
  async words() {
    if (isLocal) return read("imp_words", []);
    const all = [];
    for (let from = 0; ; from += 1000) { // Supabase oddaje domyślnie maks. 1000 wierszy
      const page = ok(await db.from("words").select("id, word, category, created_by").order("id").range(from, from + 999));
      all.push(...page);
      if (page.length < 1000) return all;
    }
  },
  async addWords(words, category, userId) {
    if (isLocal) return write("imp_words", [...read("imp_words", []),
      ...words.map((word) => ({ id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, word, category, created_by: userId }))]);
    ok(await db.from("words").insert(words.map((word) => ({ word, category })))); // wszystko albo nic
  },
  async addWord(word, category, userId) { return this.addWords([word], category, userId); },
  async removeWord(id) {
    if (isLocal) return write("imp_words", read("imp_words", []).filter((w) => w.id !== id));
    ok(await db.from("words").delete().eq("id", id));
  },
};
