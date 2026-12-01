# ແຜນສ້າງ Employee Attendance and Leave Management System

## ຈຸດປະສົງ

ພັດທະນາ backend ສຳລັບຈັດການພະນັກງານ, ການລົງເວລາ ແລະການລາ ໂດຍໃຊ້ schema DBML ທີ່ໃຫ້ມາເປັນພື້ນຖານ. ເອກະສານຕົ້ນສະບັບແມ່ນ DBML ສຳລັບ dbdiagram.io, ບໍ່ແມ່ນ SQL ທີ່ run ໄດ້ໂດຍກົງ.

## ສະພາບປັດຈຸບັນ

- Repo ເປັນ NestJS 12 starter ທີ່ຍັງມີແຕ່ sample app/controller/service.
- ຍັງບໍ່ມີ database integration ຫຼື ORM ໃນ dependencies.
- ແຜນນີ້ຍັງບໍ່ໄດ້ສ້າງ schema, API ຫຼື code ໃດໆ.

## ແນວທາງດ້ານເຕັກນິກ

- Database: MySQL 8.
- ORM: TypeORM ຜ່ານ `@nestjs/typeorm` ແລະ MySQL driver `mysql2`.
- ສ້າງ/ປັບ schema ຜ່ານ migrations; ປິດ `synchronize` ເພື່ອບໍ່ໃຫ້ app ປ່ຽນ schema ໂດຍອັດຕະໂນມັດ.
- ຕັ້ງຄ່າ database ຜ່ານ environment variables ແລະກວດຄ່າຈຳເປັນຕອນເລີ່ມ app.
- ຈັດ business logic ໃນ services; controllers ຮັບ/ສົ່ງ HTTP requests ແລະ responses.
- ສ່ວນ authentication/authorization ໃຫ້ໃຊ້ NestJS first-party packages ຖ້າເໝາະກັບຮູບແບບ login ທີ່ຕົກລົງ; ໂຟນເດີ `auth/strategies` ເກັບ provider/adapter ສຳລັບວິທີຢືນຢັນຕົວຕົນ.
- ແຕ່ລະ feature ມີ module ຂອງຕົນ; controller ບໍ່ເຮັດ query ຫຼື business rules ໂດຍກົງ.

## ຂັ້ນຕອນການພັດທະນາ

### 1. ກຳນົດ business rules ແລະປັບ schema

ທົບທວນ 11 ຕາຕະລາງໃນ DBML ແລະຕັດສິນກົດການນັບວັນລາ, ຕາຕະລາງມື້ເຮັດວຽກ, ການອະນຸມັດ, ເຂດເວລາ ແລະການຮັກສາປະຫວັດ. ປັບ DBML ກ່ອນສ້າງ migration ຖ້າມີຈຸດທີ່ຕ້ອງເພີ່ມ.

### 2. ຕັ້ງຄ່າ database ແລະ migrations

- ເພີ່ມ TypeORM, MySQL driver ແລະ NestJS configuration.
- ຕັ້ງຄ່າ connection ຜ່ານ environment variables ແທນການຝັງ credentials ໃນ source code.
- ສ້າງ migration ເບື້ອງຕົ້ນສຳລັບ roles, users, departments, positions, work schedules, employees, holidays, attendance, leave types, leave balances ແລະ leave requests.
- ກຳນົດ foreign keys, unique constraints, indexes ແລະພຶດຕິກຳເມື່ອລຶບ record.

### 3. ສ້າງ feature modules ແລະ entities

ຈັດ code ຕາມ feature ໂດຍໃຊ້ folder structure ທີ່ລະບຸໄວ້ດ້ານລຸ່ມ. ແຕ່ລະ module ຮັບຜິດຊອບຕາຕະລາງ ແລະ business rules ໃນຂອບເຂດຂອງຕົນ; `common/` ໃຊ້ສະເພາະສິ່ງທີ່ໃຊ້ຮ່ວມກັນຫຼາຍ feature.

### 4. ພັດທະນາ authentication ແລະ employee administration

- `auth`: login, token/session validation, ແລະຕົວກວດການຢືນຢັນຕົວຕົນ.
- `users` ແລະ `roles`: ຈັດການບັນຊີ, ສະຖານະ active ແລະ role assignment.
- `employees`, `departments`, `positions`: ຈັດການຂໍ້ມູນ HR ແລະຄວາມສຳພັນລະຫວ່າງພະນັກງານ.
- `schedules`: ຈັດການກະ, grace period, break ແລະວັນເຮັດວຽກ.
- ເກັບ password ເປັນ hash ເທົ່ານັ້ນ; ບໍ່ສົ່ງ password hash ອອກທາງ response.
- ການກວດສິດໃຊ້ role/policy; ກວດ active status ຂອງ user ໃນຂະນະ authenticate.

### 5. ພັດທະນາ attendance

- ສ້າງ check-in/check-out API.
- ຄຳນວນການມາຊ້າຈາກ schedule ແລະ grace minutes.
- ຄຳນວນ worked minutes ໂດຍພິຈາລະນາ break ແລະ shift ຂ້າມທ່ຽງຄືນ.
- ກວດ holidays ແລະຮັກສາ unique rule ໜຶ່ງ attendance record ຕໍ່ employee ຕໍ່ work date.
- ກຳນົດ `work_date` ສຳລັບກະຂ້າມທ່ຽງຄືນໃຫ້ສອດຄ່ອງກັນ.

### 6. ພັດທະນາ leave workflow

- ສ້າງ API ສຳລັບສົ່ງ, ຍົກເລີກ ແລະກວດຄຳຂໍລາ.
- ຄຳນວນຈຳນວນມື້ລາຈາກວັນເຮັດວຽກ ແລະ holidays ຕາມກົດທີ່ຕົກລົງ.
- ເມື່ອສົ່ງຄຳຂໍ ໃຫ້ຈັດການ `pending_days`; ເມື່ອອະນຸມັດ ໃຫ້ຍ້າຍຈຳນວນຈາກ pending ໄປ used; ເມື່ອປະຕິເສດ/ຍົກເລີກ ໃຫ້ຄືນ pending.
- ເຮັດການກວດ balance ແລະປັບ balance ພາຍໃນ transaction ເພື່ອຮອງຮັບ requests ທີ່ເກີດພ້ອມກັນ.

### 7. ຈັດຮູບແບບ API ແລະການຕອບກັບ

- ກຳນົດ request validation, HTTP status codes ແລະຮູບແບບ error response ໃຫ້ສອດຄ່ອງກັນ.
- ຈັດການ pagination ໃນ endpoint ລາຍການທີ່ມີຂໍ້ມູນຫຼາຍ.
- ບໍ່ສົ່ງ password hash ຫຼືຂໍ້ມູນລັບອອກໃນ responses.
- `reports`: ສ້າງ read-only queries ສຳລັບລາຍງານ attendance, leave ແລະພະນັກງານ.
- `common/`: ເກັບ decorators, filters, interceptors ແລະ guards ທີ່ມີຜູ້ໃຊ້ຫຼາຍ module; ຫຼີກລ້ຽງການເອົາ business logic ຂອງ feature ໃດໜຶ່ງມາໄວ້ບ່ອນນີ້.

## ໜ້າທີ່ຂອງ folder ຕາມໂຄງສ້າງທີ່ກຳນົດ

```text
src/
├── auth/
│   ├── auth.module.ts
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   ├── guards/
│   └── strategies/
├── users/
├── roles/
├── employees/
├── departments/
├── positions/
├── schedules/
├── attendance/
├── leaves/
├── leave-types/
├── leave-balances/
├── holidays/
├── reports/
├── common/
│   ├── decorators/
│   ├── guards/
│   ├── filters/
│   └── interceptors/
├── database/
├── app.module.ts
└── main.ts
```

| Folder | ໜ້າທີ່ຫຼັກ |
| --- | --- |
| `auth/` | Login/logout ຫຼື token/session flow, authentication adapter/provider ແລະການຕັ້ງຄ່າ auth guards. |
| `users/` | User records, ການປິດ/ເປີດບັນຊີ ແລະການຜູກ user ກັບ role/employee. |
| `roles/` | Role records, role seeding ແລະ policies ຫຼືກົດການມອບສິດ. |
| `employees/` | ຂໍ້ມູນພະນັກງານ, employment status ແລະການຜູກ user, department, position ແລະ schedule. |
| `departments/`, `positions/` | CRUD ຂໍ້ມູນໜ່ວຍງານແລະຕຳແໜ່ງ. |
| `schedules/` | Work schedules, start/end, break, grace minutes ແລະວັນເຮັດວຽກ (ຕ້ອງເພີ່ມ schema ສຳລັບ weekday ຖ້າຈຳເປັນ). |
| `attendance/` | Check-in/check-out, ຄຳນວນສະຖານະ ແລະ worked/late minutes. |
| `leaves/` | Leave requests, ການອະນຸມັດ, ປະຕິເສດ ແລະຍົກເລີກ. |
| `leave-types/` | ປະເພດວັນລາ, ຈຳນວນວັນຕັ້ງຕົ້ນ ແລະກົດການອະນຸມັດ. |
| `leave-balances/` | ຍອດຈັດສັນ, ໃຊ້ແລ້ວ ແລະລໍຖ້າອະນຸມັດ; ຮອງຮັບ transaction ສຳລັບການປັບຍອດ. |
| `holidays/` | ລາຍການວັນພັກ ແລະການກວດ holiday ຕາມວັນ. |
| `reports/` | Read-only summaries/reports ທີ່ດຶງຂໍ້ມູນຈາກຫຼາຍ feature. |
| `common/decorators/` | Metadata/decorators ທີ່ໃຊ້ຊ້ຳຂ້າມ feature. |
| `common/guards/` | Guards ທົ່ວໄປທີ່ບໍ່ເປັນສ່ວນຂອງ auth adapter ໃດໜຶ່ງ. |
| `common/filters/` | Exception filters ສຳລັບຮູບແບບ error ກາງຂອງ API. |
| `common/interceptors/` | Interceptors ກາງ ເຊັ່ນ request/response metadata ໂດຍບໍ່ປ່ຽນ payload ໂດຍບໍ່ຈຳເປັນ. |
| `database/` | TypeORM root configuration, migrations ແລະ database-level setup. Entities ຢູ່ໃນ feature folders ຂອງແຕ່ລະຕາຕະລາງ. |
| `app.module.ts`, `main.ts` | ລວມ feature modules, database/config modules ແລະຕັ້ງຄ່າ global validation/prefix ຂອງ HTTP app. |

ແຕ່ລະ feature folder ຄວນມີ `*.module.ts`, `*.controller.ts`, `*.service.ts` ຕາມຈຳເປັນ, ພ້ອມ entity ແລະ DTO/schema ຂອງຕົນ. Controller ຮັບຜິດຊອບ HTTP ເທົ່ານັ້ນ; service ຖື business rules ແລະ query logic. ໃຫ້ validate request ເຂົ້າລະບົບດ້ວຍ schema/DTO ແລະສ້າງ response object ແທນການສົ່ງ ORM entity ອອກໂດຍກົງ.

## ລຳດັບການສ້າງ modules

1. `database/`, `roles/`, `users/`, `departments/`, `positions/`, `schedules/` ແລະ `leave-types/` — ພື້ນຖານ schema/config ແລະ reference data.
2. `employees/` ແລະ `auth/` — ຂໍ້ມູນພະນັກງານ, login ແລະ role authorization.
3. `holidays/` ແລະ `attendance/` — ກວດຕາຕະລາງກະແລະຄຳນວນເວລາ.
4. `leave-balances/` ແລະ `leaves/` — ຍອດລາ, ສົ່ງຄຳຂໍ ແລະອະນຸມັດແບບ transaction.
5. `reports/` — ລາຍງານລວມຈາກ employee, attendance ແລະ leave.
6. `common/` — ເພີ່ມສະເພາະສ່ວນຂ້າມ module ທີ່ເກີດຈິງ (validation, filter, decorator, interceptor, guard) ແລະລົງທະບຽນຜ່ານ `main.ts`/`AppModule` ຕາມຄວາມເໝາະສົມ.

ເພື່ອຫຼີກລ້ຽງ circular dependencies, ໃຫ້ module ສົ່ງອອກສະເພາະ provider ທີ່ feature ອື່ນຕ້ອງໃຊ້; ສຳລັບ query ຂ້າມ entity ໃຫ້ລົງທະບຽນ repository ທີ່ຈຳເປັນໃນ module ຂອງ query ນັ້ນ ແທນການ import module ກັນໄປມາ.

## ຈຸດຕ້ອງຕົກລົງກ່ອນລົງມື

1. **ວັນເຮັດວຽກ:** schema ປັດຈຸບັນບໍ່ລະບຸວັນໃນອາທິດ. ຖ້າມີຫຼາຍຕາຕະລາງວັນ ຄວນເພີ່ມ `work_schedule_days`.
2. **ວັນພັກຊ້ຳປະຈຳປີ:** `is_recurring` ພ້ອມ `holiday_date` ຍັງບໍ່ກຳນົດເດືອນ/ວັນສຳລັບປີຕໍ່ໆໄປ. ພິຈາລະນາເພີ່ມ recurrence month/day ຫຼືເກັບ occurrence ແຍກຕາມປີ.
3. **ການນັບວັນລາ:** ກຳນົດການນັບວັນພັກ, ວັນພັກສຸດອາທິດ, ວັນລາຂ້າມປີ ແລະຄວາມລະອຽດຂອງ `total_days` (ເຊັ່ນ ເຕັມມື້ ຫຼືເຄິ່ງມື້).
4. **ຜູ້ອະນຸມັດ:** ກຳນົດວ່າ HR/Admin ເທົ່ານັ້ນອະນຸມັດໄດ້ ຫຼືຕ້ອງຮອງຮັບຫົວໜ້າໂດຍເພີ່ມຄວາມສຳພັນ manager.
5. **ສະຖານະ user/employee:** ກຳນົດຜົນຕໍ່ການ login ເມື່ອ `users.is_active` ແລະ `employees.employment_status` ບໍ່ກົງກັນ.
6. **ວັນເວລາ:** ກຳນົດເຂດເວລາຂອງອົງກອນ ແລະໃຫ້ database/application ເກັບ timestamps ຢ່າງສອດຄ່ອງ.
7. **ການລຶບຂໍ້ມູນ:** ກຳນົດວ່າຈະຫ້າມລຶບ employee/type ທີ່ມີປະຫວັດ ຫຼືຈະໃຊ້ການປິດໃຊ້ງານແທນ.
8. **BIGINT/DECIMAL:** ກຳນົດຮູບແບບໃນ API ສຳລັບ attendance/leave request IDs ແລະຈຳນວນວັນລາ; MySQL driver ອາດສົ່ງຄ່າເຫຼົ່ານີ້ເປັນ string.

## ແຫຼ່ງອ້າງອີງ

- [NestJS TypeORM](https://docs.nestjs.com/data/typeorm) — MySQL integration, migrations ແລະການໃຊ້ `synchronize: false`.
- [NestJS Configuration](https://docs.nestjs.com/application/configuration) — environment variables ແລະການກວດຄ່າ configuration ຕອນເລີ່ມ app.
- [NestJS Features](https://docs.nestjs.com/) — ແນວທາງການແບ່ງ module/controller/service ແລະ request validation.
- [NestJS Authentication](https://docs.nestjs.com/security/authentication) ແລະ [Authorization](https://docs.nestjs.com/security/authorization) — authentication providers, guards ແລະ permission policies.
