import { Context, Next } from 'hono';
import { verifyToken, JWTPayload } from '../utils/jwt';
import { UserRole } from '@prisma/client';

export type AuthContext = {
  Variables: {
    user: JWTPayload;
  };
};

export async function authMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized - No token provided' }, 401);
  }

  const token = authHeader.substring(7);

  try {
    const payload = verifyToken(token);
    c.set('user', payload);
    await next();
  } catch (error) {
    return c.json({ error: 'Unauthorized - Invalid token' }, 401);
  }
}

export function roleGuard(...allowedRoles: UserRole[]) {
  return async (c: Context, next: Next) => {
    const user = c.get('user') as JWTPayload;

    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    if (!allowedRoles.includes(user.role as UserRole)) {
      return c.json({ error: 'Forbidden - Insufficient permissions' }, 403);
    }

    await next();
  };
}
