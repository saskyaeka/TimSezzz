const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { uploadProofImage } = require('../src/middlewares/uploadMedia');
const cloudStorage = require('../src/services/cloudStorage');

async function withServer(app, run) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('uploadProofImage menerima gambar valid di memory buffer dan mengunggah ke Supabase Storage', async (t) => {
  t.mock.method(cloudStorage, 'uploadBufferToSupabase', async ({ mimetype, folder }) => {
    assert.equal(mimetype, 'image/png');
    assert.equal(folder, 'epod/MNF-01');
    return 'https://demo.supabase.co/storage/v1/object/public/paolotory-epod/epod/MNF-01/bukti.png';
  });

  const app = express();
  app.post('/deliver/:id', uploadProofImage('photo'), async (req, res) => {
    const url = await cloudStorage.uploadBufferToSupabase({
      buffer: req.file.buffer,
      mimetype: req.file.mimetype,
      folder: `epod/${req.params.id}`,
    });
    res.status(200).json({ success: true, photoUrl: url, size: req.file.size });
  });

  await withServer(app, async (baseUrl) => {
    const form = new FormData();
    form.append('photo', new Blob([Buffer.from('fake-png-bytes')], { type: 'image/png' }), 'bukti.png');
    const res = await fetch(`${baseUrl}/deliver/MNF-01`, { method: 'POST', body: form });
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.match(body.photoUrl, /^https:\/\/demo\.supabase\.co\/storage\/v1\/object\/public\//);
  });
});

test('uploadProofImage menolak berkas non-gambar (PDF/EXE) dengan status 400', async () => {
  const app = express();
  app.post('/deliver', uploadProofImage('photo'), (req, res) => res.json({ success: true }));

  await withServer(app, async (baseUrl) => {
    const form = new FormData();
    form.append('photo', new Blob([Buffer.from('%PDF-1.4')], { type: 'application/pdf' }), 'dokumen.pdf');
    const res = await fetch(`${baseUrl}/deliver`, { method: 'POST', body: form });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.success, false);
  });
});

test('uploadProofImage menolak ukuran gambar melebihi batas 2 MB dengan status 413', async () => {
  const app = express();
  app.post('/deliver', uploadProofImage('photo'), (req, res) => res.json({ success: true }));

  await withServer(app, async (baseUrl) => {
    const oversized = Buffer.alloc(2 * 1024 * 1024 + 10, 0xff);
    const form = new FormData();
    form.append('photo', new Blob([oversized], { type: 'image/jpeg' }), 'besar.jpg');
    const res = await fetch(`${baseUrl}/deliver`, { method: 'POST', body: form });
    const body = await res.json();
    assert.equal(res.status, 413);
    assert.equal(body.success, false);
  });
});
