import { productionProblems } from './main';

describe('productionProblems', () => {
  const good = { NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(32) };

  it('asks nothing of development', () => {
    expect(productionProblems({})).toEqual([]);
    expect(productionProblems({ NODE_ENV: 'development', MQTT_URL: 'mqtt://broker' })).toEqual([]);
  });

  it('accepts production with a long secret and no broker', () => {
    expect(productionProblems(good)).toEqual([]);
  });

  it('refuses a broker without the hook secret', () => {
    expect(productionProblems({ ...good, MQTT_URL: 'mqtt://broker' })).toEqual([
      'Set MQTT_HOOK_SECRET so the broker’s login checks can be trusted before running in production with MQTT_URL.',
    ]);
    expect(productionProblems({ ...good, MQTT_URL: 'mqtt://broker', MQTT_HOOK_SECRET: 'hook' })).toEqual([]);
  });

  it('refuses a short or missing JWT secret', () => {
    const message = 'Set JWT_SECRET to a random value of at least 32 characters before running in production.';
    expect(productionProblems({ NODE_ENV: 'production', JWT_SECRET: 'short' })).toEqual([message]);
    expect(productionProblems({ NODE_ENV: 'production' })).toEqual([message]);
  });
});
