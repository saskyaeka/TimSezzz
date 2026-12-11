import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import InputText from '../components/InputText';
import PrimaryButton from '../components/PrimaryButton';
import { loginSchema } from '../schemas/authSchema';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001';

export default function LoginPage() {
  const [submitError, setSubmitError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (data) => {
    setSubmitError('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: data.email.trim().toLowerCase(),
          password: data.password,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        setSubmitError(result.message || 'Gagal masuk. Periksa kembali email dan kata sandi Anda.');
        return;
      }

      if (result.token) {
        localStorage.setItem('paolotory_token', result.token);
      }
    } catch {
      setSubmitError('Tidak dapat terhubung ke server. Silakan coba beberapa saat lagi.');
    }
  };

  return (
    <main className="auth">
      <div className="box">
        <div className="brand">
          <div><b>PAOLOTORY</b><small>Enterprise</small></div>
        </div>
        <h1>Masuk</h1>
        {submitError && <p className="err" role="alert">{submitError}</p>}
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <InputText id="email" label="Email" type="email" autoComplete="username"
            error={errors.email?.message} {...register('email')} />
          <InputText id="pass" label="Kata sandi" type="password" autoComplete="current-password"
            error={errors.password?.message} {...register('password')} />
          <PrimaryButton type="submit" loading={isSubmitting}>Masuk</PrimaryButton>
        </form>
        <div className="foot">
          <span>Belum punya akun? <Link className="link" to="/register">Daftar</Link></span>
        </div>
      </div>
    </main>
  );
}
