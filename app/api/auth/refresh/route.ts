import { prisma } from "@/lib/prisma";
import { verifyToken } from "@/lib/auth";
import { fail, json, options, readJson } from "@/lib/http";
import crypto from "crypto";

export const OPTIONS = options;

const REFRESH_TOKEN_DAYS = 7;

/**
 * Generate refresh token (random 32 byte hex).
 */
function generateRefreshToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * POST /api/auth/refresh
 * Exchange refresh token untuk access token baru.
 */
export async function POST(req: Request) {
  try {
    const body = await readJson<{ refreshToken?: string }>(req);
    const refreshToken = body.refreshToken?.trim();
    
    if (!refreshToken) {
      return fail('Refresh token wajib', 400);
    }

    // Cari token di DB
    const stored = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: true },
    });

    if (!stored) {
      return fail('Refresh token invalid', 401);
    }

    // Cek expire
    if (new Date() > stored.expiresAt) {
      // Hapus token expired
      await prisma.refreshToken.delete({ where: { id: stored.id } });
      return fail('Refresh token expired', 401);
    }

    // Issue access token baru
    const { signToken } = await import('@/lib/auth');
    const accessToken = await signToken({
      id: stored.user.id,
      username: stored.user.username,
      role: stored.user.role,
    });

    return json({ accessToken });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Refresh gagal';
    return fail(msg, 500);
  }
}

/**
 * DELETE /api/auth/refresh
 * Revoke refresh token (logout).
 */
export async function DELETE(req: Request) {
  try {
    const body = await readJson<{ refreshToken?: string }>(req);
    const refreshToken = body.refreshToken?.trim();
    
    if (!refreshToken) {
      return fail('Refresh token wajib', 400);
    }

    await prisma.refreshToken.deleteMany({
      where: { token: refreshToken },
    });

    return json({ message: 'Logout berhasil' });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Logout gagal';
    return fail(msg, 500);
  }
}

export { generateRefreshToken, REFRESH_TOKEN_DAYS };
