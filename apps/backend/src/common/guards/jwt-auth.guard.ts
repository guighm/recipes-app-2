import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { eq } from 'drizzle-orm';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC } from '../decorators/public.decorator.js';
import { DRIZZLE, type Database } from '../../database/database.provider.js';
import { users } from '../../database/schema.js';
import type { AuthUser } from '../request-with-user.js';

interface TokenPayload {
  sub: string;
  id: number;
  ver: number;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @Inject(DRIZZLE) private readonly db: Database,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const token = this.extractBearerToken(request.headers['authorization']);

    if (token === undefined) {
      throw new UnauthorizedException();
    }

    try {
      const payload = await this.jwtService.verifyAsync<TokenPayload>(token, {
        issuer:
          this.configService.get<string>('JWT_ISSUER') ?? 'recipes-app-api',
      });

      // Estado de sessão de verdade, checado contra a base: o usuário tem de
      // existir (conta excluída mata o token [CT-04-23]) e a versão do token
      // tem de conferir com `token_version` (troca de senha invalida os tokens
      // emitidos antes [CT-04-14]).
      const [user] = await this.db
        .select({ tokenVersion: users.tokenVersion })
        .from(users)
        .where(eq(users.id, payload.id));

      if (user === undefined || payload.ver !== user.tokenVersion) {
        throw new UnauthorizedException();
      }

      const authUser: AuthUser = { id: payload.id, email: payload.sub };
      request.user = authUser;
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }

  private extractBearerToken(header: unknown): string | undefined {
    if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
      return undefined;
    }

    return header.slice('Bearer '.length).trim();
  }
}
