# HakiScribe-AI - Clarity in Every Proceeding

Human-in-the-loop court transcription for Kenyan courts. Built as a full-stack **React 19 + TypeScript + Vite + Express + SQLite** judicial review platform powered by **Meta Muse Voice, Spark, and Wonder** with native support for **English, Kiswahili, and Kenyan Sheng code-switching**.

> **RULE: AI proposes. HUMAN REVIEWS.** Nothing here is official. Every AI output is a draft.
>
> **SYNTHETIC DATA ONLY.** Every demonstration case, name, script, and document in this repository is fictional. No real litigants, no real court audio.

---

## The Problem

In Kenyan courts, transcript delays often begin long before judgment. A single hearing can cost **4-6 hours of manual transcription** before a usable record exists, delaying proceedings and appellate records across **360+ Kenyan courts**.

HakiScribe-AI addresses the transcription bottleneck without touching judicial discretion: AI drafts verbatim speaker turns, a human reviewer inspects audio passage by passage, resolves quote-verified flags, attributes verified courtroom participants, and exports a watermarked draft DOCX with a complete audit ledger. English, Kiswahili, and Sheng code-switching are preserved verbatim as spoken without unsolicited translation or paraphrasing.

---

## Core Capabilities

1. **Audio Ingestion & Integrity Validation**
   - File format validation (`MP3`, `WAV`, `M4A`, `AAC`, `OGG`, `OPUS`, `WEBM`)
   - 25MB threshold check and cryptographic SHA-256 fingerprinting
   - Consented / synthetic audio attestation checkbox and privacy notice
   - Built-in synthetic demo loader (`Case CR 123/2026`)
2. **Verbatim Multilingual Transcription & Diarization**
   - Meta `muse-voice-transcribe-1.0` integration with English, Kiswahili, and Sheng keyword/code-switch preservation
   - Speaker turn segmentation with `[MM:SS - MM:SS]` timestamps and automatic language tag detection (`en`, `sw`, `sheng`, `en-sw`, `sw-en`, `en-sheng`, `sw-sheng`, `en-sw-sheng`)
   - Speaker filtering, full-text search, low-confidence filtering (`< 0.75`), and Kenyan court glossary annotations
   - Content-free deletion audit logging with typed `DELETE` confirmation
3. **Human Review Desk (Mobile & Desktop Ready)**
   - Meta Spark (`muse-spark-review-1.0`) quote-verified review flags (automatically rejects suggestions lacking verbatim evidence quotes)
   - Jump-to-audio segment playback with playback speed controls (`0.75x - 1.5x`)
   - Dual-pane immutable original text vs. editable current text with live audit diff
   - Mandatory reason enforcement on every edit and flag decision (`ACCEPT`, `DISMISS`, `RETAIN`)
   - Proceeding participant registry with explicit identity verification and speaker-to-participant mapping
   - Responsive mobile pane switcher (`Segments` / `Desk`) and `Prev` / `Next` segment stepper
4. **Watermarked Draft Document Export**
   - Server-side and client-side native `.docx` generation stamped `DRAFT - NOT A CERTIFIED RECORD`
   - Complete human corrections audit ledger and Appendix C unresolved flags table
   - **Appendix D**: Bilingual plain-language orientation summary (English & Kiswahili) powered by Meta Wonder
   - **Appendix E**: Word Error Rate (WER), Character Error Rate (CER), speaker attribution, and traceability completeness metrics
5. **Real-Time Live Microphone Capture**
   - WebSocket (`24kHz` PCM) live courtroom microphone capture with partial turn streaming
   - Finalize pass converting live recording into full diarized transcript segments for human review
6. **Multilingual Diagnostic Suite & Governance**
   - Built-in English, Kiswahili, Sheng, and Trilingual Code-Switch test scenarios plus custom simulation runner (`/api/v1/audit/diagnostics`)
   - End-to-end verification of language tags, glossary phrase matches, quote-verified flags, bilingual orientation summaries, and tabular WER/CER metrics
   - Content-free audit ledger, HMAC Bearer authentication, strict path confinement, input sanitization, and rate-limited endpoints

---

## Technical Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Lucide React
- **Backend**: Node.js, Express, `ws` WebSocket server, `better-sqlite3`
- **AI & Multilingual Engine**: Meta Muse Voice / Spark / Wonder REST API (`META_API_KEY`, `META_API_BASE_URL`) with deterministic fallback and Kenyan English/Kiswahili/Sheng glossary
- **Document Export**: `docx` native Word generator
- **Security**: HMAC-SHA256 Bearer session tokens, input purification (`server/utils/sanitize.ts`), `resolve` path confinement, strict origin validation, HTTP security headers, and parameterized SQLite queries

---

## Environment Configuration

Copy `.env.example` to `.env` and configure your Meta API credentials if using live inference:

```bash
cp .env.example .env
```

Key variables:
- `META_API_KEY` (or `MODEL_API_KEY`) - Meta API credential (`MOCK` mode activates automatically when omitted)
- `META_API_BASE` - Meta API base URL (default `https://api.meta.ai/v1`)
- `META_REALTIME_WS` - Real-time ASR WebSocket endpoint
- `META_VOICE_MODEL`, `META_SPARK_MODEL`, `META_WONDER_MODEL` - Override model identifiers if needed
- `AUTH_SESSION_SECRET` - HMAC secret for signing reviewer session tokens
- `AUTH_REVIEWER_PASSCODE` - Optional institutional passcode gate for reviewer sign-in
- `PORT` - Server port (default `3000`)

---

## Quick Start & Testing

```bash
npm install
npm run dev
```

The server and client run together on `http://localhost:3000`.

Verify all unit, integration, diagnostic, and security tests:
```bash
npm test
```

Build for production:
```bash
npm run build
```
