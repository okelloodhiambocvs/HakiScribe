import { Request, Response } from 'express';
import { UserRepo } from '../db/repositories/userRepo';
import { ApiResponse, User } from '../../shared/types';
import {
  hashPasscodeScrypt,
  isValidEmail,
  sanitizeSingleLine,
  verifyPasscodeScrypt,
} from '../utils/sanitize';
import {
  AuthenticatedRequest,
  extractBearerToken,
  issueSessionToken,
  revokeSessionToken,
  timingSafeSecretEqual,
  verifySessionToken,
} from '../middleware/security';

export interface AuthSessionResponse {
  user: User;
  token: string;
  expiresInSec: number;
}

export interface AuthStatusResponse {
  passcodeRequired: boolean;
  passcodeConfiguredViaEnv: boolean;
  bootstrapClaimed: boolean;
  prototypeAccessEnabled: boolean;
  authenticated: boolean;
  user: User | null;
}

const PASSCODE_SETTING_KEY = 'reviewer_passcode_hash';

function getConfiguredEnvPasscode(): string {
  return (process.env.AUTH_REVIEWER_PASSCODE || '').trim();
}

export class AuthController {
  static getStatus(req: Request, res: Response<ApiResponse<AuthStatusResponse>>): void {
    const envPasscode = getConfiguredEnvPasscode();
    const dbHash = UserRepo.getAppSetting(PASSCODE_SETTING_KEY);
    const passcodeConfiguredViaEnv = envPasscode.length > 0;
    const bootstrapClaimed = Boolean(dbHash);
    const passcodeRequired = passcodeConfiguredViaEnv || bootstrapClaimed;
    const prototypeAccessEnabled = process.env.AUTH_REQUIRE_LOGIN !== 'true';

    const token = extractBearerToken(req);
    const payload = token ? verifySessionToken(token) : null;
    const user = payload ? UserRepo.getById(payload.sub) || UserRepo.getByEmail(payload.email) : null;

    res.json({
      success: true,
      data: {
        passcodeRequired,
        passcodeConfiguredViaEnv,
        bootstrapClaimed,
        prototypeAccessEnabled,
        authenticated: Boolean(user),
        user: user || null,
      },
    });
  }

  static prototypeSession(_req: Request, res: Response<ApiResponse<AuthSessionResponse>>): void {
    if (process.env.AUTH_REQUIRE_LOGIN === 'true') {
      res.status(403).json({
        success: false,
        error: {
          code: 'LOGIN_REQUIRED',
          message: 'Prototype open access is disabled. Please sign in with your credentials.',
        },
      });
      return;
    }

    const email = 'prototype@hakiscribe.local';
    let user = UserRepo.getByEmail(email);
    if (!user) {
      user = UserRepo.create({
        id: 'u-prototype',
        name: 'Prototype Reviewer',
        email,
        role: 'REVIEWER',
        court_station: 'Milimani Law Courts',
      });
    }

    const expiresInSec = 8 * 3600;
    const token = issueSessionToken(user, expiresInSec);
    res.json({ success: true, data: { user, token, expiresInSec } });
  }

  static claimBootstrap(req: Request, res: Response<ApiResponse<AuthSessionResponse>>): void {
    const envPasscode = getConfiguredEnvPasscode();
    const existingHash = UserRepo.getAppSetting(PASSCODE_SETTING_KEY);
    if (envPasscode.length > 0 || existingHash) {
      res.status(409).json({
        success: false,
        error: {
          code: 'PASSCODE_ALREADY_CONFIGURED',
          message: 'Workspace passcode is already configured. Please sign in with your credentials.',
        },
      });
      return;
    }

    const rawEmail = req.body?.email;
    if (!isValidEmail(rawEmail)) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'A valid institutional email address is required.' },
      });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_PASSCODE', message: 'Workspace passcode must be between 8 and 128 characters.' },
      });
      return;
    }

    const email = rawEmail.trim().toLowerCase();
    const providedName = sanitizeSingleLine(req.body?.name, 80);
    const derivedName = providedName || sanitizeSingleLine(email.split('@')[0], 80) || 'Lead Court Reviewer';

    const passcodeHash = hashPasscodeScrypt(passcode);
    const claimed = UserRepo.setAppSettingIfAbsent(PASSCODE_SETTING_KEY, passcodeHash);
    if (!claimed) {
      res.status(409).json({
        success: false,
        error: {
          code: 'PASSCODE_ALREADY_CONFIGURED',
          message: 'Workspace passcode was already claimed by another session.',
        },
      });
      return;
    }

    let user = UserRepo.getByEmail(email);
    if (!user) {
      user = UserRepo.create({
        id: `u-${Date.now()}`,
        name: derivedName,
        email,
        role: 'SYSTEM_ADMIN',
        court_station: 'Milimani Law Courts',
      });
    } else if (providedName && user.name !== providedName) {
      user = UserRepo.updateName(user.id, providedName) || user;
    }

    const expiresInSec = 8 * 3600;
    const token = issueSessionToken(user, expiresInSec);
    res.status(201).json({ success: true, data: { user, token, expiresInSec } });
  }

  static login(req: Request, res: Response<ApiResponse<AuthSessionResponse>>): void {
    const rawEmail = req.body?.email;
    if (!isValidEmail(rawEmail)) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'A valid institutional email address is required.' },
      });
      return;
    }

    const envPasscode = getConfiguredEnvPasscode();
    const dbPasscodeHash = envPasscode.length === 0 ? UserRepo.getAppSetting(PASSCODE_SETTING_KEY) : null;
    const providedPasscode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';

    if (envPasscode.length > 0) {
      if (!providedPasscode || !timingSafeSecretEqual(providedPasscode, envPasscode)) {
        res.status(401).json({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Invalid reviewer passcode.' },
        });
        return;
      }
    } else if (dbPasscodeHash) {
      if (!providedPasscode || !verifyPasscodeScrypt(providedPasscode, dbPasscodeHash)) {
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
    } else if (providedName && user.name !== providedName) {
      user = UserRepo.updateName(user.id, providedName) || user;
    }

    const expiresInSec = 8 * 3600;
    const token = issueSessionToken(user, expiresInSec);
    res.json({ success: true, data: { user, token, expiresInSec } });
  }

  static logout(req: Request, res: Response<ApiResponse<{ message: string }>>): void {
    const authReq = req as AuthenticatedRequest;
    if (authReq.auth?.payload) {
      revokeSessionToken(authReq.auth.payload.jti, authReq.auth.payload.exp);
    }
    res.json({ success: true, data: { message: 'Signed out cleanly.' } });
  }

  static getCurrentUser(req: Request, res: Response<ApiResponse<User>>): void {
    const authReq = req as AuthenticatedRequest;
    if (authReq.auth?.user) {
      res.json({ success: true, data: authReq.auth.user });
      return;
    }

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
    const authReq = req as AuthenticatedRequest;
    if (!authReq.auth?.user) {
      const token = extractBearerToken(req);
      const payload = token ? verifySessionToken(token) : null;
      if (!payload) {
        res.status(401).json({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Authentication required to list judicial personnel.' },
        });
        return;
      }
    }

    const users = UserRepo.listAll().map(({ email: _redacted, ...rest }) => rest);
    res.json({ success: true, data: users });
  }
}
