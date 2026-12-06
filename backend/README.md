# Little Oak School backend

The backend runs as one Node.js/Express monolith. Authentication, school
management, fees, payments, and Socket.IO share the same process, PostgreSQL
database, and Prisma client. The `src` folder contains all backend application
modules.

## Local setup

1. Copy `.env.example` to `.env` and configure `DATABASE_URL`, a strong
   `JWT_SECRET`, and any email, WebAuthn, or payment-provider settings you use.
2. Install dependencies with `npm install`.
3. Generate the Prisma client and apply the schema with
   `npm run db:generate` and `npm run db:push`.
4. Start the server with `npm run dev`. It listens on `PORT` (default `4000`).

Use `npm run build` and `npm start` for a production build. `npm run
db:seed-admin`, `npm run db:seed-fee-types`, and `npm run db:seed-test-data`
run the corresponding explicit seed scripts.

## API

- `/api/auth`: login, password recovery, account management, and profiles
- `/api/users`, `/api/students`, `/api/teachers`, `/api/parents`: school
  accounts and directories
- `/api/classes`, `/api/subjects`, `/api/class-subjects`, `/api/enrollments`:
  school setup and enrollment
- `/api/attendance`, `/api/assignments`, `/api/grades`, `/api/papers`:
  attendance and academic records
- `/api/fees`, `/api/payments`: fee assessments, checkout, callbacks, and
  payment records
- `/api/conversations`, `/api/announcements`, `/api/payouts`, `/api/dashboard`,
  `/api/emails`: communication and administration
- `/health`: process health check

The EasyPaisa callback at `/api/payments/callback/easypaisa` is unauthenticated
by design; its signature, amount, and currency are verified before a payment
is recorded. Other payment and school routes require a valid JWT. Socket.IO
is hosted on the same port.

## Configuration notes

- `DATABASE_URL` points to the shared PostgreSQL database described by
  `prisma/schema.prisma`.
- `JWT_SECRET` must be the same secret used to sign access tokens.
- `CLIENT_URL` controls browser CORS and password-reset links.
- `API_PUBLIC_URL` is used when generating payment-provider callback URLs.
- Set Resend credentials only when email features are enabled. EasyPaisa
  checkout requires `PK_PAY_ENVIRONMENT` and the `EASYPAISA_*` credentials.
- `CLOUDINARY_CLOUD_NAME` is required for profile-image URL validation.

The root `Dockerfile` builds and runs this same monolith on port `4000`.
