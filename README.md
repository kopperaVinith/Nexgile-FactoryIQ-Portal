Nexgile FactoryIQ Portal

An interactive manufacturing management portal built for the FactoryIQ requirements. It brings project, production, quality, supply chain, after-sales, collaboration, and reporting information into one role-based application.

## Technology stack

- **Frontend:** React 18, Vite, Tailwind CSS, Recharts, Lucide React
- **Backend:** Node.js and Express.js
- **Database:** SQLite using Node.js's built-in `node:sqlite` module
- **Minimum Node.js version:** 22

## Main features

- Role-based sign-in with 11 internal and customer demo roles
- Different portal modules and actions based on user role
- Customer account data separation
- Program and project tracking, milestones, stage gates, and engineering changes
- Production visibility and quality management
- Supply chain, inventory, shipments, and forecasts
- After-sales service, RMAs, repair cases, and spare parts
- Collaboration, documents, notifications, search, reports, and exports
- Interactive dashboard charts and 3D visual components

## Requirements

- Node.js 22 or later
- npm

Check the installed Node.js version:

```bash
node --version
```

## Getting started

Install the project dependencies:

```bash
npm install
```

Start the frontend and backend together in development mode:

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite serves the React app and proxies `/api` requests to the Express server at port `3001`.

To start only one part of the app, use separate terminals:

```bash
npm run dev:server
npm run dev:client
```

## Production build

Build the frontend and then start the Express server:

```bash
npm run build
npm start
```

Open [http://localhost:3001](http://localhost:3001). The server serves the built frontend from `dist/` and handles API requests.

## Database and demo data

The SQLite database is stored at `server/data/factoryiq.db`. The server initializes the schema and seeds demo data when it starts.

To reset and reseed the database, run:

```bash
npm run seed
```

This command recreates demo data. Back up any local database changes before running it.

## Demo sign-in accounts

The login screen provides demo accounts for the available roles. Credentials are defined in `server/index.js` and users are seeded by `server/seed.js`. Use the in-app demo account picker rather than sharing these development credentials publicly.

## How the application works

```mermaid
flowchart LR
    A[Browser and React UI] -->|API request with bearer token| B[Express REST API]
    B --> C{Authentication and role checks}
    C -->|Allowed| D[Customer data scope]
    D --> E[(SQLite database)]
    E --> F[JSON response]
    F --> A
    C -->|Denied| G[401 or 403 response]
```

1. React renders the sign-in screen and portal modules.
2. The login form sends credentials to `POST /api/auth/login`.
3. Express validates the credentials and returns a signed token with role information.
4. The frontend stores the session and attaches the token to API requests.
5. Express checks authentication, module access, and action capabilities. Customer requests are scoped to the user's account.
6. The server reads or updates SQLite and returns JSON for React to display.

## Project structure

```text
src/
  components/   Shared UI, login, and 3D components
  views/        Dashboard and functional module screens
  api.js        API requests and browser session helpers
  App.jsx       Main app state, navigation, and layout
  main.jsx      React entry point
server/
  index.js      Express API routes and server startup
  auth.js       Token validation and access middleware
  permissions.js Role-to-module and capability rules
  db.js         SQLite connection and schema setup
  seed.js       Demo records and users
scripts/
  dev.js        Starts frontend and backend in development
```

## npm scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts the Express server and Vite development server |
| `npm run dev:server` | Starts only the Express API server |
| `npm run dev:client` | Starts only the Vite frontend server |
| `npm run build` | Builds the frontend into `dist/` |
| `npm start` | Starts Express and serves `dist/` when available |
| `npm run seed` | Resets and seeds the SQLite demo database |

## Notes

This repository is configured as a demonstration and assessment project. Before production use, review authentication and secret management, input validation, error handling, database backups, and deployment configuration. In particular, configure a private `FACTORYIQ_SECRET` environment variable instead of relying on the development fallback in `server/auth.js`.
