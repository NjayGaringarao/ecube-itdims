# eCube ITDIMS

eCube ITDIMS is an IT device inventory and deployment management application for eCube Solutions. It helps staff manage users, equipment, equipment bundles, room deployments, and the history of system activity.

## Technology

- Next.js App Router, React, and TypeScript
- Tailwind CSS, Radix UI, and Lucide icons
- React Konva for the deployment map
- Supabase for PostgreSQL, authentication, and file storage

## Run locally

### Prerequisites

- Node.js 20.9 or later and npm
- Docker for the local Supabase services

### Setup

1. Clone the repository and enter its directory:

   ```sh
   git clone https://github.com/NjayGaringarao/ecube-itdims.git
   cd ecube-itdims
   ```

2. Install dependencies and create your local environment file:

   ```sh
   npm install
   cp .env.example .env.local
   ```

3. Start the local Supabase services and apply the database migrations:

   ```sh
   npx supabase start
   npx supabase status
   npx supabase migration up --local
   ```

   Copy the local API URL and publishable key reported by `supabase status` into `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`.

4. Provision a local administrator account by following the [authentication setup guide](docs/backend-implementation-plans/authentication-setup.md).

5. Start the application:

   ```sh
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) and sign in with the account you provisioned.

For database development conventions, see the [Supabase README](supabase/README.md). For standalone maintenance commands, see the [maintenance operations guide](scripts/maintenance/OPERATIONS.md).
