// src/common/auth.middleware.ts

import { Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class AuthMiddleware implements NestMiddleware {
    use(req: Request, res: Response, next: NextFunction) {
        const authHeader = req.headers['authorization'];
        const token = authHeader?.split(' ')[1]; // Format: Bearer <token>

        const expectedToken = process.env.API_TOKEN;

        if (!token || token !== expectedToken) {
            throw new UnauthorizedException('Invalid or missing API token');
        }

        next();
    }
}
