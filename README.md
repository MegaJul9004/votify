# Votify – Interaktive Social-Voting-Plattform

**Votify** ist eine moderne Full-Stack-Web-App für interaktive Abstimmungen, visuelle Echtzeit-Auswertungen, nachvollziehbare Zeitreise-Analysen und fraktionsbasierte Diskussionen.

---

## Funktionsumfang (Phasen 1–6 komplett)

- **Design & Navigation (Phase 1):** Mobile-First UI mit Hell-/Dunkel-/System-Modus, Desktop-Sidebar sowie mobiler Top-Bar & Bottom-Navigation.
- **Authentifizierung & Einstellungen (Phase 1):** Google, Apple und E-Mail/Passwort-Login, Privatsphäre-Standard (*„Meinen Namen standardmäßig bei öffentlichen Votings anzeigen“*) und optionaler Unterstützer-Modus (*„Unaufdringliche Werbung aktivieren“*).
- **Voting-Erstellung & Entdecken-Dashboard (Phase 2):** Flexible Votings mit 2–10 Optionen, Titelbild & Optionsbildern (Supabase Storage), *Never-ending* oder exaktem Endzeitpunkt, öffentlicher Stimmenliste und Sortierung nach *Neueste*, *Heißeste* und *Angesagteste*.
- **Stimmabgabe & interaktives Kreisdiagramm (Phase 3):** Einmalige gesperrte Stimme pro Nutzer, live aktualisiertes Donut-Diagramm (kurzer Tap: `%` ↔ absolute Stimmen; Long-Press 600 ms mit Lade-Ring oder *Analyse*-Button zur Detailansicht) sowie aufklappbare Voter-Liste.
- **Deep-Dive-Analyse & Zeitreise-Animation (Phase 4):** Flächendiagramm (Recharts) des gesamten Stimmenverlaufs, frei wählbarer Startpunkt, interaktiver Zeit-Regler, Play/Pause mit `1x`/`2x`/`5x`/`10x`-Geschwindigkeit sowie exakte Zeitpunkt- und Zeitspannen-Auswertung.
- **Drei-Ebenen-Kommentarsystem (Phase 5):** Öffentlicher Bereich (mit optionalem Fraktions-Badge), geschützter Fraktions-Chat (*Nur meine Seite*), sowie private 1:1-Direktnachrichten in Echtzeit.
- **Feedback, Credits & Unterstützer-Werbung (Phase 6):** Feedback-Formular (*Bug*, *Feature-Wunsch*, *Sonstiges*), Open-Source-Credits sowie optionale, dezente Werbe-Platzhalter nur bei aktiviertem Unterstützer-Modus.

---

## Tech-Stack

- **Framework:** Next.js 15 (App Router, TypeScript strict)
- **Styling & Theme:** Tailwind CSS v4, `next-themes`, `lucide-react`
- **Diagramme:** Recharts (Verlaufs-Graph) + natives SVG (Donut-Diagramm)
- **Backend:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`) für Auth, Postgres + RLS, Realtime & Storage

---

## Architektur-Hinweis: Stimmen & Echtzeit

- **Einzel-Datensätze statt Counter:** Jede Stimme wird als eigene Zeile in `public.votes` (`vote_id`, `poll_id`, `option_id`, `user_id`, `created_at`, `show_username`) gespeichert. Dadurch lässt sich in der Zeitreise-Ansicht jeder vergangene Zeitpunkt exakt rekonstruieren.
- **Storage-Buckets:** Die Migration legt `poll-images` und `avatars` automatisch an.
- **Realtime vs. Polling:** Öffentliche & Fraktions-Kommentare sowie Direktnachrichten nutzen Supabase Realtime (`postgres_changes`). Abstimmungsergebnisse werden alle 15 Sekunden per RPC (`get_poll_results`) aktualisiert, da einzelne `votes`-Zeilen durch Row Level Security geschützt sind.

---

## Einrichtung (Setup)

### 1. Abhängigkeiten installieren

Erfordert Node.js `>= 20.19`:

```bash
npm install
```

### 2. Supabase-Projekt anlegen & Migrationen ausführen

1. Erstelle ein neues Projekt unter [supabase.com](https://supabase.com).
2. Öffne im Supabase-Dashboard den **SQL Editor**.
3. Führe in genau dieser Reihenfolge aus:
   - [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql)
   - [`supabase/migrations/0002_features.sql`](supabase/migrations/0002_features.sql)
   - [`supabase/migrations/0003_grants.sql`](supabase/migrations/0003_grants.sql)
   - [`supabase/migrations/0004_guest_voting.sql`](supabase/migrations/0004_guest_voting.sql)
   - [`supabase/migrations/0005_social_and_extensions.sql`](supabase/migrations/0005_social_and_extensions.sql)
   - [`supabase/migrations/0006_message_edit_delete.sql`](supabase/migrations/0006_message_edit_delete.sql)
   - [`supabase/migrations/0007_admin_dashboard.sql`](supabase/migrations/0007_admin_dashboard.sql)
   - [`supabase/migrations/0008_comments_and_answers_edit_delete.sql`](supabase/migrations/0008_comments_and_answers_edit_delete.sql)
4. **Admin beanspruchen:** Öffne nach dem Einspielen von `0007_admin_dashboard.sql` eingeloggt direkt `/admin` – der erste eingeloggte Nutzer, der diese Route aufruft, wird dauerhaft als alleiniger Administrator gespeichert.

### 3. Umgebungsvariablen konfigurieren

```bash
cp .env.local.example .env.local
```

Trage deine Werte aus *Supabase → Project Settings → API* in `.env.local` ein:

```env
NEXT_PUBLIC_SUPABASE_URL=https://dein-projekt.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=dein-anon-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
# Optional für Web-Push-Benachrichtigungen (npx web-push generate-vapid-keys):
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:admin@votify.app
```

### 4. Supabase Auth & OAuth-Provider einrichten

#### URL Configuration
Unter **Authentication → URL Configuration**:
- **Site URL:** `http://localhost:3000`
- **Redirect URLs:** `http://localhost:3000/auth/callback` (sowie ggf. deine Produktions-URL)

#### E-Mail-Bestätigung
Unter **Authentication → Providers → Email** kannst du festlegen, ob Nutzer nach der Registrierung ihre E-Mail-Adresse bestätigen müssen (für lokale Tests ggf. deaktivierbar; für Produktion optional eigenen SMTP-Server hinterlegen).

#### Google Login
1. Erstelle in der [Google Cloud Console](https://console.cloud.google.com/) einen OAuth-2.0-Client (Webanwendung).
2. **Autorisierte JavaScript-Quellen** (für direkten Login über deine eigene Domain per Google Identity Services):
   - `https://votify.rautys.de` *(bzw. deine Produktions-Domain)*
   - `http://localhost:3000` und `http://localhost` *(für lokale Entwicklung)*
3. **Autorisierte Weiterleitungs-URI** (Fallback): `https://<dein-projekt>.supabase.co/auth/v1/callback`
4. Client-ID & Client-Secret in Supabase unter **Authentication → Providers → Google** eintragen.
5. Trage zusätzlich `NEXT_PUBLIC_GOOGLE_CLIENT_ID=<deine-google-client-id>` in `.env.local` (bzw. in Vercel unter *Environment Variables*) ein. Solange diese Variable leer ist, greift automatisch der klassische OAuth-Redirect-Fallback.

#### Apple Login
> **Hinweis:** Erfordert einen kostenpflichtigen **Apple Developer Account**.
1. App ID, Services ID und Sign-in-with-Apple-Key (`.p8`) im Apple Developer Portal erstellen.
2. Return URL: `https://<dein-projekt>.supabase.co/auth/v1/callback`
3. Daten in Supabase unter **Authentication → Providers → Apple** hinterlegen.

### 5. Starten

```bash
npm run dev
```

---

## Deployment (z. B. Vercel)

1. Repository auf Vercel verknüpfen und das Root-Verzeichnis wählen.
2. Umgebungsvariablen (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`) setzen.
3. Produktions-Domain und `https://<deine-domain>/auth/callback` in Supabase unter **Authentication → URL Configuration** ergänzen (Google/Apple-Callback auf `supabase.co` bleibt unverändert).
