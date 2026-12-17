const request = require('supertest');
const bcrypt = require('bcryptjs');
const createApp = require('../app');
const { validatePasswordStrength, issueJwt } = require('../controllers/authController');

describe('Phase 9 Authentication, JWT Verification & Security Controls', () => {
  const app = createApp();

  test('Password strength validator enforces length, letter, and digit requirements', () => {
    expect(validatePasswordStrength('short1')).toMatch(/8 characters/i);
    expect(validatePasswordStrength('onlyletters')).toMatch(/letter and one number/i);
    expect(validatePasswordStrength('12345678')).toMatch(/letter and one number/i);
    expect(validatePasswordStrength('SwingLab2026')).toBeNull();
  });

  test('bcrypt hashes passwords securely so plaintext is never stored', async () => {
    const plain = 'SwingLab2026';
    const hash = await bcrypt.hash(plain, 10);
    expect(hash).not.toBe(plain);
    expect(await bcrypt.compare(plain, hash)).toBe(true);
    expect(await bcrypt.compare('WrongPass1', hash)).toBe(false);
  });

  test('Protected routes reject missing and tampered JWT tokens with 401', async () => {
    const noToken = await request(app).get('/api/user/watchlist');
    expect(noToken.status).toBe(401);
    expect(noToken.body.errorCode).toBe('UNAUTHORIZED');

    const badToken = await request(app)
      .get('/api/user/watchlist')
      .set('Authorization', 'Bearer not.a.valid.jwt');
    expect(badToken.status).toBe(401);
    expect(badToken.body.errorCode).toBe('INVALID_TOKEN');
  });

  test('Valid JWT passes authentication middleware and reaches DB readiness check', async () => {
    const token = issueJwt({
      _id: '507f1f77bcf86cd799439011',
      email: 'learner@example.com',
      name: 'Swing Learner',
    });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    // Auth succeeds (not 401); in unit tests without live MongoDB, requireDatabase returns 503
    expect(res.status).toBe(503);
    expect(res.body.errorCode).toBe('DATABASE_UNAVAILABLE');
  });

  test('POST /api/auth/register returns 503 cleanly when MongoDB is disconnected', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Aarav',
      email: 'aarav@example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(503);
    expect(res.body.errorCode).toBe('DATABASE_UNAVAILABLE');
  });

  test('Account deletion, data export, and password change require valid authentication', async () => {
    const delUnauth = await request(app).delete('/api/auth/account').send({ password: 'Password123' });
    expect(delUnauth.status).toBe(401);

    const exportUnauth = await request(app).get('/api/auth/export');
    expect(exportUnauth.status).toBe(401);

    const pwdUnauth = await request(app).patch('/api/auth/password').send({
      currentPassword: 'Password123',
      newPassword: 'NewPassword456',
    });
    expect(pwdUnauth.status).toBe(401);

    const token = issueJwt({
      _id: '507f1f77bcf86cd799439011',
      email: 'learner@example.com',
      name: 'Swing Learner',
    });

    const delAuth = await request(app)
      .delete('/api/auth/account')
      .set('Authorization', `Bearer ${token}`)
      .send({ password: 'Password123' });
    expect(delAuth.status).toBe(503);
    expect(delAuth.body.errorCode).toBe('DATABASE_UNAVAILABLE');
  });

  test('CORS allows native iOS (capacitor://localhost) and Android (https://localhost) mobile origins', async () => {
    const iosRes = await request(app)
      .get('/api/health')
      .set('Origin', 'capacitor://localhost');
    expect(iosRes.headers['access-control-allow-origin']).toBe('capacitor://localhost');

    const androidRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://localhost');
    expect(androidRes.headers['access-control-allow-origin']).toBe('https://localhost');
  });
});
