import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { createHmac, timingSafeEqual } from 'crypto';
import { resolveSupabaseConfig } from '../config/supabase-env';
import { LoginDto } from './dto/login.dto';

const LOCAL_TOKEN_TTL_MS = 8 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  private supabase: SupabaseClient | null = null;
  private localAdminEmail: string | null = null;
  private localAdminPassword: string | null = null;
  private localTokenSecret: string;

  constructor(private config: ConfigService) {
    const env = this.config.get<Record<string, string | undefined>>('env') ?? {};
    const merged = { ...process.env, ...env };

    try {
      const { url, serviceKey } = resolveSupabaseConfig(merged, {
        useServiceRole: false,
      });

      this.supabase = createClient(url, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
    } catch {
      this.supabase = null;
    }

    this.localAdminEmail = merged.LOCAL_ADMIN_EMAIL?.trim().toLowerCase() || null;
    this.localAdminPassword = merged.LOCAL_ADMIN_PASSWORD || null;
    this.localTokenSecret =
      merged.LOCAL_AUTH_SECRET || 'igreja-local-dev-auth-secret';
  }

  private getAuthEmail(payload: Partial<LoginDto>) {
    const email = payload.email?.trim().toLowerCase();
    if (!email) {
      return null;
    }

    return email;
  }

  private signLocalToken(email: string): string {
    const payload = Buffer.from(
      JSON.stringify({ email, exp: Date.now() + LOCAL_TOKEN_TTL_MS }),
    ).toString('base64url');
    const sig = createHmac('sha256', this.localTokenSecret)
      .update(payload)
      .digest('base64url');
    return `local.${payload}.${sig}`;
  }

  private verifyLocalToken(token: string): string | null {
    if (!token.startsWith('local.')) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [, payload, sig] = parts;
    const expected = createHmac('sha256', this.localTokenSecret)
      .update(payload)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    try {
      const decoded = JSON.parse(
        Buffer.from(payload, 'base64url').toString('utf-8'),
      ) as { email?: string; exp?: number };
      if (!decoded.email || !decoded.exp || decoded.exp < Date.now()) {
        return null;
      }
      return decoded.email;
    } catch {
      return null;
    }
  }

  private safeEqual(a: string, b: string): boolean {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
  }

  async login({ email, password }: LoginDto) {
    const authEmail = this.getAuthEmail({ email });

    if (!authEmail || !password?.trim()) {
      throw new UnauthorizedException('Email e senha são obrigatórios.');
    }

    if (this.supabase) {
      const { data, error } = await this.supabase.auth.signInWithPassword({
        email: authEmail,
        password,
      });

      if (error || !data.session || !data.user?.email) {
        console.error('Supabase login error:', error);
        throw new UnauthorizedException(
          error?.message ?? 'Email ou senha inválidos.',
        );
      }

      return {
        accessToken: data.session.access_token,
        user: {
          id: data.user.id,
          email: data.user.email,
          role: 'admin',
        },
      };
    }

    if (this.localAdminEmail && this.localAdminPassword) {
      if (
        this.safeEqual(authEmail, this.localAdminEmail) &&
        this.safeEqual(password, this.localAdminPassword)
      ) {
        return {
          accessToken: this.signLocalToken(this.localAdminEmail),
          user: {
            id: 'local-admin',
            email: this.localAdminEmail,
            role: 'admin',
          },
        };
      }
      throw new UnauthorizedException('Email ou senha inválidos.');
    }

    throw new UnauthorizedException(
      'Autenticação não configurada (configure Supabase ou LOCAL_ADMIN_EMAIL/LOCAL_ADMIN_PASSWORD).',
    );
  }

  async me(token: string) {
    if (this.supabase) {
      const { data, error } = await this.supabase.auth.getUser(token);

      if (error || !data.user?.email) {
        throw new UnauthorizedException('Sessão inválida ou expirada.');
      }

      return {
        id: data.user.id,
        email: data.user.email,
        role: 'admin',
      };
    }

    const localEmail = this.verifyLocalToken(token);
    if (localEmail && this.localAdminEmail && localEmail === this.localAdminEmail) {
      return {
        id: 'local-admin',
        email: localEmail,
        role: 'admin',
      };
    }

    throw new UnauthorizedException('Sessão inválida ou expirada.');
  }
}
