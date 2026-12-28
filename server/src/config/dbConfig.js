const LOCAL_DB_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function resolveSslConfig(env = process.env, connectionString = '') {
  const explicitSsl = env.DB_SSL?.trim().toLowerCase();
  if (explicitSsl === 'true' || explicitSsl === '1') {
    return { rejectUnauthorized: false };
  }
  if (explicitSsl === 'false' || explicitSsl === '0') {
    return false;
  }

  if (connectionString) {
    try {
      const parsed = new URL(connectionString);
      const sslMode = parsed.searchParams.get('sslmode')?.trim().toLowerCase();
      if (sslMode === 'disable') {
        return false;
      }
      if (sslMode) {
        return { rejectUnauthorized: false };
      }
      if (parsed.hostname && !LOCAL_DB_HOSTS.has(parsed.hostname.toLowerCase())) {
        return { rejectUnauthorized: false };
      }
    } catch {
      return false;
    }
    return false;
  }

  const host = (env.DB_HOST || 'localhost').trim().toLowerCase();
  return LOCAL_DB_HOSTS.has(host) ? false : { rejectUnauthorized: false };
}

function buildPoolConfig(env = process.env) {
  if (env.DATABASE_URL) {
    const ssl = resolveSslConfig(env, env.DATABASE_URL);
    return ssl
      ? { connectionString: env.DATABASE_URL, ssl }
      : { connectionString: env.DATABASE_URL };
  }

  const ssl = resolveSslConfig(env);
  return {
    host: env.DB_HOST || 'localhost',
    port: Number(env.DB_PORT) || 5432,
    user: env.DB_USER || 'postgres',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'paolotory',
    ...(ssl ? { ssl } : {}),
  };
}

module.exports = { buildPoolConfig, resolveSslConfig };
