import { Request, Response } from 'express';
import { UserRepo } from '../db/repositories/userRepo';
import { ApiResponse, User } from '../../shared/types';
import { isValidEmail, sanitizeSingleLine } from '../utils/sanitize';
import {
  extractBearerToken,
  issueSessionToken,
  timingSafeSecretEqual,
  verifySessionToken,
} from '../middleware/security';

export interface AuthSessionResponse {
  user: User;
  token: string;
  expiresInSec: number;
}

export class AuthController {
  static login(req: Request, res: Response<ApiResponse<AuthSessionResponse>>): void {
    const rawEmail = req.body?.email;
    if (!isValidEmail(rawEmail)) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'A valid institutional email address is required.' },
      });
      return;
    }

    const configuredPasscode = (process.env.AUTH_REVIEWER_PASSCODE || '').trim();
    if (configuredPasscode.length > 0) {
      const provided = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      if (!provided || !timingSafeSecretEqual(provided, configuredPasscode)) {
        res.status(401).json({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Invalid reviewer passcode.' },
        });
        return;
      }
    }

    const email = rawEmail.trim().toLowerCase();
    const providedName = sanitizeSingleLine(req.body?.name, 80);
    const derivedName = providedName || sanitizeSingleLine(email.split('@')[0], 80) || 'Court Reviewer';

    let user = UserRepo.getByEmail(email);
    if (!user) {
      user = UserRepo.create({
        id: `u-${Date.now()}`,
        name: derivedName,
        email,
        role: 'REVIEWER',
        court_station: 'Milimani Law Courts',
      });
    }

    const expiresInSec = 8 * 3600;
    const token = issueSessionToken(user, expiresInSec);
    res.json({ success: true, data: { user, token, expiresInSec } });
  }

  static getCurrentUser(req: Request, res: Response<ApiResponse<User>>): void {
    const token = extractBearerToken(req);
    const payload = token ? verifySessionToken(token) : null;
    if (!payload) {
      res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication token is missing or invalid.' },
      });
      return;
    }

    const user = UserRepo.getById(payload.sub) || UserRepo.getByEmail(payload.email);
    if (!user) {
      res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Session user record no longer exists.' },
      });
      return;
    }

    res.json({ success: true, data: user });
  }

  static listUsers(req: Request, res: Response<ApiResponse<Array<Omit<User, 'email'>>>>): void {
    const token = extractBearerToken(req);
    const payload = token ? verifySessionToken(token) : null;
    if (!payload) {
      res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required to list judicial personnel.' },
      });
      return;
    }

    const users = UserRepo.listAll().map(({ email: _redacted, ...rest }) => rest);
    res.json({ success: true, data: users });
  }
}
