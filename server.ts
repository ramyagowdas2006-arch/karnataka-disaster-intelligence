/**
 * Karnataka Flood & Seismic Intelligence - Express + Vite Full-Stack Entry Point (Port 3000)
 * Serves the React/Vite frontend and provides /api/* endpoints backed by
 * Python processors + SQLite (backend/disaster_intelligence.db), or proxies to FastAPI
 * when FASTAPI_URL is configured.
 */

import express, { Request, Response, NextFunction } from 'express';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const JWT_SECRET = process.env.SECRET_KEY || process.env.JWT_SECRET || 'karnataka-disaster-intel-dev-jwt-secret';
const JWT_ALGORITHM = (process.env.ALGORITHM || 'HS256') as jwt.Algorithm;
const ACCESS_TOKEN_EXPIRE_MINUTES = Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES || 30);
const FASTAPI_URL = process.env.FASTAPI_URL || '';
const BRIDGE_SCRIPT = path.join(__dirname, 'backend', 'sqlite_bridge.py');

interface JwtUserPayload {
  sub: string;
  uid: number;
  role: string;
  name: string;
}

interface AuthenticatedRequest extends Request {
  authUser?: JwtUserPayload;
}

function runPythonBridge(command: string, payload: Record<string, unknown> = {}): Promise<any> {
  return new Promise((resolve, reject) => {
    const serialized = JSON.stringify(payload);
    execFile(
      'python3',
      [BRIDGE_SCRIPT, command, serialized],
      { cwd: __dirname, timeout: 15000, maxBuffer: 5 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr || error.message));
          return;
        }
        try {
          const parsed = JSON.parse(stdout.trim() || '{}');
          resolve(parsed);
        } catch (parseErr: any) {
          reject(new Error(`Bridge JSON parse failed: ${parseErr.message}`));
        }
      }
    );
  });
}

function authenticateJwt(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ detail: 'Missing Bearer JWT token' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: [JWT_ALGORITHM] }) as JwtUserPayload;
    req.authUser = decoded;
    next();
  } catch {
    res.status(401).json({ detail: 'Invalid or expired JWT token' });
  }
}

function requireOperatorOrAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const role = req.authUser?.role || '';
  if (role !== 'Administrator' && role !== 'Monitoring operator') {
    res.status(403).json({ detail: 'Authorized Monitoring operator or Administrator role required for alert governance actions.' });
    return;
  }
  next();
}

function validateOutboundWebhookUrl(rawUrl: string): { ok: boolean; reason?: string } {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') {
      return { ok: false, reason: 'Only HTTPS webhook URLs are permitted.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '::1' ||
      host.startsWith('127.') ||
      host.startsWith('169.254.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return { ok: false, reason: 'Private or loopback network destinations are blocked (SSRF guard).' };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'Malformed webhook URL.' };
  }
}

function getProviderReadiness() {
  const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
  const smsConfigured = Boolean(process.env.SMS_API_URL && process.env.SMS_API_KEY);
  const rawWebhook = (process.env.ALERT_WEBHOOK_URL || '').trim();
  const webhookCheck = rawWebhook ? validateOutboundWebhookUrl(rawWebhook) : { ok: false };
  return {
    email: {
      configured: smtpConfigured,
      label: 'Email (SMTP)',
      status: smtpConfigured ? 'CONFIGURED' : 'NOT_CONFIGURED',
      detail: smtpConfigured
        ? `SMTP host configured on server (${process.env.SMTP_PORT || '587'}).`
        : 'Server SMTP_HOST / SMTP_USER / SMTP_PASS credentials are not configured.',
    },
    sms: {
      configured: smsConfigured,
      label: 'SMS Gateway',
      status: smsConfigured ? 'CONFIGURED' : 'NOT_CONFIGURED',
      detail: smsConfigured
        ? 'Server SMS gateway API endpoint and credentials configured.'
        : 'Server SMS_API_URL / SMS_API_KEY credentials are not configured.',
    },
    webhook: {
      configured: Boolean(rawWebhook && webhookCheck.ok),
      label: 'CAP / Official Webhook',
      status: rawWebhook && webhookCheck.ok ? 'CONFIGURED' : 'NOT_CONFIGURED',
      detail: rawWebhook
        ? webhookCheck.ok
          ? 'Validated HTTPS webhook endpoint configured on server.'
          : `Webhook blocked: ${webhookCheck.reason}`
        : 'Server ALERT_WEBHOOK_URL is not configured.',
    },
  };
}

async function createServerApp() {
  const app = express();
  app.use(express.json());

  // Optional proxy to external FastAPI server if FASTAPI_URL is explicitly configured
  if (FASTAPI_URL) {
    app.use('/api', async (req: Request, res: Response) => {
      try {
        const target = `${FASTAPI_URL.replace(/\/$/, '')}/api${req.url}`;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (req.headers.authorization) {
          headers.Authorization = req.headers.authorization;
        }
        const upstream = await fetch(target, {
          method: req.method,
          headers,
          body: ['GET', 'HEAD'].includes(req.method) ? undefined : JSON.stringify(req.body),
        });
        const text = await upstream.text();
        res.status(upstream.status).type('application/json').send(text);
      } catch (err: any) {
        res.status(502).json({ detail: `FastAPI proxy error: ${err.message}` });
      }
    });
  } else {
    // Health endpoint
    app.get('/api/health', async (_req: Request, res: Response) => {
      try {
        const data = await runPythonBridge('health');
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ status: 'error', detail: err.message });
      }
    });

    // JWT Auth: Login
    app.post('/api/auth/login', async (req: Request, res: Response) => {
      try {
        const result = await runPythonBridge('auth_login', req.body || {});
        if (result.error) {
          res.status(result.status_code || 401).json({ detail: result.error });
          return;
        }
        const user = result.user;
        const token = jwt.sign(
          { sub: user.email, uid: user.id, role: user.role, name: user.full_name },
          JWT_SECRET,
          { algorithm: JWT_ALGORITHM, expiresIn: ACCESS_TOKEN_EXPIRE_MINUTES * 60 }
        );
        res.json({
          access_token: token,
          token_type: 'bearer',
          expires_in: ACCESS_TOKEN_EXPIRE_MINUTES * 60,
          user,
        });
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    // JWT Auth: Register
    app.post('/api/auth/register', async (req: Request, res: Response) => {
      try {
        const result = await runPythonBridge('auth_register', req.body || {});
        if (result.error) {
          res.status(result.status_code || 400).json({ detail: result.error });
          return;
        }
        const user = result.user;
        const token = jwt.sign(
          { sub: user.email, uid: user.id, role: user.role, name: user.full_name },
          JWT_SECRET,
          { algorithm: JWT_ALGORITHM, expiresIn: ACCESS_TOKEN_EXPIRE_MINUTES * 60 }
        );
        res.status(201).json({
          access_token: token,
          token_type: 'bearer',
          expires_in: ACCESS_TOKEN_EXPIRE_MINUTES * 60,
          user,
        });
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    // JWT Auth: Me
    app.get('/api/auth/me', authenticateJwt, async (req: AuthenticatedRequest, res: Response) => {
      try {
        const result = await runPythonBridge('auth_me', { email: req.authUser?.sub });
        if (result.error) {
          res.status(result.status_code || 404).json({ detail: result.error });
          return;
        }
        res.json(result.user);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    // Telemetry endpoints
    app.get('/api/telemetry/rainfall', async (req: Request, res: Response) => {
      try {
        const data = await runPythonBridge('telemetry_rainfall', {
          district: typeof req.query.district === 'string' ? req.query.district : undefined,
        });
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.get('/api/telemetry/rivers', async (req: Request, res: Response) => {
      try {
        const data = await runPythonBridge('telemetry_rivers', {
          district: typeof req.query.district === 'string' ? req.query.district : undefined,
        });
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    // Reservoir summary endpoint
    app.get('/api/reservoirs/summary', async (_req: Request, res: Response) => {
      try {
        const data = await runPythonBridge('reservoirs_summary');
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    // Weather Open-Meteo endpoints
    app.get('/api/weather/live', async (_req: Request, res: Response) => {
      try {
        const data = await runPythonBridge('weather_live');
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.post('/api/weather/sync', async (_req: Request, res: Response) => {
      try {
        const data = await runPythonBridge('weather_sync');
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    // USGS Earthquake SQLite endpoints
    app.get('/api/earthquakes/recent', async (_req: Request, res: Response) => {
      try {
        const data = await runPythonBridge('earthquakes_recent');
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.post('/api/earthquakes/sync', async (req: Request, res: Response) => {
      try {
        const radiusKm = Number(req.query.radius_km || req.body?.radius_km || 750);
        const minMag = Number(req.query.min_magnitude || req.body?.min_magnitude || 1.5);
        const data = await runPythonBridge('earthquakes_sync', {
          radius_km: radiusKm,
          min_magnitude: minMag,
        });
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    // Hydrological Risk Logs (GET public, POST JWT-protected)
    app.get('/api/risk-logs', async (_req: Request, res: Response) => {
      try {
        const data = await runPythonBridge('risk_logs_list');
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.post('/api/risk-logs', authenticateJwt, async (req: AuthenticatedRequest, res: Response) => {
      try {
        const evaluatedBy = `${req.authUser?.name || req.authUser?.sub} (${req.authUser?.role || 'Operator'})`;
        const data = await runPythonBridge('risk_logs_create', {
          ...(req.body || {}),
          evaluated_by: evaluatedBy,
        });
        if (data.error) {
          res.status(data.status_code || 400).json({ detail: data.error });
          return;
        }
        res.status(201).json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    // Smart Alert & Public Notification System endpoints
    app.get('/api/alerts', async (_req: Request, res: Response) => {
      try {
        const data = await runPythonBridge('alerts_list');
        res.json({ ...data, providers: getProviderReadiness() });
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.get('/api/alerts/providers', (_req: Request, res: Response) => {
      res.json(getProviderReadiness());
    });

    app.post('/api/alerts', async (req: Request, res: Response) => {
      try {
        const candidates = Array.isArray(req.body?.candidates)
          ? req.body.candidates
          : req.body
          ? [req.body]
          : [];
        const actor = String(req.body?.actor || 'Alert Engine');
        const data = await runPythonBridge('alerts_create_candidates', { candidates, actor });
        res.status(201).json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.post('/api/alerts/:id/verify', authenticateJwt, requireOperatorOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const actor = `${req.authUser?.name || req.authUser?.sub} (${req.authUser?.role})`;
        const data = await runPythonBridge('alerts_verify', {
          id,
          decision: req.body?.decision || 'APPROVE',
          note: req.body?.note || '',
          actor,
        });
        if (data.error) {
          res.status(data.status_code || 400).json({ detail: data.error });
          return;
        }
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.post('/api/alerts/:id/resolve', authenticateJwt, requireOperatorOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const actor = `${req.authUser?.name || req.authUser?.sub} (${req.authUser?.role})`;
        const data = await runPythonBridge('alerts_resolve', {
          id,
          note: req.body?.note || '',
          actor,
        });
        if (data.error) {
          res.status(data.status_code || 400).json({ detail: data.error });
          return;
        }
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.post('/api/alerts/:id/dispatch', authenticateJwt, requireOperatorOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const testSimulation = Boolean(req.body?.test_simulation);
        const actor = `${req.authUser?.name || req.authUser?.sub} (${req.authUser?.role})`;
        const found = await runPythonBridge('alerts_get', { id });
        if (found.error || !found.alert) {
          res.status(found.status_code || 404).json({ detail: found.error || 'Alert not found' });
          return;
        }
        const alert = found.alert;

        if (alert.verification_status !== 'VERIFIED_APPROVED') {
          res.status(409).json({
            detail: 'Human-in-the-loop verification required: alert must be VERIFIED_APPROVED before dispatch.',
          });
          return;
        }

        // Simulation dry-run path (safe verification test without external delivery)
        if (testSimulation || alert.is_simulated_test) {
          const updated = await runPythonBridge('alerts_record_dispatch', {
            id,
            delivery_status: 'SIMULATED_TEST',
            actor,
            details: 'Executed safe simulated dry-run dispatch packet (no external SMS/Email/Webhook sent).',
          });
          res.json({
            status: 'SIMULATED_TEST',
            message: 'Simulated dry-run completed. No real SMS, email, or public emergency broadcast was sent.',
            alert: updated.alert,
          });
          return;
        }

        // Prevent live emergency broadcast of historical/stale observations
        if (alert.freshness_status === 'HISTORICAL' || alert.freshness_status === 'DELAYED') {
          res.status(409).json({
            detail: `Live public dispatch blocked because observation freshness is ${alert.freshness_status}. Run a Simulated Dry-Run Test instead, or connect live sensor streams.`,
          });
          return;
        }

        // Real configured CAP/Webhook delivery check (never fake delivery)
        const providers = getProviderReadiness();
        const webhookUrl = (process.env.ALERT_WEBHOOK_URL || '').trim();
        if (providers.webhook.configured && webhookUrl) {
          try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 5000);
            const webhookRes = await fetch(webhookUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                identifier: alert.alert_code,
                sender: 'karnataka-disaster-intelligence',
                status: 'Actual',
                msgType: 'Alert',
                scope: 'Public',
                info: {
                  category: alert.category,
                  event: `${alert.category} ${alert.severity}`,
                  severity: alert.severity,
                  areaDesc: `${alert.district} - ${alert.location}`,
                  description: alert.observation_summary,
                  instruction: alert.safety_guidance,
                  source: alert.data_source,
                  sent: alert.event_timestamp,
                },
              }),
            });
            clearTimeout(timer);

            if (webhookRes.ok) {
              const updated = await runPythonBridge('alerts_record_dispatch', {
                id,
                delivery_status: 'DISPATCHED',
                actor,
                details: `Delivered CAP JSON packet to configured HTTPS webhook (HTTP ${webhookRes.status}).`,
              });
              res.json({
                status: 'DISPATCHED',
                message: `Alert packet delivered to configured HTTPS CAP webhook (HTTP ${webhookRes.status}).`,
                alert: updated.alert,
              });
              return;
            }
            const updated = await runPythonBridge('alerts_record_dispatch', {
              id,
              delivery_status: 'FAILED',
              actor,
              details: `Configured webhook returned HTTP ${webhookRes.status}.`,
            });
            res.status(502).json({
              status: 'FAILED',
              detail: `Webhook delivery failed with HTTP ${webhookRes.status}.`,
              alert: updated.alert,
            });
            return;
          } catch (err: any) {
            const updated = await runPythonBridge('alerts_record_dispatch', {
              id,
              delivery_status: 'FAILED',
              actor,
              details: `Webhook request error: ${err.message}`,
            });
            res.status(502).json({
              status: 'FAILED',
              detail: `Webhook request failed: ${err.message}`,
              alert: updated.alert,
            });
            return;
          }
        }

        // Honest unconfigured provider outcome (never claim sent)
        const updated = await runPythonBridge('alerts_record_dispatch', {
          id,
          delivery_status: 'PROVIDER_UNCONFIGURED',
          actor,
          details: 'Dispatch requested after verification, but no server Email (SMTP), SMS Gateway, or HTTPS Webhook credentials are configured.',
        });
        res.json({
          status: 'PROVIDER_UNCONFIGURED',
          message: 'Verified alert queued, but live public delivery was NOT sent because server Email/SMS/Webhook credentials are not configured.',
          alert: updated.alert,
        });
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.get('/api/alerts/subscriptions', async (_req: Request, res: Response) => {
      try {
        const data = await runPythonBridge('subscriptions_list');
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.post('/api/alerts/subscriptions', async (req: Request, res: Response) => {
      try {
        const data = await runPythonBridge('subscriptions_create', req.body || {});
        if (data.error) {
          res.status(data.status_code || 400).json({ detail: data.error });
          return;
        }
        res.status(201).json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.delete('/api/alerts/subscriptions/:id', authenticateJwt, requireOperatorOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
      try {
        const data = await runPythonBridge('subscriptions_remove', { id: Number(req.params.id) });
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.get('/api/alerts/authorities', async (_req: Request, res: Response) => {
      try {
        const data = await runPythonBridge('authorities_list');
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.post('/api/alerts/authorities', authenticateJwt, requireOperatorOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
      try {
        const data = await runPythonBridge('authorities_create', req.body || {});
        if (data.error) {
          res.status(data.status_code || 400).json({ detail: data.error });
          return;
        }
        res.status(201).json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.delete('/api/alerts/authorities/:id', authenticateJwt, requireOperatorOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
      try {
        const data = await runPythonBridge('authorities_remove', { id: Number(req.params.id) });
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });

    app.post('/api/alerts/thresholds', authenticateJwt, requireOperatorOrAdmin, async (req: AuthenticatedRequest, res: Response) => {
      try {
        const actor = `${req.authUser?.name || req.authUser?.sub} (${req.authUser?.role})`;
        const data = await runPythonBridge('thresholds_save', {
          config: req.body?.config || req.body,
          actor,
        });
        if (data.error) {
          res.status(data.status_code || 400).json({ detail: data.error });
          return;
        }
        res.json(data);
      } catch (err: any) {
        res.status(500).json({ detail: err.message });
      }
    });
  }

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Initialize SQLite database cleanly on startup
  runPythonBridge('health')
    .then((info) => {
      console.log('[Backend] SQLite database ready:', info?.database, info?.counts);
    })
    .catch((err) => {
      console.warn('[Backend] Initial SQLite bridge warmup warning:', err.message);
    });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Karnataka Disaster Intelligence full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

createServerApp();
