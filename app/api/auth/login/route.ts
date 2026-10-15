import { prisma } from "@/lib/prisma";
import { checkPassword, signToken } from "@/lib/auth";
import { fail, json, options, readJson } from "@/lib/http";
import { rateLimit, getClientIP } from "@/lib/rate-limit";

export const OPTIONS = options;

export async function POST(req: Request) {
  try {
    // Rate limit: 5 percobaan per IP per 15 menit
    const ip = getClientIP(req);
    const limit = rateLimit(ip, 5, 15 * 60 * 1000);
    
    if (!limit.allowed) {
      const waitMinutes = Math.ceil((limit.resetAt - Date.now()) / 60000);
      return fail(`Terlalu banyak percobaan login. Coba lagi dalam ${waitMinutes} menit`, 429);
    }

    const body = await readJson<{ username?: string; password?: string }>(req);
    const username = body.username?.trim();
    const password = body.password ?? "";
    if (!username || !password) return fail("username/password wajib");
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) return fail("Login gagal", 401);
    const ok = await checkPassword(password, user.passwordHash);
    if (!ok) return fail("Login gagal", 401);
    
    // Generate access token + refresh token
    const token = await signToken({ id: user.id, username: user.username, role: user.role });
    const { generateRefreshToken, REFRESH_TOKEN_DAYS } = await import('../refresh/route');
    const refreshToken = generateRefreshToken();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_DAYS);
    
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        token: refreshToken,
        expiresAt,
      },
    });
    
    return json({ 
      token, 
      refreshToken,
      user: { id: user.id, username: user.username, role: user.role } 
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "login gagal";
    return fail(msg, 500);
  }
}
