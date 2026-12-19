import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('src/App.jsx', 'utf8');

test('el chequeo de salud solo envuelve el portal, no toda la app', () => {
  assert.equal((app.match(/<HealthCheckProvider>/g) || []).length, 1);
  const layout = app.slice(app.indexOf('const PortalLayoutWithBanner'), app.indexOf('const AppContent'));
  assert.match(layout, /<HealthCheckProvider>[\s\S]*<OfflineBanner \/>[\s\S]*<\/HealthCheckProvider>/);
  const root = app.slice(app.lastIndexOf('return ('));
  assert.doesNotMatch(root, /HealthCheckProvider/);
});
