<div align="center">
  <img src="frontend/public/mark.svg" width="58" alt="">
  <h1>TaskFlow</h1>
  <p>A team task manager for planning projects, assigning work, and tracking deadlines.</p>

[![CI](https://github.com/LawishBhatia2501/task-manager/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/LawishBhatia2501/task-manager/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-MIT-5749dc)](LICENSE)

**[Open TaskFlow](https://taskflow-lawish.vercel.app/login)** · [Quick start](#quick-start) · [Screenshots](#screenshots) · [API](#api) · [Testing](#testing) · [Deployment](#deployment)
</div>

![TaskFlow dashboard with upcoming work, priority, due dates, completion and workload](docs/dashboard.png)

## About the project

TaskFlow helps teams assign work and track deadlines across projects. **My tasks** brings your assignments into one list, and the dashboard uses the same [visibility rules](backend/src/services/TaskService.js) to show what needs attention.

[Create an account](https://taskflow-lawish.vercel.app/register) to start with an empty workspace. The hosted app stores projects and tasks in Neon PostgreSQL. The screenshots show sample data.

- **Dashboard** shows upcoming work, overdue items, completion percentage, and tasks per assignee. Select a metric to open its filtered list.
- **Projects** lets an admin add registered teammates by email, assign work, and remove members. Removing a member clears their assignments without deleting the tasks.
- **List and board** show the same work in two layouts. Search by task, project, or person. Change a status directly from a card or row.

| Project permission | Admin | Member |
| --- | --- | --- |
| View project tasks and team | Yes | Yes |
| Update status | Any task | Assigned tasks only |
| Create, edit, assign, delete tasks | Yes | No |
| Manage membership | Yes | No |

## Screenshots

The [browser tests](frontend/e2e/layout.spec.js) generate these screenshots with sample accounts and projects.

![Three-column project board and team controls](docs/board.png)

<details>
<summary>Sign-in and mobile dashboard</summary>

![Sign-in screen](docs/login.png)
<img src="docs/mobile.png" width="320" alt="Mobile dashboard showing upcoming tasks and progress">

</details>

## Quick start

Use Node.js 24, npm, and Docker Compose v2. Run these commands from the repository root.

```sh
git clone https://github.com/LawishBhatia2501/task-manager.git
cd task-manager
npm run setup
docker compose up -d --wait
npm run build
npm start
```

Open [TaskFlow](http://localhost:3000) and check [API health](http://localhost:3000/api/health). The app and API share one server. MongoDB runs on loopback port 27018 with a persistent Docker volume. To reuse an existing database, set `MONGODB_URI` in `backend/.env` before starting the app.

1. Create an account and select **New project**.
2. Register a second account in a private window. In the first window, select **Add member** and enter the second email.
3. Create a task, assign it to the second account, then open **My tasks** in the private window. Move the task to **Done** and return to the admin dashboard.

By default, development sessions expire on API restart. Set a private `JWT_SECRET` in `backend/.env` to keep sessions valid. See [backend settings](backend/.env.example).

### Development

For live reload, stop the combined server and run these commands in separate terminals with MongoDB running.

```sh
npm run dev --prefix backend
npm run dev --prefix frontend
```

Vite serves React on port 3001 and proxies `/api` to Express on port 3000. The [React client](frontend/src) uses React Router, Axios, Lucide icons and locally bundled fonts. The [Express API](backend/src) uses Mongoose, bcrypt, signed JWTs and request validation. The server enforces project access on each operation. Dates use UTC calendar days, so a task due today becomes overdue tomorrow.

## API

Send JSON and include `Authorization: Bearer <token>` on protected routes. Register and login return a user and token.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Database readiness |
| POST | `/api/auth/register`, `/api/auth/login` | Create an account or sign in |
| GET | `/api/auth/me` | Current user |
| GET, POST | `/api/projects` | List projects or create one |
| POST | `/api/projects/:id/members` | Add by `userEmail` |
| DELETE | `/api/projects/:id/members/:userId` | Remove a member |
| GET, POST | `/api/tasks` | List or create tasks. Use `?projectId=…` for a project board |
| PUT, DELETE | `/api/tasks/:id` | Replace task details or delete |
| PUT | `/api/tasks/:id/assign`, `/api/tasks/:id/status` | Set `assigneeId` or `status` |
| GET | `/api/dashboard/metrics` | Totals, status, workload and overdue count |

## Testing

Start the Compose database first. By default the suites use temporary MongoDB databases and clean them up after each run. [CI](.github/workflows/ci.yml) also runs the API and browser suites on PostgreSQL. To repeat those runs locally, give each suite a separate, empty database via `TEST_POSTGRES_URL`. Use disposable databases because the tests write fixtures.

```sh
npm test
npm run build
cd frontend
npx playwright install chromium
cd ..
npm run e2e
```

[API tests](backend/test/api.test.js) cover authentication, mixed roles, deadlines, membership changes and task mutations. [Playwright tests](frontend/e2e) exercise separate admin and member sessions, responsive layouts, filters, and the board against the built application. Set `SCREENSHOTS=1` when running the browser tests to refresh the images.

## Deployment

### Vercel

Use the repository root with the **Other** preset and keep the build settings in [vercel.json](vercel.json). The React bundle and Express function share one origin. The frontend uses `/api` by default. For projects rooted in `frontend/`, enable source files outside the root directory. If the backend directory is missing, the build uses the matching public Git commit identified by `VERCEL_GIT_COMMIT_SHA`.

Set a strong random `JWT_SECRET` for production. Choose one database in the Vercel project settings.

- **PostgreSQL** · Connect Neon and set the pooled connection string as `DATABASE_URL`. The [storage adapter](backend/src/config/postgres.js) creates its table and indexes on first use. It stores records as JSONB and evaluates some filters in Node.js, so large workspaces may need additional SQL indexes and query changes.
- **MongoDB** · Set `MONGODB_URI` to a hosted MongoDB connection string. An explicit MongoDB connection takes precedence over `DATABASE_URL`.

Switching databases does not migrate data. Leave `VITE_API_URL` and `FRONTEND_URL` unset for a single origin. Redeploy after changing environment variables. Keep preview databases and secrets separate from production.

The [production smoke test](.github/workflows/production.yml) checks the dashboard route, compiled bundle, database health, and anonymous access restrictions after each linked production deployment. It can also be run manually from GitHub Actions.

### Node service

For a single Node service, use the repository root, build with `npm run setup && npm run build` and start with `npm start`. Set `NODE_ENV=production`, a private `JWT_SECRET` and either `DATABASE_URL` for PostgreSQL or `MONGODB_URI` for MongoDB. The server also accepts Railway's `MONGO_URL` and the host's `PORT`. Use HTTPS and configure the health check at `/api/health`.

For separate services, set `VITE_API_URL` to the full backend URL including `/api` **before building** the frontend. Set `FRONTEND_URL` to the frontend origin on the backend. Keep database credentials and signing keys out of the client.

## License

[MIT](LICENSE). The original copyright notice is preserved.
