# Area membri (versione di prova)

Questa cartella è il sito completo + l'**Area membri**: accesso con credenziali, elenco delle richieste di preghiera
(da consultare il martedì) e auguri di compleanno automatici via email.
Pubblicala come **sito Netlify separato** da quello attuale, così puoi provarla senza toccare il sito vero.

## Come funziona
- **Registrazione:** chi si registra (nome, email, password, cellulare, data di nascita facoltativa, consenso privacy).
  L'accesso alle preghiere parte **solo dopo l'approvazione** di un responsabile (pannello "Area membri" → Approva).
  Così uno sconosciuto che si registra non può leggere richieste che possono contenere dati delicati.
- **Preghiere:** ogni membro approvato legge l'elenco, aggiunge richieste (anche anonime) ed elimina le proprie.
  I responsabili possono eliminare qualsiasi richiesta.
- **Compleanni:** ogni mattina un controllo automatico invia l'email di auguri ai membri che hanno dato la data di nascita
  e il consenso. Il pannello responsabili mostra i compleanni del mese.

- **Canti della domenica:** nell'Area membri c'è la scheda "Canti della domenica". I **responsabili** caricano il PDF con i testi
  (massimo 10 MB) e uno o più link YouTube per la domenica scelta; i **membri approvati** vedono i canti dell'ultima domenica
  (PDF e link) e possono consultare quelle precedenti. I PDF sono in un archivio privato, apribili solo da chi ha fatto l'accesso.
  Se carichi di nuovo la stessa domenica, i contenuti vengono sostituiti.

## Attivazione (circa 30 minuti)
1. **Supabase** (supabase.com): crea un account e un *New project* (regione in Europa). Scegli e conserva la password del database.
2. **SQL Editor** → incolla tutto `supabase/schema.sql` → *Run*.
3. **Authentication → Sign In / Providers**: lascia attivo "Email" e **"Confirm email" attivo**.
   **Authentication → URL Configuration**: *Site URL* = l'indirizzo Netlify di questo sito.
4. **Project Settings → API**: copia *Project URL* e la chiave *anon public* dentro `js/config.js`.
5. Pubblica la cartella su Netlify (come per il sito principale). Poi **registrati** dal sito, conferma l'email e,
   nell'SQL Editor di Supabase, rendi te stesso responsabile:
   `update public.profiles set approved = true, is_admin = true where email in ('garroalessio@gmail.com', 'visfit@yahoo.it');`
   (dopo che **Alessio Garro** e **Vinicius Farinelli** si sono registrati e hanno confermato l'email: ognuno sceglie la propria password al momento della registrazione, che non passa da questo file né da me.)
6. **Auguri di compleanno:** crea un account su brevo.com (piano gratuito), verifica l'email mittente e crea una chiave API.
   Su Netlify → *Site configuration → Environment variables* aggiungi:
   `SUPABASE_URL` (Project URL), `SUPABASE_SERVICE_ROLE_KEY` (Project Settings → API → *service_role*: **segreta**, mai nel sito),
   `BREVO_API_KEY`, `SENDER_EMAIL` (l'email mittente verificata). Poi rifai la pubblicazione.
   La funzione `netlify/functions/birthdays.mjs` gira ogni giorno alle 6:00 UTC (7:00 o 8:00 in Italia).

## Da sapere
- **Non provato dal vivo:** il codice non è stato testato con un progetto Supabase reale. Provalo con 2-3 persone prima di usarlo.
- **Supabase gratuito:** va in pausa dopo una settimana senza attività (il controllo quotidiano dei compleanni conta come attività)
  e **non fa backup automatici**: esporta ogni tanto i dati (Table Editor → Export).
- **Privacy (GDPR):** nome, email, data di nascita e l'appartenenza alla chiesa sono dati personali; le preghiere possono contenere
  dati sulla salute. Serve un'informativa privacy visibile e il consenso esplicito (già nel modulo). Fai controllare il testo
  da chi si occupa di privacy per la chiesa.
- Il testo dell'area membri è solo in italiano; le traduzioni si possono aggiungere dopo.
