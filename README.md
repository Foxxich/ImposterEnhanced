# Imposter — React starter

Polskojęzyczna, mobilna aplikacja do gry Imposter. Zawiera logowanie, lokalny panel administratora, tworzenie kont w trybie demo, wybór graczy, losowanie impostora i prywatne odkrywanie roli.

## Uruchomienie lokalne

Wymagany Node.js 20+.

```bash
npm install
npm run dev
```

Otwórz adres pokazany przez Vite (zwykle http://localhost:5173).

### Konta demo

- Administrator: `admin` / `admin`
- Gracze: `ania` / `ania123`, `marek` / `marek123`, `ola` / `ola123`

W trybie demo konta są przechowywane w localStorage przeglądarki. To tylko prototyp — nie używaj tych haseł ani trybu demo w produkcji.

## Produkcja: GitHub Pages + Supabase

### 1. Supabase
1. Utwórz darmowy projekt na https://supabase.com.
2. W SQL Editor uruchom `supabase/schema.sql`.
3. W Supabase Auth włącz logowanie hasłem.
4. Utwórz pierwsze konto administratora przez zaufany proces administracyjny. Ustaw `app_metadata.role` na `admin` (nie `user_metadata`), a `user_metadata.username` na `admin`.
5. Ustaw `VITE_SUPABASE_URL` i `VITE_SUPABASE_ANON_KEY` w lokalnym `.env` (skopiuj `.env.example`).
6. W Supabase Edge Functions ustaw sekrety środowiskowe (Supabase zwykle udostępnia URL/anon/service role automatycznie). Wdróż funkcję:
   ```bash
   supabase functions deploy admin-create-user
   ```
7. Uwaga: ten starter używa loginu w formie `nazwa@imposter.local`. Przed produkcją sprawdź konfigurację Supabase Auth i wymagania walidacji adresów e-mail. Jeśli projekt nie akceptuje domeny `.local`, zmień `usernameEmail()` i funkcję Edge na własną, kontrolowaną domenę albo użyj prawdziwych adresów e-mail.

**Nigdy nie umieszczaj `SUPABASE_SERVICE_ROLE_KEY` w frontendzie, pliku `.env` z prefiksem `VITE_`, repozytorium ani GitHub Pages.** Klucz service role może być używany wyłącznie po stronie Edge Function.

### 2. GitHub Pages
1. Utwórz repozytorium o nazwie `imposter-game` i wypchnij kod na gałąź `main`.
2. W `vite.config.js` ustaw `base` na `"/NAZWA-REPOZYTORIUM/"`. Dla własnej domeny lub strony użytkownika zwykle użyj `"/"`.
3. W repozytorium przejdź do Settings → Pages i wybierz GitHub Actions jako źródło wdrożenia.
4. Dodaj w Settings → Secrets and variables → Actions sekrety:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Wypchnij commit. Workflow `.github/workflows/deploy.yml` zbuduje aplikację i opublikuje ją na Pages.

## Ważne ograniczenia obecnego MVP

- Rozgrywka jest prowadzona na jednym urządzeniu, przekazując telefon kolejnym graczom.
- Losowanie i hasło są obecnie po stronie przeglądarki. To odpowiednie do demonstracji, ale nie jest odporne na gracza, który zna się na narzędziach developerskich.
- Produkcyjny panel admina tworzy konta przez Edge Function, ale lista kont w panelu wymaga jeszcze pobierania profili z Supabase. Obecny ekran listy jest pełny w trybie demo.
- Dla prawdziwego multiplayera należy przenieść rundy, przypisania ról i hasła do bazy, dodać polityki RLS oraz bezpieczne funkcje serwerowe. Nie udostępniać sekretnego słowa ani roli impostora przez zwykły odczyt tabeli.
- GitHub Pages hostuje wyłącznie frontend — Supabase zapewnia backend.

## Następny etap
Dodać pokoje gry z kodem zaproszenia, synchronizację w czasie rzeczywistym i serwerowe przypisywanie ról, tak aby każdy gracz widział tylko własną rolę.
