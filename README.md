# Pets Hero — AI Pet Care Assistant

An AI-powered pet care platform that helps cat owners understand and care for their pets. Upload a photo and the agent identifies the breed, builds a personalized vaccination schedule, and answers follow-up questions in natural Arabic through a chat assistant.

Built for [Pets Hero](https://pets-hero.com), a pet care brand in Saudi Arabia.

## Features

- **Breed identification from a photo.** A vision-enabled agent (GPT-4o) analyzes the uploaded image and returns the breed in Arabic and English with a short description.
- **Personalized vaccination schedule.** Calculates upcoming vaccine dates (FVRCP, rabies, FeLV, annual check-up) from the pet's age, and flags overdue ones.
- **Conversational AI assistant.** A domain-restricted chatbot that answers pet care questions (nutrition, grooming, health, behavior) in a friendly Saudi dialect, using the pet's profile and analysis as context.
- **Agent tools.** The agent can create and update pet profiles, log vaccinations, and schedule, list or cancel vet appointments.
- **Google Calendar integration (optional).** Appointments sync to Google Calendar via OAuth 2.0, with graceful fallback when it is not configured.
- **Bilingual web interface.** Arabic (RTL) and English pages, plus a dedicated AI assistant page.

## Architecture

```
Browser (public/*.html)
        │  image upload / chat
        ▼
Express API (server.ts)
        │
        ▼
Mastra Agent ── GPT-4o (vision + chat)
   │   └── Memory
   └── Tools
        ├── Pet profile: save / get / update / add vaccination
        └── Appointments: schedule / list / cancel ──► Google Calendar API
```

## Tech Stack

- **AI:** [Mastra](https://mastra.ai) agent framework, OpenAI GPT-4o, Zod tool schemas, agent memory
- **Backend:** Node.js, TypeScript, Express, Multer
- **Integrations:** Google Calendar API (OAuth 2.0)
- **Frontend:** HTML, CSS, JavaScript (Arabic RTL and English)

## Getting Started

Requirements: Node.js 22.13 or later, and an OpenAI API key.

```bash
git clone https://github.com/mesharix/pets-hero.git
cd pets-hero
npm install
cp .env.example .env   # then add your OPENAI_API_KEY
npm start
```

Open http://localhost:8000.

To explore the agent in Mastra Studio instead, run `npm run dev`.

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/analyze` | Upload a photo (`file`) and the pet's age in months (`catAge`). Returns the breed analysis and a vaccination schedule. |
| `POST` | `/chat` | Follow-up questions. Body: `message`, `context` (age, gender, analysis), `history`. |
| `POST` | `/schedule-appointment` | Schedule a vet visit or vaccination. Body: `title`, `date`, `time`, `notes`, `catName`. |
| `GET` | `/appointments/:catName` | List scheduled appointments for a pet. |
| `GET` | `/health` | Health check. |

## Project Structure

```
├── server.ts                    # Express API
├── test-agent.ts                # CLI test: npm run test-agent path/to/image.jpg
├── public/                      # Web interface (Arabic, English, AI assistant)
└── src/
    ├── mastra/
    │   ├── index.ts             # Mastra setup (storage, logging, observability)
    │   ├── agents/              # Pets Hero agent and its instructions
    │   └── tools/               # Pet profile and appointment tools
    └── services/
        └── google-calendar.ts   # Google Calendar OAuth client
```

## Author

**Meshari Albaqami** · AI Automation Engineer · [msh.sa](https://msh.sa)

## License

MIT
