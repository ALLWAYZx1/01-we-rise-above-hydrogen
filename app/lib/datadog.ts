import {createElement} from 'react';

import type {Env} from './env';

/**
 * Datadog Browser RUM for the Oxygen storefront.
 *
 * Oxygen runs a Worker, not a Node host, so Datadog APM/dd-trace and the
 * Datadog Agent do not apply here. Browser RUM is the supported lane.
 * It stays completely inert until BOTH public RUM values are set:
 * PUBLIC_DD_RUM_APPLICATION_ID and PUBLIC_DD_RUM_CLIENT_TOKEN.
 * Those two values are designed to ship to browsers. DD_API_KEY and
 * DD_APP_KEY are account secrets: never put them in PUBLIC_* variables,
 * never render them, and never commit them.
 */

const SITE_TO_CDN_REGION: Record<string, string> = {
  'datadoghq.com': 'us1',
  'us3.datadoghq.com': 'us3',
  'us5.datadoghq.com': 'us5',
  'datadoghq.eu': 'eu',
  'ap1.datadoghq.com': 'ap1',
  'ap2.datadoghq.com': 'ap2',
  'uk1.datadoghq.com': 'uk1',
};

export type DatadogRumConfig = {
  applicationId: string;
  clientToken: string;
  site: string;
  cdnRegion: string;
  service: string;
  env: string;
};

export function getDatadogRumConfig(env: Env): DatadogRumConfig | null {
  const applicationId = env.PUBLIC_DD_RUM_APPLICATION_ID?.trim();
  const clientToken = env.PUBLIC_DD_RUM_CLIENT_TOKEN?.trim();
  if (!applicationId || !clientToken) return null;

  const site = (env.PUBLIC_DD_SITE?.trim() || 'datadoghq.com').toLowerCase();
  const cdnRegion = SITE_TO_CDN_REGION[site];
  if (!cdnRegion) return null;

  return {
    applicationId,
    clientToken,
    site,
    cdnRegion,
    service: env.PUBLIC_DD_SERVICE?.trim() || 'we-rise-above',
    env: env.PUBLIC_DD_ENV?.trim() || 'production',
  };
}

/** CSP hosts needed only when RUM is enabled. */
export function datadogCspHosts(config: DatadogRumConfig | null) {
  if (!config) return {scriptSrc: [] as string[], connectSrc: [] as string[]};
  const connectHost = config.site.endsWith('.eu')
    ? 'https://*.datadoghq.eu'
    : 'https://*.datadoghq.com';
  return {
    scriptSrc: ['https://www.datadoghq-browser-agent.com'],
    connectSrc: [connectHost],
  };
}

export function DatadogRumScripts({
  config,
  nonce,
}: {
  config?: DatadogRumConfig | null;
  nonce?: string;
}) {
  if (!config) return null;

  // Cost/privacy defaults: sample 10% of sessions, no Session Replay,
  // no interaction tracking, mask text/inputs if replay is ever enabled.
  const init = {
    applicationId: config.applicationId,
    clientToken: config.clientToken,
    site: config.site,
    service: config.service,
    env: config.env,
    sessionSampleRate: 10,
    sessionReplaySampleRate: 0,
    trackResources: true,
    trackLongTasks: true,
    trackUserInteractions: false,
    defaultPrivacyLevel: 'mask',
  };
  const src =
    `https://www.datadoghq-browser-agent.com/${config.cdnRegion}/v7/datadog-rum.js`;
  const inline =
    `(function(h,o,u,n,d){h=h[d]=h[d]||{q:[],onReady:function(c){h.q.push(c)}};` +
    `d=o.createElement(u);d.async=1;d.src=n;o.head.appendChild(d);})` +
    `(window,document,'script',${JSON.stringify(src)},'DD_RUM');` +
    `window.DD_RUM.onReady(function(){window.DD_RUM.init(` +
    `${JSON.stringify(init).replace(/</g, '\\u003c')});});`;

  return createElement('script', {
    nonce,
    dangerouslySetInnerHTML: {__html: inline},
  });
}
