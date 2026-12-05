# Orbit Kanban Workspace

A responsive React workspace for the Website redesign project. The board includes drag and drop across three task states, task create/edit/delete dialogs, priority and assignee filters, dashboard metrics, an activity chart, team workload, and browser persistence. It uses React, Redux Toolkit, Tailwind CSS, `@hello-pangea/dnd`, Recharts, and Socket.io client.

## Run the frontend

Requires Node.js 18 or newer.

```sh
npm install
npm run dev
```

The frontend starts in demo mode with sample tasks and saves changes to `localStorage`. To connect a signed-in session to the API, set `sessionStorage` keys `orbit-token` and `orbit-workspace`; drag updates call `PUT /api/tasks/:id` and the Socket.io client joins that workspace room.

## Run the API

Copy `.env.example` to `.env`, configure a PostgreSQL database and a private `JWT_SECRET`, then run:

```sh
npm run db:generate
npm run db:migrate
npm run dev:api
```

The Express API provides registration/login, JWT-protected workspace creation and membership/invites, task CRUD and reordering, subtasks, comments, analytics, and workspace-scoped Socket.io task events. The data model is in `prisma/schema.prisma`.
