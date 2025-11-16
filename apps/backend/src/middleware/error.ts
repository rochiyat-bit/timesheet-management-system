import { Context } from 'hono';
import { ZodError } from 'zod';

export async function errorHandler(err: Error, c: Context) {
  console.error('Error:', err);

  if (err instanceof ZodError) {
    return c.json(
      {
        error: 'Validation Error',
        details: err.errors.map((e) => ({
          path: e.path.join('.'),
          message: e.message,
        })),
      },
      400
    );
  }

  return c.json(
    {
      error: process.env.NODE_ENV === 'production'
        ? 'Internal Server Error'
        : err.message,
    },
    500
  );
}
