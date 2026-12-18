# Dilwise — AI Relationship Decision & Behavioral Cue Assistant

Dilwise is a mobile-first Next.js (App Router) application designed to help users make calm, grounded relationship decisions based on recurring behavioral cues rather than isolated moments or emotional assumptions.

## Key Capabilities
- **Anonymous Relationship Profiles**: Track one or more relationships privately (`Crush`, `Talking Stage`, `Situationship`, `Committed Partner`) with tailored goals and one-click **Delete Profile & Wipe History**.
- **Structured Cue Analysis (`gpt-5.4-mini` via Azure AI Foundry)**: Returns strict JSON-schema responses separating **Observed Facts vs. Assumptions**, **Green / Yellow / Red Flags**, **2–3 Plausible Interpretations**, **Clarifying Questions** when needed, and a **Recommended Next Step** with a copyable message draft.
- **Multimodal & Voice Input**: Upload chat screenshots (base64 `image_url`, discarded after analysis by default unless toggled) or dictate voice notes using the browser Web Speech API.
- **Timeline-Aware Pattern Memory**: Injects the profile's last 15 logged behavioral cues into every AI turn and automatically logs new extracted cues into PostgreSQL.
- **Safety & Abuse Guardrail**: Detects signs of abuse, coercion, stalking, threats, or severe distress and switches immediately to a calm **Safety & Support Card** with crisis helpline resources.

---

## Local Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Fill in your **PostgreSQL** connection string (Supabase, Neon, Azure Database for PostgreSQL, or local PostgreSQL) and **Azure AI Foundry** credentials:

```env
AZURE_OPENAI_ENDPOINT="https://your-resource-name.openai.azure.com/"
AZURE_OPENAI_API_KEY="your-azure-openai-api-key"
AZURE_OPENAI_DEPLOYMENT="gpt-5.4-mini"
AZURE_OPENAI_API_VERSION="2025-04-01-preview"
NEXT_PUBLIC_SUPABASE_URL="https://your-project-ref.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-supabase-publishable-or-anon-key"
DATABASE_URL="postgresql://postgres.USERNAME:PASSWORD@HOST.pooler.supabase.com:5432/postgres"
DAILY_MESSAGE_LIMIT=20
NEXT_PUBLIC_SITE_URL="https://dilwise.vercel.app"
```

#### Where to find your Azure AI Foundry values
1. Open the [Azure AI Foundry portal](https://ai.azure.com/) and select your project/resource.
2. Under **Models + endpoints** (or **Deployments**), deploy or locate your **`gpt-5.4-mini`** deployment and copy the **Deployment Name** into `AZURE_OPENAI_DEPLOYMENT`.
3. From the deployment details / **Keys and Endpoint** section, copy the **Target URI / Endpoint base URL** (e.g., `https://<resource>.openai.azure.com/`) into `AZURE_OPENAI_ENDPOINT` and the **API Key** into `AZURE_OPENAI_API_KEY`.
4. Ensure `AZURE_OPENAI_API_VERSION` matches a supported Structured Outputs version for your Azure deployment (such as `2025-04-01-preview`).

### 3. Initialize PostgreSQL Schema with Prisma
```bash
npx prisma generate
npx prisma db push
```
*(If you use a pooled connection string like Supabase PgBouncer for `DATABASE_URL`, uncomment `directUrl` in `prisma/schema.prisma` and set `DIRECT_URL` in `.env` before running `npx prisma db push`.)*

### 4. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Project Structure
- `prisma/schema.prisma` — PostgreSQL models (`Profile`, `Message`, `CueEntry`) with native enums & cascading delete
- `lib/schemas.ts` — Zod schemas & strict OpenAI `json_schema` definition
- `lib/systemPrompt.ts` — Anti-sycophancy, grounding, and safety guardrail system prompt
- `lib/ai.ts` — Azure AI Foundry (`AzureOpenAI`) client for `gpt-5.4-mini` with structured outputs & vision support
- `lib/prisma.ts` — Prisma singleton and graceful DB error handler
- `app/api/profiles/` — Profile CRUD + full history wipe endpoints
- `app/api/chat/` — Context-aware multimodal chat endpoint
- `app/api/cues/` — Chronological timeline & pattern summary endpoints
- `components/` — `CueWiseApp`, `ProfileSwitcher`, `ChatInterface`, `CueAnalysisCard`, `ScreenshotUpload`, `TimelineView`, `SafetyBanner`
