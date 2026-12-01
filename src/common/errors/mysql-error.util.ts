import { BadRequestException, ConflictException } from '@nestjs/common';

interface DriverErrorLike {
  code?: string;
  errno?: number;
  sqlMessage?: string;
  message?: string;
  driverError?: DriverErrorLike;
  cause?: DriverErrorLike;
}

function extractDriverError(error: unknown): DriverErrorLike | null {
  let current = error as DriverErrorLike | undefined;
  while (current) {
    if (current.code || typeof current.errno === 'number') {
      return current;
    }
    current = current.driverError ?? current.cause;
  }
  return null;
}

export function isMysqlDuplicateError(error: unknown): boolean {
  const driver = extractDriverError(error);
  return (
    driver?.code === 'ER_DUP_ENTRY' ||
    driver?.errno === 1062 ||
    driver?.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    driver?.code === '23505'
  );
}

export function isMysqlForeignKeyMissingParentError(error: unknown): boolean {
  const driver = extractDriverError(error);
  return (
    driver?.code === 'ER_NO_REFERENCED_ROW_2' ||
    driver?.code === 'ER_NO_REFERENCED_ROW' ||
    driver?.errno === 1452 ||
    driver?.code === '23503'
  );
}

export function isMysqlForeignKeyReferencedError(error: unknown): boolean {
  const driver = extractDriverError(error);
  return (
    driver?.code === 'ER_ROW_IS_REFERENCED_2' ||
    driver?.code === 'ER_ROW_IS_REFERENCED' ||
    driver?.errno === 1451
  );
}

export function rethrowMysqlConstraintError(
  error: unknown,
  messages: {
    duplicate?: string;
    invalidReference?: string;
    inUse?: string;
  } = {},
): never {
  if (isMysqlDuplicateError(error)) {
    throw new ConflictException(messages.duplicate ?? 'Record with unique value already exists');
  }
  if (isMysqlForeignKeyMissingParentError(error)) {
    throw new BadRequestException(
      messages.invalidReference ?? 'Referenced related record does not exist',
    );
  }
  if (isMysqlForeignKeyReferencedError(error)) {
    throw new ConflictException(
      messages.inUse ?? 'Record cannot be deleted because it is referenced by other records',
    );
  }
  throw error;
}
