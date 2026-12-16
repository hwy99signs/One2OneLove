// EPSCIE Portfolio Telemetry v1 sender for One2OneLove.
// Security rules:
// - server-side only
// - fail-closed unless explicitly enabled
// - credentials come only from Worker secrets/env
// - aggregate operational telemetry only; never send PII, prompts, content, IDs, cookies, or database rows

const DEFAULT_ENDPOINT = 'https://epscie-core.hwy99signs.workers.dev/v1/telemetry';
const APP_KEY = 'one2onelove';

function enabled(value) {
  return String(value || '').trim().toLowerCase() === 'true';
}

function environmentName(env) {
  return enabled(env.PRELAUNCH_ENVIRONMENT) ? 'prelaunch' : 'production';
}

export function epscieTelemetryConfigured(env) {
  return enabled(env.O2OL_EPSCIE_ENABLED)
    && Boolean(String(env.O2OL_EPSCIE_KEY_ID || '').trim())
    && Boolean(String(env.O2OL_EPSCIE_SECRET || '').trim());
}

export function buildO2OLTelemetry(env, responseMs = 0, extras = null) {
  const now = new Date().toISOString();
  const environment = environmentName(env);
  // Game-app download headline numbers (owner request, 2026-12-15):
  // totals only — statistics are numbers; download-path faults, when the
  // counters cannot be read, ride the faults array instead of the metrics.
  const metrics = [
    {
      metric_key: 'application.heartbeat',
      metric_value: 1,
      unit: 'count',
      dimensions: { environment, component: 'one2onelove' },
      observed_at: now,
    },
  ];
  const faults = [];
  if (extras && extras.gamesApps) {
    const ga = extras.gamesApps;
    metrics.push(
      { metric_key: 'games_apps.installs.total', metric_value: Number(ga.totalInstalls || 0), unit: 'count', dimensions: { environment, component: 'one2onelove' }, observed_at: now },
      { metric_key: 'games_apps.first_opens.total', metric_value: Number(ga.totalFirstOpens || 0), unit: 'count', dimensions: { environment, component: 'one2onelove' }, observed_at: now },
    );
    for (const [slug, installs] of Object.entries(ga.perGameInstalls || {})) {
      metrics.push({ metric_key: `games_apps.installs.${slug}`, metric_value: Number(installs || 0), unit: 'count', dimensions: { environment, component: 'one2onelove', game: slug }, observed_at: now });
    }
  }
  if (extras && extras.gamesAppsError) {
    faults.push({ component: 'one2onelove', severity: 'warning', message: 'games-apps download counters could not be read for telemetry', observed_at: now });
  }
  return {
    schema_version: 1,
    health: {
      component: 'one2onelove',
      status: 'healthy',
      environment,
      version: String(env.O2OL_RELEASE_VERSION || 'unknown').slice(0, 80),
      response_ms: Math.max(0, Number(responseMs) || 0),
      details: {
        telemetry_mode: 'aggregate_non_pii',
        access_model: 'free_tokens',
      },
      observed_at: now,
    },
    metrics,
    faults,
  };
}

export async function sendO2OLTelemetry(env) {
  if (!epscieTelemetryConfigured(env)) {
    return { sent: false, reason: 'not_configured' };
  }

  const endpoint = String(env.O2OL_EPSCIE_ENDPOINT || DEFAULT_ENDPOINT).trim();
  const keyId = String(env.O2OL_EPSCIE_KEY_ID || '').trim();
  const secret = String(env.O2OL_EPSCIE_SECRET || '').trim();

  const started = Date.now();
  // Game-app headline totals ride the same payload (best-effort: a counters
  // read failure becomes a fault entry, never a wrong number).
  let extras = null;
  try {
    const { readGameAppTotals } = await import('./games-apps');
    extras = { gamesApps: await readGameAppTotals(env) };
  } catch {
    extras = { gamesAppsError: true };
  }
  const payload = buildO2OLTelemetry(env, 0, extras);
  const request = new Request(endpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-epscie-app-key': APP_KEY,
      'x-epscie-key-id': keyId,
      'x-epscie-secret': secret,
    },
    body: JSON.stringify(payload),
  });

  // Workers in the same Cloudflare account must communicate through a
  // Service Binding rather than recursively fetching each other's workers.dev
  // hostnames. Fall back to normal fetch only outside Cloudflare/service-binding
  // deployments (for local development and independent hosts).
  const transport = env.EPSCIE_SERVICE && typeof env.EPSCIE_SERVICE.fetch === 'function'
    ? env.EPSCIE_SERVICE
    : { fetch: (input) => fetch(input) };

  const response = await transport.fetch(request);

  const elapsed = Date.now() - started;
  if (!response.ok) {
    const safeBody = (await response.text()).slice(0, 300);
    throw new Error(`EPSCIE telemetry rejected (${response.status}): ${safeBody}`);
  }

  return {
    sent: true,
    status: response.status,
    response_ms: elapsed,
  };
}
