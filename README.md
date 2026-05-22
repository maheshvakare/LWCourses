# LearnWorlds Course Explorer

Developer dashboard to list LearnWorlds courses, view internal **Product IDs** (24-character hex from Access → Course/Program ID), and browse course details via the LearnWorlds Admin API v2.

## Features

- OAuth2 connection to your LearnWorlds school
- Paginated course listing with hex Product ID extraction (not public URL slugs)
- Click-to-copy Product IDs on cards and in the detail drawer
- Demo mode with sample leadership program data

## Quick start

```bash
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000).

## Configure live API

1. Open **Configure API** in the app.
2. Enter your school domain (e.g. `app.yourschool.learnworlds.com`), Client ID, and Client Secret from LearnWorlds **Settings → API**.
3. Click **Connect Live Academy**.

API docs: [LearnWorlds API v2](https://www.learnworlds.dev/docs/api/)

## Project structure

| Path | Description |
|------|-------------|
| `server.js` | Express server, LearnWorlds API proxy |
| `public/` | Frontend (HTML, CSS, JS) |

## License

Private — ULead / internal use.
