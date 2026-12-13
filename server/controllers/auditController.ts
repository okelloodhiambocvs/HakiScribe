import { Request, Response } from 'express';
import { AuditRepo } from '../db/repositories/auditRepo';
import {
  getMetaRuntimeStatus,
  isMetaConfigured,
  META_API_CONFIG,
  metaKeySource,
} from '../integrations/meta/metaClient';
import { DiagnosticService, DiagnosticTurnInput } from '../services/diagnosticService';
import { ApiCallLedgerEntry, ApiResponse, AuditEvent } from '../../shared/types';
import { parseIdParam } from '../utils/params';
import { clampInt, safePublicErrorMessage, sanitizeSingleLine } from '../utils/sanitize';

export class AuditController {
  static getEvents(req: Request, res: Response<ApiResponse<AuditEvent[]>>): void {
    const rawRecId = req.query.recordingId ? parseIdParam(String(req.query.recordingId)) : undefined;
    const recordingId = rawRecId && rawRecId > 0 ? rawRecId : undefined;
    const limit = clampInt(req.query.limit, 50, 1, 200);

    const events = AuditRepo.getEvents(recordingId, limit);
    res.json({ success: true, data: events });
  }

  static getLedger(req: Request, res: Response<ApiResponse<ApiCallLedgerEntry[]>>): void {
    const limit = clampInt(req.query.limit, 50, 1, 200);
    const ledger = AuditRepo.getRecentApiCalls(limit);
    res.json({ success: true, data: ledger });
  }

  static getSystemHealth(_req: Request, res: Response<ApiResponse<any>>): void {
    const metaLive = isMetaConfigured();
    const keySource = metaKeySource();
    const metaRuntime = getMetaRuntimeStatus();

    const modelStatus = (model: string, label: string) => ({
      name: label,
      status: metaLive ? 'OK' : 'MOCK',
      model,
      note: metaLive
        ? `Real Meta Model API configured (${keySource}); model ${model}`
        : `No API key: deterministic ${model.split('-mock')[0]} fallback active`,
    });

    const checks = [
      { name: 'SQLite Database', status: 'OK', note: 'SQLite persistence active (WAL mode)' },
      { name: 'Audio Ingestion Pipeline', status: 'OK', note: '25MB limit, SHA-256 fingerprinting' },
      modelStatus(META_API_CONFIG.voiceModel, 'Muse Voice Transcribe (batch)'),
      {
        name: 'Muse Voice Transcribe (realtime)',
        status: metaLive ? 'OK' : 'MOCK',
        model: META_API_CONFIG.voiceModel,
        note: metaLive
          ? `WebSocket handshake auth ready; model ${META_API_CONFIG.voiceModel}`
          : 'No API key: demo stream active',
      },
      modelStatus(META_API_CONFIG.sparkModel, 'Muse Spark Reviewer'),
      modelStatus(META_API_CONFIG.wonderModel, 'Muse Wonder Summaries'),
    ];

    res.json({
      success: true,
      data: {
        status: 'HEALTHY',
        timestamp: new Date().toISOString(),
        metaMode: metaLive ? 'REAL' : 'MOCK',
        metaRuntime,
        checks,
      },
    });
  }

  static getDiagnosticScenarios(_req: Request, res: Response<ApiResponse<any>>): void {
    res.json({
      success: true,
      data: {
        metaRuntime: getMetaRuntimeStatus(),
        scenarios: DiagnosticService.listScenarios(),
      },
    });
  }

  static async runDiagnostics(req: Request, res: Response<ApiResponse<any>>): Promise<void> {
    try {
      const scenarioId = req.body?.scenarioId
        ? sanitizeSingleLine(req.body.scenarioId, 60)
        : undefined;
      const customTurns = Array.isArray(req.body?.customTurns)
        ? (req.body.customTurns as DiagnosticTurnInput[])
        : undefined;
      const probeMetaApi = req.body?.probeMetaApi === true;

      const report = await DiagnosticService.runSuite({
        scenarioId,
        customTurns,
        probeMetaApi,
      });

      res.json({ success: true, data: report });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: 'DIAGNOSTIC_ERROR', message: safePublicErrorMessage(err, 'Diagnostic run failed.') },
      });
    }
  }
}
