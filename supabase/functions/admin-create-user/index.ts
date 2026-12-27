import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// W ustawieniach funkcji wyłącz "Verify JWT": sesję sprawdzamy poniżej.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const secret = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")!)["default"];
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, secret);
    const token = req.headers.get("Authorization")?.replace("Bearer ", "");
    if (!token) return json({ error: "Brak autoryzacji." }, 401);
    const { data: { user } } = await admin.auth.getUser(token);
    if (user?.app_metadata?.role !== "admin") return json({ error: "Brak uprawnień." }, 403);

    const { action, username, password, id } = await req.json();
    if (action === "delete") {
      if (id === user.id) return json({ error: "Nie możesz usunąć siebie." }, 400);
      const { error } = await admin.auth.admin.deleteUser(id);
      return error ? json({ error: error.message }, 400) : json({ ok: true });
    }
    if (!/^[a-z0-9._-]{3,20}$/.test(username ?? "") || (password?.length ?? 0) < 6)
      return json({ error: "Nieprawidłowy login lub za krótkie hasło." }, 400);
    const { data, error } = await admin.auth.admin.createUser({
      email: `${username}@imposter.local`, password, email_confirm: true,
      app_metadata: { role: "player" },
    });
    if (error) return json({ error: error.message }, 400);
    const { error: profileError } = await admin.from("profiles").insert({ id: data.user.id, username, role: "player" });
    if (profileError) return json({ error: profileError.message }, 500);
    return json({ ok: true });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Błąd serwera." }, 500);
  }
});
