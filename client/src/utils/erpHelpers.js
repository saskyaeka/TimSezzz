// Rumus turunan dari data dashboard.
// Semua fungsi menerima `data` (isi getInitialData) sebagai parameter pertama.

export const findPartner = (data, id) => {
  if (!id) return null;
  if (typeof id === 'object' && id.name) return id;
  const fromList = (data?.partners || []).find((p) => p.id === id);
  if (fromList) return fromList;

  // Fallback dari manifes jika data partners belum dimuat terpisah
  const manifests = data?.manifest || data?.manifests || [];
  const fromManifest = manifests.find((m) => m.partner_id === id || m.p === id);
  if (fromManifest && (fromManifest.partner_name || fromManifest.name)) {
    return {
      id,
      name: fromManifest.partner_name || fromManifest.name || id,
      type: fromManifest.type || 'Gerai',
      zone: fromManifest.zone || 'Zona Pusat',
      sent: 0,
      sold: 0,
      returned: 0,
    };
  }

  // Fallback dari inventaris mitra
  if (data?.partnerInventory && data.partnerInventory.partnerId === id) {
    return {
      id,
      name: data.partnerInventory.name || 'Gerai Saya',
      type: data.partnerInventory.type || 'Gerai',
      zone: data.partnerInventory.zone || 'Zona Pusat',
      sent: data.partnerInventory.sent || 0,
      sold: data.partnerInventory.sold || 0,
      returned: data.partnerInventory.returned || 0,
    };
  }

  return { id, name: String(id), type: 'Gerai', zone: 'Zona Pusat', sent: 0, sold: 0, returned: 0 };
};

export const findIngredient = (data, id) =>
  (data?.ingredients || []).find((i) => (i.id || i.ingredient_id) === id) || {
    id,
    name: id,
    unit: 'g',
    price: 0,
    stock: 0,
    rop: 0,
  };

// Sisa stok di satu mitra
export const stockOf = (p) => Math.max(0, (p?.sent || 0) - (p?.sold || 0) - (p?.returned || 0));

// [INTEGRASI BACKEND: Membaca left_qty dari PostgreSQL atau fallback ke availableColdStock]
export const coldStock = (data) => {
  const fromBatches = (data?.batches || []).reduce((a, b) => a + Number(b.left_qty ?? b.left ?? b.qty ?? 0), 0);
  if (fromBatches > 0 || (data?.batches && data.batches.length > 0)) {
    return fromBatches;
  }
  return Number(data?.availableColdStock ?? data?.pos?.availableColdStock ?? 0);
};

// Total stok yang sedang berada di mitra
export const floating = (data) => (data?.partners || []).reduce((a, p) => a + stockOf(p), 0);

// Total butir yang masih di jalan (manifes belum selesai)
export const inTransit = (data) =>
  (data?.manifest || data?.manifests || []).filter((m) => !m.done && m.status !== 'terkirim').reduce((a, m) => a + Number(m.qty || 0), 0);

// [INTEGRASI BACKEND: Penanganan HPP dengan struktur recipe / BOM dari database]
export function hpp(data) {
  const recipe = data?.recipe || data?.bom || {};
  const bomMap = recipe.bom || (typeof recipe.items === 'object' && !Array.isArray(recipe.items) ? recipe.items : {});
  const opex = Number(recipe.opex ?? recipe.opex_per_recipe ?? 45000);
  const yieldQty = Number(recipe.yield ?? recipe.yield_qty ?? 60) || 1;

  let mat = 0;
  if (Array.isArray(recipe.items)) {
    mat = recipe.items.reduce((a, item) => {
      const id = Array.isArray(item) ? item[0] : (item.ingredient_id || item.id);
      const q = Array.isArray(item) ? item[1] : (item.quantity ?? item.qty ?? 0);
      const ing = findIngredient(data, id);
      return a + (ing?.price || 0) * Number(q || 0);
    }, 0);
  } else if (bomMap && typeof bomMap === 'object') {
    Object.entries(bomMap).forEach(([id, q]) => {
      const ing = findIngredient(data, id);
      mat += (ing?.price || 0) * Number(q || 0);
    });
  }

  return { mat, total: mat + opex, per: (mat + opex) / yieldQty };
}

// Tagihan satu mitra: hanya bakpau terjual yang ditagih, retur tidak ditagih
export function settle(data, p) {
  const price = p?.price_per_unit != null ? Number(p.price_per_unit) : Number(data?.price?.mitra ?? 9000);
  const gross = Number(p?.sold || 0) * price;
  return { gross, net: gross };
}

// Tambah satu catatan ke buku besar (terbaru di atas, maksimal 30 catatan).
// Mengembalikan data baru, jadi dipakai di dalam setData((d) => addLog(d, ...)).
export function addLog(data, kind, text, by = '') {
  const currentLedger = Array.isArray(data?.ledger) ? data.ledger : [];
  return { ...data, ledger: [{ t: new Date(), kind, text, by }, ...currentLedger].slice(0, 30) };
}

// Katalog produk kasir. cold = butir yang diambil dari cold storage, disc = diskon paket
export const POS_PRODUCTS = [
  { id: 'hangat', name: 'Bakpau hangat', note: 'Satuan, dari kukusan toko', disc: 0, cold: 0, isStandard: true },
  { id: 'pack6', name: 'Pack beku isi 6', note: 'Dari cold storage pusat', disc: 1 / 12, cold: 6, isStandard: true },
  {
    id: 'pack12',
    name: 'Pack beku isi 12',
    note: 'Dari cold storage pusat',
    disc: 0.125,
    cold: 12,
    isStandard: true,
  },
];

// Menu / Barang yang diproduksi dan dijual oleh pusat ke kasir & mitra
export const PUSAT_CATALOG_ITEMS = [
  { id: 'bp-ayam', name: 'Bakpau Ayam Gurih (Standar)', category: 'Bakpau Gurih', units: 1, note: 'Isian daging ayam cincang gurih bumbu racik' },
  { id: 'bp-cokelat', name: 'Bakpau Cokelat Lumer Belgia', category: 'Bakpau Manis', units: 1, note: 'Isian pasta cokelat leleh manis legit' },
  { id: 'bp-keju', name: 'Bakpau Keju Manis Susu', category: 'Bakpau Manis', units: 1, note: 'Isian keju cheddar olahan parut manis' },
  { id: 'bp-kacang', name: 'Bakpau Kacang Hijau Tradisional', category: 'Bakpau Tradisional', units: 1, note: 'Isian pasta kacang hijau lembut harum' },
  { id: 'pack6', name: 'Pack Beku Isi 6 (Kemasan Vakum)', category: 'Paket Beku', units: 6, note: 'Paket 6 butir siap kukus untuk stok gerai' },
  { id: 'pack12', name: 'Pack Beku Isi 12 (Kemasan Vakum)', category: 'Paket Beku', units: 12, note: 'Paket 12 butir hemat untuk stok gerai' },
];

// Helper mencari detail produk kasir (standar, custom, atau dinamis)
export const findPosProduct = (data, id, customList = []) => {
  return (
    customList.find((p) => p.id === id) ||
    (data?.posProducts || []).find((p) => p.id === id) ||
    POS_PRODUCTS.find((p) => p.id === id) || {
      id,
      name: id,
      note: '',
      price: data?.price?.kasir ?? 12000,
      cold: 0,
      isStandard: false,
    }
  );
};

// Harga produk kasir mengikuti harga kasir yang diatur pemilik, dibulatkan ke Rp100
export const posPrice = (data, p) => {
  if (!p) return 0;
  // Jika produk memiliki harga eksplisit dan bukan produk standar persentase
  if (p.price != null && !p.isStandard) return Number(p.price);
  const kasirPrice = Number(data?.price?.kasir ?? 12000);
  return Math.round((kasirPrice * (p?.cold || 1) * (1 - (p?.disc || 0))) / 100) * 100;
};

// Total isi keranjang kasir
export const cartTotal = (data, customList = []) =>
  Object.entries(data?.pos?.cart || {}).reduce(
    (a, [id, q]) => a + posPrice(data, findPosProduct(data, id, customList)) * q,
    0
  );

// Pemakaian bahan standar = takaran 1 resep x jumlah resep
export const stdUse = (data, id, resep) => {
  const items = data?.bom?.items;
  if (Array.isArray(items)) {
    const found = items.find((x) => (Array.isArray(x) ? x[0] === id : (x.ingredient_id || x.id) === id));
    if (found) return (Array.isArray(found) ? found[1] : (found.quantity || found.qty || 0)) * resep;
  }
  if (data?.bom?.bom && typeof data.bom.bom === 'object') {
    return Number(data.bom.bom[id] || 0) * resep;
  }
  return 0;
};

// Kurangi cold storage sebanyak n butir. Batch yang paling dekat kedaluwarsa diambil dulu.
// Mengembalikan daftar batch baru.
export function consumeCold(batches, n) {
  let rest = n;
  const taken = new Map();
  const sorted = [...(batches || [])].sort((a, c) => {
    const timeA = a.exp instanceof Date ? a.exp.getTime() : new Date(a.exp_date || a.exp || 0).getTime();
    const timeC = c.exp instanceof Date ? c.exp.getTime() : new Date(c.exp_date || c.exp || 0).getTime();
    return timeA - timeC;
  });

  for (const b of sorted) {
    if (rest <= 0) break;
    const available = Number(b.left_qty ?? b.left ?? b.qty ?? 0);
    const take = Math.min(available, rest);
    taken.set(b.id, take);
    rest -= take;
  }

  return (batches || []).map((b) => {
    if (!taken.has(b.id)) return b;
    const current = Number(b.left_qty ?? b.left ?? b.qty ?? 0);
    const updated = Math.max(0, current - taken.get(b.id));
    return { ...b, left: updated, left_qty: updated };
  });
}

// Label status pesanan stok mitra: [warna, teks]
export const ORDER_STATUS = {
  menunggu: ['warn', 'Menunggu persetujuan'],
  disetujui: ['good', 'Disetujui, dijadwalkan kurir'],
  ditolak: ['bad', 'Ditolak'],
};

// Jumlah retur dan pesanan yang menunggu keputusan pemilik
export const pendingApprovals = (data) =>
  (data?.claims || []).filter((c) => c.status === 'menunggu').length +
  (data?.orders || []).filter((o) => o.status === 'menunggu').length;

// Angka kecil di samping nama tab (0 = tidak ditampilkan)
export const tabBadge = (data, role, i) =>
  role === 'owner' && i === 3 ? pendingApprovals(data) : 0;

// Membuat kode unik untuk data baru, contoh: newId('m') -> "mlr8k2x1a"
export const newId = (prefix) => prefix + Date.now().toString(36);

export const RECIPE_PRESETS_KEY = 'paolotory_recipe_presets';

export const DEFAULT_RECIPE_PRESETS = [
  {
    name: 'Bakpau Ayam Gurih (Standar)',
    yield: 60,
    opex: 45000,
    items: [
      { ingredientId: 'tepung', quantity: 6000 },
      { ingredientId: 'gula', quantity: 1200 },
      { ingredientId: 'ragi', quantity: 80 },
      { ingredientId: 'ayam', quantity: 4000 },
      { ingredientId: 'bumbu', quantity: 500 },
      { ingredientId: 'plastik', quantity: 60 },
    ],
  },
  {
    name: 'Bakpau Cokelat Lumer Belgia',
    yield: 60,
    opex: 45000,
    items: [
      { ingredientId: 'tepung', quantity: 6000 },
      { ingredientId: 'gula', quantity: 1200 },
      { ingredientId: 'ragi', quantity: 80 },
      { ingredientId: 'cokelat', quantity: 3500 },
      { ingredientId: 'mentega', quantity: 400 },
      { ingredientId: 'plastik', quantity: 60 },
    ],
  },
  {
    name: 'Bakpau Keju Manis Susu',
    yield: 60,
    opex: 45000,
    items: [
      { ingredientId: 'tepung', quantity: 6000 },
      { ingredientId: 'gula', quantity: 1000 },
      { ingredientId: 'ragi', quantity: 80 },
      { ingredientId: 'keju', quantity: 3000 },
      { ingredientId: 'susu', quantity: 500 },
      { ingredientId: 'plastik', quantity: 60 },
    ],
  },
  {
    name: 'Bakpau Kacang Hijau Tradisional',
    yield: 60,
    opex: 45000,
    items: [
      { ingredientId: 'tepung', quantity: 6000 },
      { ingredientId: 'gula', quantity: 1500 },
      { ingredientId: 'ragi', quantity: 80 },
      { ingredientId: 'kacang_hijau', quantity: 3600 },
      { ingredientId: 'minyak', quantity: 300 },
      { ingredientId: 'plastik', quantity: 60 },
    ],
  },
];

