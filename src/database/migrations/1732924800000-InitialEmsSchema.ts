import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialEmsSchema1732924800000 implements MigrationInterface {
  name = 'InitialEmsSchema1732924800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE \`roles\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`name\` varchar(50) NOT NULL,
        \`description\` varchar(255) NULL,
        \`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_roles_name\` (\`name\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE \`users\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`role_id\` int NOT NULL,
        \`email\` varchar(150) NOT NULL,
        \`password\` varchar(255) NOT NULL,
        \`is_active\` tinyint(1) NOT NULL DEFAULT 1,
        \`last_login_at\` datetime NULL,
        \`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_users_email\` (\`email\`),
        KEY \`idx_users_role_id\` (\`role_id\`),
        KEY \`idx_users_is_active\` (\`is_active\`),
        CONSTRAINT \`fk_users_role_id\` FOREIGN KEY (\`role_id\`) REFERENCES \`roles\` (\`id\`) ON DELETE RESTRICT ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE \`departments\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`name\` varchar(100) NOT NULL,
        \`description\` text NULL,
        \`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_departments_name\` (\`name\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE \`positions\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`name\` varchar(100) NOT NULL,
        \`description\` text NULL,
        \`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_positions_name\` (\`name\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE \`work_schedules\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`name\` varchar(100) NOT NULL,
        \`start_time\` time NOT NULL,
        \`end_time\` time NOT NULL,
        \`crosses_midnight\` tinyint(1) NOT NULL DEFAULT 0,
        \`grace_minutes\` smallint NOT NULL DEFAULT 0,
        \`break_minutes\` smallint NOT NULL DEFAULT 60,
        \`is_active\` tinyint(1) NOT NULL DEFAULT 1,
        \`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_work_schedules_name\` (\`name\`),
        KEY \`idx_work_schedules_is_active\` (\`is_active\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE \`employees\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`user_id\` int NULL,
        \`department_id\` int NULL,
        \`position_id\` int NULL,
        \`schedule_id\` int NULL,
        \`employee_code\` varchar(50) NOT NULL,
        \`first_name\` varchar(100) NOT NULL,
        \`last_name\` varchar(100) NOT NULL,
        \`gender\` varchar(10) NULL,
        \`phone\` varchar(30) NULL,
        \`email\` varchar(150) NULL,
        \`address\` text NULL,
        \`hire_date\` date NOT NULL,
        \`employment_status\` varchar(20) NOT NULL DEFAULT 'Active',
        \`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_employees_user_id\` (\`user_id\`),
        UNIQUE KEY \`uq_employees_employee_code\` (\`employee_code\`),
        UNIQUE KEY \`uq_employees_email\` (\`email\`),
        KEY \`idx_employees_department_id\` (\`department_id\`),
        KEY \`idx_employees_position_id\` (\`position_id\`),
        KEY \`idx_employees_schedule_id\` (\`schedule_id\`),
        KEY \`idx_employees_employment_status\` (\`employment_status\`),
        CONSTRAINT \`fk_employees_user_id\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE SET NULL ON UPDATE CASCADE,
        CONSTRAINT \`fk_employees_department_id\` FOREIGN KEY (\`department_id\`) REFERENCES \`departments\` (\`id\`) ON DELETE SET NULL ON UPDATE CASCADE,
        CONSTRAINT \`fk_employees_position_id\` FOREIGN KEY (\`position_id\`) REFERENCES \`positions\` (\`id\`) ON DELETE SET NULL ON UPDATE CASCADE,
        CONSTRAINT \`fk_employees_schedule_id\` FOREIGN KEY (\`schedule_id\`) REFERENCES \`work_schedules\` (\`id\`) ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE \`holidays\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`holiday_date\` date NOT NULL,
        \`name\` varchar(150) NOT NULL,
        \`is_recurring\` tinyint(1) NOT NULL DEFAULT 0,
        \`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_holidays_holiday_date\` (\`holiday_date\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE \`attendance\` (
        \`id\` bigint NOT NULL AUTO_INCREMENT,
        \`employee_id\` int NOT NULL,
        \`schedule_id\` int NULL,
        \`work_date\` date NOT NULL,
        \`clock_in_at\` datetime NULL,
        \`clock_out_at\` datetime NULL,
        \`status\` varchar(20) NOT NULL DEFAULT 'Present',
        \`late_minutes\` int NOT NULL DEFAULT 0,
        \`worked_minutes\` int NOT NULL DEFAULT 0,
        \`notes\` varchar(255) NULL,
        \`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_attendance_employee_work_date\` (\`employee_id\`, \`work_date\`),
        KEY \`idx_attendance_schedule_id\` (\`schedule_id\`),
        KEY \`idx_attendance_work_date\` (\`work_date\`),
        KEY \`idx_attendance_status\` (\`status\`),
        CONSTRAINT \`fk_attendance_employee_id\` FOREIGN KEY (\`employee_id\`) REFERENCES \`employees\` (\`id\`) ON DELETE RESTRICT ON UPDATE CASCADE,
        CONSTRAINT \`fk_attendance_schedule_id\` FOREIGN KEY (\`schedule_id\`) REFERENCES \`work_schedules\` (\`id\`) ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE \`leave_types\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`name\` varchar(100) NOT NULL,
        \`code\` varchar(30) NOT NULL,
        \`default_days\` decimal(5,1) NOT NULL DEFAULT 0.0,
        \`is_paid\` tinyint(1) NOT NULL DEFAULT 1,
        \`requires_approval\` tinyint(1) NOT NULL DEFAULT 1,
        \`is_active\` tinyint(1) NOT NULL DEFAULT 1,
        \`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_leave_types_name\` (\`name\`),
        UNIQUE KEY \`uq_leave_types_code\` (\`code\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE \`leave_balances\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`employee_id\` int NOT NULL,
        \`leave_type_id\` int NOT NULL,
        \`leave_year\` smallint NOT NULL,
        \`allocated_days\` decimal(5,1) NOT NULL DEFAULT 0.0,
        \`used_days\` decimal(5,1) NOT NULL DEFAULT 0.0,
        \`pending_days\` decimal(5,1) NOT NULL DEFAULT 0.0,
        \`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_leave_balances_emp_type_year\` (\`employee_id\`, \`leave_type_id\`, \`leave_year\`),
        KEY \`idx_leave_balances_leave_type_id\` (\`leave_type_id\`),
        KEY \`idx_leave_balances_leave_year\` (\`leave_year\`),
        CONSTRAINT \`fk_leave_balances_employee_id\` FOREIGN KEY (\`employee_id\`) REFERENCES \`employees\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT \`fk_leave_balances_leave_type_id\` FOREIGN KEY (\`leave_type_id\`) REFERENCES \`leave_types\` (\`id\`) ON DELETE RESTRICT ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE \`leave_requests\` (
        \`id\` bigint NOT NULL AUTO_INCREMENT,
        \`employee_id\` int NOT NULL,
        \`leave_type_id\` int NOT NULL,
        \`start_date\` date NOT NULL,
        \`end_date\` date NOT NULL,
        \`total_days\` decimal(5,1) NOT NULL,
        \`reason\` text NULL,
        \`status\` varchar(20) NOT NULL DEFAULT 'Pending',
        \`reviewed_by\` int NULL,
        \`reviewed_at\` datetime NULL,
        \`review_note\` varchar(255) NULL,
        \`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        KEY \`idx_leave_requests_employee_status\` (\`employee_id\`, \`status\`),
        KEY \`idx_leave_requests_leave_type_id\` (\`leave_type_id\`),
        KEY \`idx_leave_requests_date_range\` (\`start_date\`, \`end_date\`),
        KEY \`idx_leave_requests_status\` (\`status\`),
        KEY \`idx_leave_requests_reviewed_by\` (\`reviewed_by\`),
        CONSTRAINT \`fk_leave_requests_employee_id\` FOREIGN KEY (\`employee_id\`) REFERENCES \`employees\` (\`id\`) ON DELETE RESTRICT ON UPDATE CASCADE,
        CONSTRAINT \`fk_leave_requests_leave_type_id\` FOREIGN KEY (\`leave_type_id\`) REFERENCES \`leave_types\` (\`id\`) ON DELETE RESTRICT ON UPDATE CASCADE,
        CONSTRAINT \`fk_leave_requests_reviewed_by\` FOREIGN KEY (\`reviewed_by\`) REFERENCES \`users\` (\`id\`) ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`leave_requests\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`leave_balances\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`leave_types\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`attendance\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`holidays\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`employees\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`work_schedules\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`positions\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`departments\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`users\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`roles\``);
  }
}
