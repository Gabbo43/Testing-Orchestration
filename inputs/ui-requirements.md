# UI/UX & GPU Follow-up Brief — OPD-Vertex

OPD-Vertex is an already-working clinic app: React + Vite frontend, FastAPI
backend, PostgreSQL for structured data (patients, bookings, users),
MongoDB for unstructured data (transcripts, LLM-generated notes), and a
locally-hosted Ollama LLM for note generation. It already has doctor-facing
pages (queue dashboard, consultation detail with transcription/notes/
prescriptions) and patient-facing pages (registration, booking, patient
dashboard), behind a role-based auth system (`admin` / `doctor` / `patient`
roles, session-based login).

**This brief is a follow-up round of improvements, not a new app.** Scope
every story below against the EXISTING functionality described above —
do not restate existing features as new stories, and do not invent new
screens/flows beyond what's listed here.

## 1. GPU-accelerated inference (NFR)

Note generation currently runs against Ollama on CPU only. Earlier latency
testing on this project measured end-to-end note generation at roughly
11 seconds on CPU-only hardware, against a target that assumes GPU
hardware — CPU is too slow for a real clinic workflow where a doctor is
waiting on the result mid-consultation.

We want:
- Ollama configured to use GPU acceleration (NVIDIA CUDA via Docker GPU
  passthrough, since Ollama already runs as a Docker Compose service here)
  when a compatible GPU is available on the host.
- Graceful fallback to CPU when no GPU is present — this must not become a
  hard requirement that breaks existing CPU-only environments.
- A test/benchmark that proves GPU inference is measurably faster than the
  existing CPU baseline, building on the latency instrumentation and
  measurement approach this project already has, rather than a new
  measurement approach from scratch.

## 2. Seeded demo credentials (doctor + patient)

The auth system already supports `admin` / `doctor` / `patient` roles. We
need at least one ready-to-use demo login for the doctor role and one for
the patient role, seeded automatically in local/dev environments, so
someone can log in immediately and exercise every screen behind both roles
without registering a fresh account by hand first. Document the seeded
email/password for each so they're easy to find and use for testing.

## 3. Visual redesign — modern and softer

The current UI is functional but very plain/basic. We want a modern visual
refresh applied consistently across every existing screen (login, patient
registration, patient dashboard, booking, doctor queue, consultation
detail):

- **Color:** blue as the primary color throughout (buttons, headers,
  active/selected states, links, etc.), replacing whatever the current
  default palette is.
- **Shape language:** round every corner — buttons, cards, inputs, and
  containers should all use soft, rounded shapes. Nothing should read as a
  sharp-cornered square or rectangle.
- **Illustration:** the homepage/landing area should include friendly,
  cartoon-style doctor illustrations/figures that reinforce the
  clinic/healthcare theme — a modern, approachable illustration style, not
  generic stock medical clipart.

This is a visual/styling pass only — no functional or behavioral changes
to any existing flow.

## 4. Tabs
The doctors, patients and admins must not only have one tab when they log in. For example, the doctor will have the home page (where the doctro iss welcomed), the appointments page (where he can see the appointmentss he has today), the prescriptions page (where he can see all the prescriptions he gave sorted by patients), the patients page...
Understand from the features that every role has howw many and which tab should each onee of them have.

## 5. App logo

Design a new logo for the app: modern style, medical/doctor theme,
consistent with the blue color direction from #3. It needs to work both
at a larger size (e.g. on the login screen / homepage header) and scaled
down small (see #5).

## 6. Favicon

The logo from #4 must appear as the browser tab icon when the app is
open, replacing the current placeholder favicon.

## Out of scope

- No new backend functionality beyond GPU configuration and demo-account
  seeding.
- No changes to the authentication/authorization logic itself — role-based
  access already exists and should be untouched apart from adding the two
  seeded demo accounts.
