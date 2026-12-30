import assert from 'node:assert/strict';
import test from 'node:test';

import {datadogCspHosts, getDatadogRumConfig} from '../app/lib/datadog.ts';

test('Datadog RUM is inert without both public values', () => {
  assert.equal(getDatadogRumConfig({}), null);
  assert.equal(
    getDatadogRumConfig({PUBLIC_DD_RUM_APPLICATION_ID: 'app-id'}),
    null,
  );
  assert.deepEqual(datadogCspHosts(null), {scriptSrc: [], connectSrc: []});
});

test('Datadog RUM config validates site and defaults service/env', () => {
  const config = getDatadogRumConfig({
    PUBLIC_DD_RUM_APPLICATION_ID: 'app-id',
    PUBLIC_DD_RUM_CLIENT_TOKEN: 'client-token',
  });
  assert.equal(config.site, 'datadoghq.com');
  assert.equal(config.cdnRegion, 'us1');
  assert.equal(config.service, 'we-rise-above');
  assert.equal(config.env, 'production');
  assert.deepEqual(datadogCspHosts(config), {
    scriptSrc: ['https://www.datadoghq-browser-agent.com'],
    connectSrc: ['https://*.datadoghq.com'],
  });
  assert.equal(
    getDatadogRumConfig({
      PUBLIC_DD_RUM_APPLICATION_ID: 'app-id',
      PUBLIC_DD_RUM_CLIENT_TOKEN: 'client-token',
      PUBLIC_DD_SITE: 'evil.example.com',
    }),
    null,
  );
});
