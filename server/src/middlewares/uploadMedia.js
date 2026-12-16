const multer = require('multer');

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error('Format berkas tidak didukung. Gunakan gambar JPG, PNG, atau WebP.');
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

function uploadProofImage(fieldName = 'photo') {
  return (req, res, next) => {
    upload.single(fieldName)(req, res, (err) => {
      if (!err) return next();
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          success: false,
          message: 'Ukuran foto bukti maksimal 2 MB.',
        });
      }
      return res.status(err.status || 400).json({
        success: false,
        message: err.message || 'Gagal memproses berkas unggahan.',
      });
    });
  };
}

module.exports = {
  uploadProofImage,
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
};
