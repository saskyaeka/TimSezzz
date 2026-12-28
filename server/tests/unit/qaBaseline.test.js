const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeEmail,
  validateLoginInput,
  validateRegistrationInput,
} = require('../../src/utils/authValidation');

describe('QA & DevOps Baseline Suite - PAOLOTORY (Sprint 1)', () => {
  test('memastikan environment Node.js test runner aktif dan versi >= 18', () => {
    const majorNodeVersion = Number(process.versions.node.split('.')[0]);
    assert.ok(majorNodeVersion >= 18, 'Versi Node.js minimal v18');
  });

  test('memverifikasi modul utilitas authValidation ter-export lengkap', () => {
    assert.equal(typeof normalizeEmail, 'function');
    assert.equal(typeof validateLoginInput, 'function');
    assert.equal(typeof validateRegistrationInput, 'function');
  });

  test('memvalidasi boundary case dan aturan autentikasi dasar proyek', () => {
    assert.equal(normalizeEmail('  Mitra.Bao@Example.COM '), 'mitra.bao@example.com');
    assert.equal(
      validateRegistrationInput({
        name: 'Mitra BaoStation',
        email: 'mitra.bao@example.com',
        password: 'Paolotory123',
      }),
      null
    );
    assert.equal(
      validateLoginInput({ email: 'mitra.bao@example.com', password: 'Paolotory123' }),
      null
    );
  });
});
