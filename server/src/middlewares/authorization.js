const VALID_ROLES = new Set(['owner', 'kitchen', 'pos', 'courier', 'partner']);

/**
 * Middleware otorisasi Role-Based Access Control (RBAC).
 * Memastikan pengguna terautentikasi memiliki salah satu peran yang diizinkan.
 */
function authorizeRoles(...allowedRoles) {
  const invalidRoles = allowedRoles.filter((role) => !VALID_ROLES.has(role));
  if (allowedRoles.length === 0 || invalidRoles.length > 0) {
    throw new Error(`Konfigurasi peran RBAC tidak valid: ${invalidRoles.join(', ')}`);
  }

  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak untuk peran ini.',
      });
    }
    return next();
  };
}

module.exports = { authorizeRoles, VALID_ROLES };