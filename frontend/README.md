# Little Oak School Portal

A responsive React and TypeScript school portal prototype for school
administrators, teachers, students, and parents. The portal uses Tailwind CSS,
Framer Motion, and Material Symbols.

## Run locally

```sh
npm install
npm run dev
```

## Validate

```sh
npm run build
npm run lint
```

## Demo roles

Use **Switch demo role** in the top-right corner to preview each workspace:

- **Administrator:** school overview, students, staff, classes, attendance,
  announcements, finance, messages, and workspace settings.
- **Teacher:** assigned classes, attendance register, assignments and grading,
  schedule, messages, and announcements.
- **Student:** personal schedule, assignments, progress, attendance, fees, and
  school updates.
- **Parent:** family overview, children’s progress, attendance, fees, messages,
  and school updates.

Student and staff records, fee information, messages, and announcements are
sample data held in the frontend. Form and payment controls are demo-only; no
data is sent to a server or persisted between page reloads.

## Portal routes

The Figma-inspired public school website is the landing page at `/`. Use the
**School portal** link to open `/signin`, or visit `/signup` to preview the
demo profile form. These forms do not authenticate or create real accounts.
The portal uses React Router and supports direct navigation to:

- `/`, `/signin`, `/signup`, and `/overview`
- `/students`, `/classes`, `/attendance`, `/assignments`
- `/messages`, `/announcements`, `/fees`, and `/settings`
- `/staff`, `/schedule`, and `/grades` for the role-specific workspaces

The public website is available at `/`; the portal top bar links back to it.
On the classes page, select a class to review its student records and open a
student profile or conversation. The messages page shows a WhatsApp-inspired
chat list of the other demo roles; select a person to open a conversation and
send messages in the current page session. Chats are frontend-only and are not
saved or shared with other users.

## Project structure

- `src/App.tsx` — React Router, portal shell, and role state.
- `src/components/` — shared navigation, headings, icons, and dashboard
  widgets.
- `src/pages/` — focused route page components and their page descriptions.
- `src/lib/schoolData.ts` — typed demo roles, navigation, and sample records.
- `src/types/school.ts` — shared role, navigation, and record types.
