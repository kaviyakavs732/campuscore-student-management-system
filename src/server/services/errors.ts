export class AppError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode: number, options?: ErrorOptions) {
    super(message, options);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
  }
}

export class ConflictError extends AppError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 409, options);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 404, options);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 401, options);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 403, options);
  }
}

export class DatabaseQueryError extends AppError {
  constructor(message = 'Database operation failed. Please try again later.', options?: ErrorOptions) {
    super(message, 500, options);
  }
}

export function isPgUniqueViolation(error: unknown): { isUnique: boolean; detail?: string } {
  if (!error || typeof error !== 'object') {
    return { isUnique: false };
  }
  const pgErr = error as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } };
  const code = pgErr.code ?? pgErr.cause?.code;
  const constraint = pgErr.constraint ?? pgErr.cause?.constraint;
  return {
    isUnique: code === '23505',
    detail: constraint,
  };
}
