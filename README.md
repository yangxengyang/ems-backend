# EMS Backend — Employee Attendance & Leave Management System

ລະບົບ Backend API ສຳລັບຈັດການພະນັກງານ, ກະເຮັດວຽກ, ການລົງເວລາເຂົ້າ-ອອກວຽກ (Attendance) ແລະ ການລາພັກ (Leave Management) ພັດທະນາດ້ວຍ **NestJS 12 (ESM)** ແລະ **MySQL 8.0+**.

## Tech Stack

- **Framework:** NestJS 12 (`@nestjs/core`, ESM, Node.js 20+)
- **Database & ORM:** MySQL 8.0+ (`mysql2`) + `@nestjs/typeorm` (Migrations-based, `synchronize: false`)
- **Validation & Config:** `zod` + `StandardSchemaValidationPipe` + `@nestjs/config`
- **Auth & RBAC:** `@nestjs/authentication` (Timing-safe scrypt + Bearer JWT) & `@nestjs/authorization` (`@Policy()`, deny-by-default)
- **Docs, Health & Security:** `@nestjs/swagger` (`/docs`), `@nestjs/terminus` (`/health`, `/ready`), `@nestjs/throttler`, `@nestjs/schedule`
- **Testing & Linting:** Vitest (`npm test`, `npm run test:e2e`) & `oxlint --type-aware`

## ການຕິດຕັ້ງ ແລະ ເລີ່ມຕົ້ນໃຊ້ງານ (Quick Start)

1. **ສຳເນົາໄຟລ໌ `.env` ແລະ ຕັ້ງຄ່າ MySQL 8.0+:**

```bash
cp .env.example .env
```

ແກ້ໄຂຄ່າ `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE` ແລະ `JWT_SECRET` (ຢ່າງໜ້ອຍ 32 ຕົວອັກສອນ) ໃນ `.env`, ແລະ ສ້າງ Database ໃນ MySQL (`CREATE DATABASE ems_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`).

2. **ລັນ Migrations ແລະ Seed ຂໍ້ມູນເລີ່ມຕົ້ນ (Roles, Leave Types, Standard Shift, Admin User):**

```bash
npm run db:seed
```

*(ຫຼື ລັນສະເພາະ migration ດ້ວຍ `npm run migration:run`)*

3. **ເປີດເຊີບເວີໂໝດພັດທະນາ:**

```bash
npm run start:dev
```

- **API Base URL:** `http://localhost:3000/api`
- **Swagger OpenAPI UI:** `http://localhost:3000/docs`
- **Health / Readiness:** `http://localhost:3000/health` ແລະ `http://localhost:3000/ready`

## ຄຳສັ່ງກວດສອບ ແລະ ທົດສອບ

```bash
# Compile TypeScript
npm run build

# Type-aware Linting
npm run lint

# Unit Tests
npm test

# End-to-End (E2E) Tests
npm run test:e2e
```

## ການເຊື່ອມຕໍ່ NestJS Observe (Production Telemetry)

ສຳລັບຕິດຕາມ Traces, Errors, Logs ແລະ Metrics ໃນ Production ສາມາດເຊື່ອມຕໍ່ດ້ວຍຄຳສັ່ງ:

```bash
npx @nestjs/observe link
```
