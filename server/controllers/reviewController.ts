import { Request, Response } from 'express';
import { ReviewService } from '../services/reviewService';
import { ParticipantService } from '../services/participantService';
import { AIReviewResult, ApiResponse, CourtParticipant, ReviewFlag, SpeakerRoleMapping } from '../../shared/types';
import { TAXONOMY_ROLES } from '../../shared/taxonomy';
import { parseIdParam } from '../utils/params';
import { resolveActorName } from '../middleware/security';
import { safePublicErrorMessage, sanitizeSingleLine, sanitizeText } from '../utils/sanitize';

const VALID_DECISIONS = new Set(['ACCEPT', 'DISMISS', 'RETAIN']);

export class ReviewController {
  static async triggerReview(req: Request, res: Response<ApiResponse<AIReviewResult>>): Promise<void> {
    try {
      const recordingId = parseIdParam(req.params.id);
      if (recordingId <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
        return;
      }
      const forceMock = req.body?.forceMock === true || req.body?.forceMock === 'true';

      const result = await ReviewService.triggerAiReview(recordingId, forceMock);
      res.json({ success: true, data: result });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'REVIEW_FAILED', message: safePublicErrorMessage(err, 'Review execution failed.') },
      });
    }
  }

  static getFlags(req: Request, res: Response<ApiResponse<ReviewFlag[]>>): void {
    const recordingId = parseIdParam(req.params.id);
    if (recordingId <= 0) {
      res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
      return;
    }
    const flags = ReviewService.getFlags(recordingId);
    res.json({ success: true, data: flags });
  }

  static decideFlag(req: Request, res: Response<ApiResponse<any>>): void {
    try {
      const flagId = parseIdParam(req.params.flagId);
      if (flagId <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid flag ID.' } });
        return;
      }
      const rawDecision = sanitizeSingleLine(req.body?.decision, 20).toUpperCase();
      if (!VALID_DECISIONS.has(rawDecision)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_DECISION', message: 'Decision must be ACCEPT, DISMISS, or RETAIN.' } });
        return;
      }

      const reviewer = resolveActorName(req, req.body?.reviewer);
      const reason = sanitizeText(req.body?.reason, 500);
      const replacementText = req.body?.replacementText !== undefined
        ? sanitizeText(req.body.replacementText, 1000)
        : undefined;

      const result = ReviewService.decideFlag(
        flagId,
        rawDecision as 'ACCEPT' | 'DISMISS' | 'RETAIN',
        reviewer,
        reason,
        replacementText
      );
      res.json({ success: true, data: result });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'FLAG_DECISION_FAILED', message: safePublicErrorMessage(err, 'Could not record flag decision.') },
      });
    }
  }

  static assignRole(req: Request, res: Response<ApiResponse<SpeakerRoleMapping>>): void {
    try {
      const recordingId = parseIdParam(req.params.id);
      if (recordingId <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
        return;
      }
      const speakerLabel = sanitizeSingleLine(req.body?.speakerLabel, 80);
      const role = sanitizeSingleLine(req.body?.role, 40) as any;
      const reviewer = resolveActorName(req, req.body?.reviewer);
      const reason = req.body?.reason ? sanitizeText(req.body.reason, 500) : undefined;
      const rawParticipantId = req.body?.participantId;
      const confirmed = req.body?.confirmed === true;

      if (!speakerLabel) {
        res.status(400).json({ success: false, error: { code: 'INVALID_INPUT', message: 'Speaker label is required.' } });
        return;
      }
      if (!TAXONOMY_ROLES.includes(role)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ROLE', message: 'Invalid courtroom role.' } });
        return;
      }

      const parsedParticipantId =
        rawParticipantId === null || rawParticipantId === undefined ? null : parseIdParam(rawParticipantId);

      const mapping = ReviewService.assignSpeakerRole(recordingId, speakerLabel, role, reviewer, reason, {
        participantId: parsedParticipantId,
        confirmed,
      });
      res.json({ success: true, data: mapping });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'ROLE_ASSIGN_FAILED', message: safePublicErrorMessage(err, 'Failed to assign courtroom role.') },
      });
    }
  }

  static getRoles(req: Request, res: Response<ApiResponse<SpeakerRoleMapping[]>>): void {
    const recordingId = parseIdParam(req.params.id);
    if (recordingId <= 0) {
      res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
      return;
    }
    const roles = ReviewService.getSpeakerRoles(recordingId);
    res.json({ success: true, data: roles });
  }

  static clearRole(req: Request, res: Response<ApiResponse<null>>): void {
    try {
      const recordingId = parseIdParam(req.params.id);
      if (recordingId <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
        return;
      }
      const speakerLabel = sanitizeSingleLine(req.body?.speakerLabel, 80);
      const reviewer = resolveActorName(req, req.body?.reviewer);
      const reason = req.body?.reason ? sanitizeText(req.body.reason, 500) : undefined;

      ReviewService.unassignSpeakerRole(recordingId, speakerLabel, reviewer, reason);
      res.json({ success: true, data: null });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'ROLE_CLEAR_FAILED', message: safePublicErrorMessage(err, 'Failed to clear speaker role.') },
      });
    }
  }

  static registerParticipant(req: Request, res: Response<ApiResponse<CourtParticipant>>): void {
    try {
      const recordingId = parseIdParam(req.params.id);
      if (recordingId <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
        return;
      }
      const fullName = sanitizeSingleLine(req.body?.fullName, 120);
      const role = sanitizeSingleLine(req.body?.role, 40) as any;
      const reviewer = resolveActorName(req, req.body?.reviewer);
      const witnessDesignation = req.body?.witnessDesignation
        ? sanitizeSingleLine(req.body.witnessDesignation, 20)
        : null;
      const description = req.body?.description ? sanitizeSingleLine(req.body.description, 300) : null;

      const participant = ParticipantService.registerParticipant(
        recordingId,
        fullName,
        role,
        reviewer,
        witnessDesignation,
        description
      );
      res.json({ success: true, data: participant });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'PARTICIPANT_REGISTER_FAILED', message: safePublicErrorMessage(err, 'Failed to register participant.') },
      });
    }
  }

  static listParticipants(req: Request, res: Response<ApiResponse<CourtParticipant[]>>): void {
    const recordingId = parseIdParam(req.params.id);
    if (recordingId <= 0) {
      res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording ID.' } });
      return;
    }
    const participants = ParticipantService.listParticipants(recordingId);
    res.json({ success: true, data: participants });
  }

  static verifyParticipant(req: Request, res: Response<ApiResponse<CourtParticipant>>): void {
    try {
      const recordingId = parseIdParam(req.params.id);
      const participantId = parseIdParam(req.params.participantId);
      if (recordingId <= 0 || participantId <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording or participant ID.' } });
        return;
      }
      const reviewer = resolveActorName(req, req.body?.reviewer);

      const participant = ParticipantService.verifyParticipant(recordingId, participantId, reviewer);
      res.json({ success: true, data: participant });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'PARTICIPANT_VERIFY_FAILED', message: safePublicErrorMessage(err, 'Failed to verify participant.') },
      });
    }
  }

  static deleteParticipant(req: Request, res: Response<ApiResponse<null>>): void {
    try {
      const recordingId = parseIdParam(req.params.id);
      const participantId = parseIdParam(req.params.participantId);
      if (recordingId <= 0 || participantId <= 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid recording or participant ID.' } });
        return;
      }
      const reviewer = resolveActorName(req, req.body?.reviewer);

      ParticipantService.deleteParticipant(recordingId, participantId, reviewer);
      res.json({ success: true, data: null });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'PARTICIPANT_DELETE_FAILED', message: safePublicErrorMessage(err, 'Failed to remove participant.') },
      });
    }
  }
}
