import type { Request } from 'express';
import { db } from '../db/index.ts';
import { apiRequestLogs, auditLogs, notifications } from '../db/schema.ts';
import { safeRedactJson } from './redact.ts';

export async function writeAuditLog(params: {
  actorUserId?: number | null;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string | number;
  details?: unknown;
  req?: Request;
}): Promise<void> {
  try {
    const forwarded = params.req?.headers['x-forwarded-for'];
    const ipAddress = params.req
      ? (typeof forwarded === 'string' ? forwarded.split(',')[0] : params.req.socket.remoteAddress || '').slice(0, 64)
      : '';
    await db.insert(auditLogs).values({
      actorUserId: params.actorUserId ?? null,
      actorRole: params.actorRole || 'system',
      action: params.action,
      resourceType: params.resourceType,
      resourceId: String(params.resourceId ?? ''),
      detailsRedacted: safeRedactJson(params.details ?? {}),
      ipAddress,
    });
  } catch (error) {
    console.error('Audit log insert failed:', error instanceof Error ? error.message : 'unknown');
  }
}

export async function writeApiRequestLog(params: {
  requestId?: number | null;
  serviceCode: string;
  endpointPath: string;
  httpMethod: string;
  httpStatus?: number | null;
  durationMs: number;
  environment: string;
  requestData?: unknown;
  responseData?: unknown;
  errorCode?: string | null;
}): Promise<void> {
  try {
    await db.insert(apiRequestLogs).values({
      requestId: params.requestId ?? null,
      serviceCode: params.serviceCode,
      endpointPath: params.endpointPath,
      httpMethod: params.httpMethod,
      httpStatus: params.httpStatus ?? null,
      durationMs: params.durationMs,
      environment: params.environment,
      requestRedacted: safeRedactJson(params.requestData ?? {}),
      responseRedacted: safeRedactJson(params.responseData ?? {}),
      errorCode: params.errorCode ?? null,
    });
  } catch (error) {
    console.error('API request log insert failed:', error instanceof Error ? error.message : 'unknown');
  }
}

export async function createNotification(params: {
  userId: number;
  title: string;
  message: string;
  type?: 'info' | 'success' | 'warning' | 'error';
}): Promise<void> {
  try {
    await db.insert(notifications).values({
      userId: params.userId,
      title: params.title,
      message: params.message,
      type: params.type || 'info',
    });
  } catch (error) {
    console.error('Notification insert failed:', error instanceof Error ? error.message : 'unknown');
  }
}
