import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from '../src/schemas/authSchema';

const validRegister = {
  name: 'Saskya',
  email: 'saskya@example.com',
  password: 'Rahasia1',
  confirmPassword: 'Rahasia1',
};

const firstError = (schema, input) => schema.safeParse(input).error?.issues[0].message;

describe('loginSchema', () => {
  it('TC-01 menerima email dan kata sandi yang valid', () => {
    const result = loginSchema.safeParse({ email: 'kasir@example.com', password: 'Rahasia1' });
    expect(result.success).toBe(true);
  });

  it('TC-02 menolak email kosong', () => {
    expect(firstError(loginSchema, { email: '', password: 'Rahasia1' })).toBe('Email wajib diisi');
  });

  it('TC-03 menolak format email salah', () => {
    expect(firstError(loginSchema, { email: 'bukan-email', password: 'Rahasia1' })).toBe(
      'Format email tidak valid'
    );
  });

  it('TC-04 menolak kata sandi kosong', () => {
    expect(firstError(loginSchema, { email: 'kasir@example.com', password: '' })).toBe(
      'Kata sandi wajib diisi'
    );
  });
});

describe('registerSchema', () => {
  it('TC-05 menerima kata sandi tepat 8 karakter (batas bawah)', () => {
    expect(registerSchema.safeParse(validRegister).success).toBe(true);
  });

  it('TC-06 menolak kata sandi 7 karakter (di bawah batas)', () => {
    const input = { ...validRegister, password: 'Rahas1a', confirmPassword: 'Rahas1a' };
    expect(firstError(registerSchema, input)).toBe('Kata sandi minimal 8 karakter');
  });

  it('TC-07 menolak kata sandi tanpa angka', () => {
    const input = { ...validRegister, password: 'RahasiaSaja', confirmPassword: 'RahasiaSaja' };
    expect(firstError(registerSchema, input)).toBe('Kata sandi harus mengandung angka');
  });

  it('TC-08 menolak konfirmasi kata sandi yang berbeda', () => {
    const input = { ...validRegister, confirmPassword: 'Rahasia2' };
    expect(firstError(registerSchema, input)).toBe('Konfirmasi kata sandi tidak cocok');
  });
});
