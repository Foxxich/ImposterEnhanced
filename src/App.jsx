import { useEffect, useState } from "react";
import { api, db, isLocal } from "./data";

const WORDS = {
  Jedzenie: ["Pierogi", "Pizza", "Sushi", "Bigos", "Naleśniki", "Żurek", "Lody"],
  Miejsca: ["Plaża", "Lotnisko", "Szkoła", "Kino", "Góry", "Biblioteka"],
  Przedmioty: ["Telefon", "Parasol", "Rower", "Gitara", "Lustro", "Walizka"],
  Zwierzęta: ["Pingwin", "Żyrafa", "Kangur", "Delfin", "Jeż", "Flaming"],
};
const CATS = Object.keys(WORDS);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState("game");
  const [round, setRound] = useState(null);
  const [msg, setMsg] = useState("");
  const run = async (fn) => { setMsg(""); try { await fn(); return true; } catch (e) { setMsg(e.message); return false; } };

  useEffect(() => {
    if (!db && !isLocal) return;
    run(async () => setUser(await api.current())).finally(() => setReady(true));
  }, []);

  if (!db && !isLocal) return <main><p>Brak konfiguracji Supabase. Dodaj sekrety w GitHubie i wdróż ponownie.</p></main>;
  if (!ready) return <main><p>Ładowanie…</p></main>;
  const logout = () => run(async () => { await api.logout(); setUser(null); setRound(null); setTab("game"); });
  const tabs = [["game", "Gra"], ["words", "Hasła"], ...(user?.role === "admin" ? [["admin", "Admin"]] : [])];

  return (
    <main>
      {msg && <p className="msg" role="alert" onClick={() => setMsg("")}>{msg}</p>}
      {!user ? <Login onLogin={(u, p) => run(async () => setUser(await api.login(u, p)))} /> : <>
        <header><b>{user.username}</b><button className="link" onClick={logout}>Wyloguj</button></header>
        {round ? <Round round={round} end={() => setRound(null)} />
          : tab === "game" ? <Setup start={setRound} run={run} />
          : tab === "words" ? <Words user={user} run={run} />
          : <Admin run={run} />}
        {!round && <nav>{tabs.map(([id, label]) => <button key={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{label}</button>)}</nav>}
      </>}
    </main>
  );
}

function Login({ onLogin }) {
  const [u, setU] = useState(""), [p, setP] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); onLogin(u, p); }}>
      <h1>Imposter</h1>
      <input placeholder="Login" autoCapitalize="none" autoComplete="username" value={u} onChange={(e) => setU(e.target.value)} required />
      <input placeholder="Hasło" type="password" autoComplete="current-password" value={p} onChange={(e) => setP(e.target.value)} required />
      <button className="main">Zaloguj się</button>
      {isLocal && <small>Tryb testowy: admin / admin</small>}
    </form>
  );
}

function Stepper({ label, value, min, max, set }) {
  return (
    <div className="row"><span>{label}</span>
      <button type="button" aria-label={label + " mniej"} disabled={value <= min} onClick={() => set(value - 1)}>−</button>
      <b>{value}</b>
      <button type="button" aria-label={label + " więcej"} disabled={value >= max} onClick={() => set(value + 1)}>+</button>
    </div>
  );
}

function Setup({ start, run }) {
  const [count, setCount] = useState(4);
  const [imps, setImps] = useState(1);
  const [mins, setMins] = useState(5);
  const [names, setNames] = useState([]);
  const [cat, setCat] = useState("Losowa");
  const maxImps = Math.floor(count / 2);
  const [custom, setCustom] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { run(async () => setCustom(await api.words())).finally(() => setLoading(false)); }, []);
  const cats = [...new Set([...CATS, ...custom.map((w) => w.category)])];
  const n = Math.min(imps, maxImps);

  const play = () => run(async () => {
    const players = Array.from({ length: count }, (_, i) => names[i]?.trim() || `Gracz ${i + 1}`);
    if (new Set(players).size < count) throw new Error("Imiona muszą być różne.");
    const category = cat === "Losowa" ? pick(cats) : cat;
    const word = pick([...(WORDS[category] || []), ...custom.filter((w) => w.category === category).map((w) => w.word)]);
    start({ players, word, category, mins, imposters: shuffle(players).slice(0, n), first: pick(players) });
  });

  return (
    <section>
      <h2>Nowa gra</h2>
      <Stepper label="Gracze" value={count} min={3} max={15} set={setCount} />
      <Stepper label="Impostorzy" value={n} min={1} max={maxImps} set={setImps} />
      <Stepper label="Minuty" value={mins} min={1} max={15} set={setMins} />
      <label>Kategoria<select value={cat} onChange={(e) => setCat(e.target.value)}>{["Losowa", ...cats].map((c) => <option key={c}>{c}</option>)}</select></label>
      <details><summary>Imiona graczy (opcjonalnie)</summary>
        {Array.from({ length: count }, (_, i) => <input key={i} maxLength={20} placeholder={`Gracz ${i + 1}`} value={names[i] || ""}
          onChange={(e) => { const x = [...names]; x[i] = e.target.value; setNames(x); }} />)}
      </details>
      <button className="main" onClick={play} disabled={loading}>{loading ? "Ładowanie haseł…" : "Graj"}</button>
    </section>
  );
}

function Round({ round, end }) {
  const [i, setI] = useState(0);
  const [show, setShow] = useState(false);
  const [endAt, setEndAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [result, setResult] = useState(false);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);
  const name = round.players[i];
  const left = Math.max(0, Math.ceil((endAt - now) / 1000));

  if (result) return (
    <section className="center"><h2>Impostorzy</h2><p className="big">{round.imposters.join(", ")}</p>
      <p>Hasło: <b>{round.word}</b></p><button className="main" onClick={end}>Nowa gra</button></section>
  );
  if (i >= round.players.length) return (
    <section className="center">
      {!endAt ? <><h2>Wszyscy znają role</h2><p>Zaczyna: <b>{round.first}</b></p>
        <button className="main" onClick={() => { setNow(Date.now()); setEndAt(Date.now() + round.mins * 60000); }}>Start czasu</button></>
        : <><p className="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>
        <p>{left ? "Zadawajcie pytania i szukajcie impostora." : "Koniec czasu. Głosujcie!"}</p>
        <button className="main" onClick={() => setResult(true)}>Pokaż impostorów</button></>}
      <button className="link" onClick={end}>Przerwij grę</button>
    </section>
  );
  const imp = round.imposters.includes(name);
  return (
    <section className="center">
      <p>{i + 1} z {round.players.length}</p><h2>{name}</h2>
      <div className={"card" + (show ? (imp ? "" : " open") : "")}>
        {!show ? <p>Naciśnij poniżej, aby odkryć swoją rolę.</p>
          : imp ? <><p className="big">Jesteś impostorem</p><p>Kategoria: {round.category}</p></>
          : <><p>Twoje hasło</p><p className="big">{round.word}</p></>}
      </div>
      <button className="main" onClick={() => { if (show) setI(i + 1); setShow(!show); }}>{show ? "Ukryj i podaj dalej" : "Pokaż moją rolę"}</button>
      <button className="link" onClick={end}>Przerwij grę</button>
    </section>
  );
}

function Words({ user, run }) {
  const [list, setList] = useState([]);
  const [word, setWord] = useState(""), [cat, setCat] = useState(CATS[0]);
  const [preview, setPreview] = useState(null);
  const [importing, setImporting] = useState(false);
  const [info, setInfo] = useState("");
  const load = async () => setList((await api.words()).filter((w) => w.created_by === user.id));
  useEffect(() => { run(load); }, []);

  const readFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setInfo(""); setPreview(null);
    run(async () => {
      if (!file.name.toLowerCase().endsWith(".txt")) throw new Error("Wybierz plik TXT.");
      const [first, ...rest] = (await file.text()).replace(/^\uFEFF/, "").split(/\r?\n/).map((l) => l.trim());
      const words = [...new Set(rest.filter(Boolean))];
      if (!first || !words.length) throw new Error("Plik musi zawierać kategorię i przynajmniej jedno hasło.");
      if (first.toLowerCase() === "losowa") throw new Error("Nazwa „Losowa” jest zajęta.");
      const long = words.find((w) => w.length > 40);
      if (long) throw new Error(`Hasło dłuższe niż 40 znaków: ${long}`);
      setPreview({ category: first, words, fileName: file.name });
    });
  };

  const importFile = async () => {
    if (!preview || importing) return;
    setImporting(true);
    await run(async () => {
      const all = await api.words();
      const lower = (t) => t.toLowerCase();
      const category = [...CATS, ...all.map((w) => w.category)].find((c) => lower(c) === lower(preview.category)) || preview.category;
      const have = new Set(all.filter((w) => w.category === category).map((w) => lower(w.word)));
      const fresh = preview.words.filter((w) => !have.has(lower(w)));
      if (fresh.length) await api.addWords(fresh, category, user.id);
      setInfo(`Zapisano: ${fresh.length}, pominięte duplikaty: ${preview.words.length - fresh.length}.`);
      setPreview(null);
      await load();
    });
    setImporting(false);
  };

  return (
    <section>
      <h2>Twoje hasła</h2>
      <form onSubmit={(e) => { e.preventDefault(); if (word.trim()) run(async () => { await api.addWord(word.trim(), cat, user.id); setWord(""); await load(); }); }}>
        <input placeholder="Nowe hasło" maxLength={40} value={word} onChange={(e) => setWord(e.target.value)} required />
        <select aria-label="Kategoria" value={cat} onChange={(e) => setCat(e.target.value)}>{[...new Set([...CATS, ...list.map((w) => w.category)])].map((c) => <option key={c}>{c}</option>)}</select>
        <button className="main">Dodaj hasło</button>
      </form>
      <div className="import-box">
        <h3>Import z pliku TXT</h3>
        <div className="import-example">
          <b>Przykładowy plik: filmy.txt</b>
          <div className="example-content"><strong>Filmy</strong>{["Titanic", "Shrek", "Avatar", "Matrix", "Interstellar"].map((w) => <div key={w}>{w}</div>)}</div>
        </div>
        <label className="file-button"><span>📄 Wybierz plik TXT</span><input type="file" accept=".txt,text/plain" onChange={readFile} /></label>
        {info && <p role="status">{info}</p>}
        {preview && (
          <div className="preview">
            <p><b>Podgląd importu</b></p>
            <div className="preview-category">Kategoria: {preview.category}</div>
            <small>{preview.fileName}</small>
            <div className="preview-words">{preview.words.map((w) => <div key={w}>{w}</div>)}</div>
            <button className="main" type="button" disabled={importing} onClick={importFile}>{importing ? "Importowanie..." : `Importuj (${preview.words.length})`}</button>
            <button className="link" type="button" disabled={importing} onClick={() => setPreview(null)}>Anuluj</button>
          </div>
        )}
      </div>
      {!list.length && <p>Dodaj pierwsze hasło. Trafi do puli wszystkich graczy.</p>}
      {list.map((w) => <div className="row" key={w.id}><span>{w.word} <small>{w.category}</small></span>
        <button onClick={() => run(async () => { await api.removeWord(w.id); await load(); })}>Usuń</button></div>)}
    </section>
  );
}

function Admin({ run }) {
  const [list, setList] = useState([]);
  const [u, setU] = useState(""), [p, setP] = useState("");
  const [busy, setBusy] = useState(false);
  const load = async () => setList(await api.users());
  useEffect(() => { run(load); }, []);
  const add = async (e) => {
    e.preventDefault(); setBusy(true);
    await run(async () => { await api.addUser(u.trim().toLowerCase(), p); setU(""); setP(""); await load(); });
    setBusy(false);
  };
  return (
    <section>
      <h2>Użytkownicy</h2>
      <form onSubmit={add}>
        <input placeholder="Login (a-z, 0-9)" autoCapitalize="none" pattern="[a-zA-Z0-9._\-]{3,20}" value={u} onChange={(e) => setU(e.target.value)} required />
        <input placeholder="Hasło (min. 6 znaków)" minLength={6} value={p} onChange={(e) => setP(e.target.value)} required />
        <button className="main" disabled={busy}>Utwórz konto</button>
      </form>
      {list.map((x) => <div className="row" key={x.id}><span>{x.username}</span>
        {x.role !== "admin" && <button onClick={() => confirm(`Usunąć ${x.username}?`) && run(async () => { await api.removeUser(x.id); await load(); })}>Usuń</button>}</div>)}
    </section>
  );
}
