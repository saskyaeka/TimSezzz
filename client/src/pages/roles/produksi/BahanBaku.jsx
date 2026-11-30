import { useState } from 'react';
import { rp, nf2 } from '../../../utils/formatters';
import erpService from '../../../api/erpService';

// Tab 1: Stok bahan baku & Pengadaan
export default function BahanBaku({ data, notify, refreshData }) {
  const [showAdd, setShowAdd] = useState(false);
  const [showRestock, setShowRestock] = useState(false);
  const [ingForm, setIngForm] = useState({ id: '', name: '', unit: 'g', price: '', stock: '0', rop: '100' });
  const [formMsg, setFormMsg] = useState(null);

  // Form Tambah Stok (Restok)
  const [restockForm, setRestockForm] = useState({
    ingredientId: '',
    quantity: '',
    unitPrice: '',
    note: '',
  });
  const [restockMsg, setRestockMsg] = useState(null);

  const low = (data.ingredients || []).filter((i) => i.stock <= i.rop);

  const handleCreateIngredient = async (e) => {
    e.preventDefault();
    if (!ingForm.id.trim() || !ingForm.name.trim() || !ingForm.unit.trim()) {
      return setFormMsg({ kind: 'bad', text: 'ID, nama, dan satuan bahan wajib diisi.' });
    }
    const price = Number(ingForm.price);
    if (!(price >= 0)) {
      return setFormMsg({ kind: 'bad', text: 'Harga bahan harus berupa angka minimal 0.' });
    }
    try {
      await erpService.createIngredient({
        id: ingForm.id.trim().toLowerCase(),
        name: ingForm.name.trim(),
        unit: ingForm.unit.trim(),
        price,
        stock: Number(ingForm.stock || 0),
        rop: Number(ingForm.rop || 0),
      });
      notify(`Bahan ${ingForm.name} berhasil disimpan ke database`);
      setIngForm({ id: '', name: '', unit: 'g', price: '', stock: '0', rop: '100' });
      setShowAdd(false);
      setFormMsg(null);
      if (typeof refreshData === 'function') refreshData();
    } catch (err) {
      setFormMsg({ kind: 'bad', text: err.message || 'Gagal menyimpan bahan baku ke database' });
    }
  };

  const openRestockModal = (ingId = '') => {
    const selectedId = ingId || data.ingredients?.[0]?.id || '';
    const ing = (data.ingredients || []).find((i) => i.id === selectedId);
    setRestockForm({
      ingredientId: selectedId,
      quantity: '',
      unitPrice: ing?.price != null ? String(ing.price) : '',
      note: '',
    });
    setRestockMsg(null);
    setShowRestock(true);
    setShowAdd(false);
  };

  const handleRestockSubmit = async (e) => {
    e.preventDefault();
    const targetIng = (data.ingredients || []).find((i) => i.id === restockForm.ingredientId);
    if (!targetIng) {
      return setRestockMsg({ kind: 'bad', text: 'Pilih bahan baku yang ingin ditambah stoknya.' });
    }
    const qty = Number(restockForm.quantity);
    if (!(qty > 0)) {
      return setRestockMsg({ kind: 'bad', text: 'Jumlah penambahan stok harus berupa angka lebih dari 0.' });
    }
    const unitPrice = restockForm.unitPrice !== '' ? Number(restockForm.unitPrice) : targetIng.price;
    if (unitPrice !== undefined && !(unitPrice >= 0)) {
      return setRestockMsg({ kind: 'bad', text: 'Harga beli satuan tidak boleh bernilai negatif.' });
    }

    try {
      await erpService.restockIngredient({
        ingredientId: restockForm.ingredientId,
        quantity: qty,
        unitPrice,
        note: restockForm.note.trim() || `Restok bahan baku ${targetIng.name}`,
      });
      notify(`Stok ${targetIng.name} berhasil ditambah +${qty} ${targetIng.unit}!`);
      setShowRestock(false);
      setRestockMsg(null);
      if (typeof refreshData === 'function') refreshData();
    } catch (err) {
      setRestockMsg({ kind: 'bad', text: err.message || 'Gagal menambahkan stok bahan baku' });
    }
  };

  // Terbitkan PO cepat untuk bahan yang berada di bawah ROP
  const issuePo = async (id) => {
    const ing = (data.ingredients || []).find((i) => i.id === id);
    if (!ing) return;
    const qty = Math.max(10, (Number(ing.rop) || 10) * 2);
    try {
      await erpService.restockIngredient({
        ingredientId: id,
        quantity: qty,
        note: `Restok otomatis ROP: ${ing.name}`,
      });
      notify(`PO ${ing.name} (+${qty} ${ing.unit}) berhasil diproses dan stok bertambah`);
      if (typeof refreshData === 'function') refreshData();
    } catch (err) {
      notify(err.message || 'Gagal memproses PO di server');
    }
  };

  const currentRestockIng = (data.ingredients || []).find((i) => i.id === restockForm.ingredientId);

  return (
    <div className="panel">
      <div className="row sp" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2>Stok bahan baku</h2>
          <span className="small muted">{low.length} bahan perlu dipesan ulang</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn sm"
            onClick={() => {
              if (showRestock) setShowRestock(false);
              else openRestockModal();
            }}
          >
            {showRestock ? 'Tutup Restok' : '+ Tambah Stok Bahan'}
          </button>
          <button
            type="button"
            className="btn sm primary"
            onClick={() => {
              setShowAdd((s) => !s);
              setShowRestock(false);
            }}
          >
            {showAdd ? 'Tutup Form' : '+ Tambah Bahan Baru'}
          </button>
        </div>
      </div>

      {showAdd && (
        <form style={{ marginTop: 14, padding: 14, background: 'var(--steam)', borderRadius: 8 }} onSubmit={handleCreateIngredient}>
          <h3>Tambah Bahan Baku Baru</h3>
          <div className="grid g3">
            <div className="field">
              <label htmlFor="ingId">ID Bahan (Kecil tanpa spasi)</label>
              <input
                id="ingId"
                placeholder="Contoh: cokelat"
                value={ingForm.id}
                onChange={(e) => setIngForm({ ...ingForm, id: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="ingName">Nama Bahan</label>
              <input
                id="ingName"
                placeholder="Contoh: Pasta Cokelat"
                value={ingForm.name}
                onChange={(e) => setIngForm({ ...ingForm, name: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="ingUnit">Satuan</label>
              <input
                id="ingUnit"
                placeholder="Contoh: g atau pcs"
                value={ingForm.unit}
                onChange={(e) => setIngForm({ ...ingForm, unit: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="ingPrice">Harga Beli per Satuan (Rp)</label>
              <input
                id="ingPrice"
                type="number"
                min="0"
                placeholder="Contoh: 45"
                value={ingForm.price}
                onChange={(e) => setIngForm({ ...ingForm, price: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="ingStock">Stok Awal</label>
              <input
                id="ingStock"
                type="number"
                min="0"
                value={ingForm.stock}
                onChange={(e) => setIngForm({ ...ingForm, stock: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="ingRop">Batas Pesan Ulang (ROP)</label>
              <input
                id="ingRop"
                type="number"
                min="0"
                value={ingForm.rop}
                onChange={(e) => setIngForm({ ...ingForm, rop: e.target.value })}
              />
            </div>
          </div>
          {formMsg && <div className={`msg ${formMsg.kind}`}>{formMsg.text}</div>}
          <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
            <button type="submit" className="btn sm primary">Simpan Bahan ke Database</button>
            <button type="button" className="btn sm" onClick={() => setShowAdd(false)}>Batal</button>
          </div>
        </form>
      )}

      {showRestock && (
        <form style={{ marginTop: 14, padding: 14, background: 'var(--steam)', borderRadius: 8, borderLeft: '4px solid var(--accent, #3b82f6)' }} onSubmit={handleRestockSubmit}>
          <h3>Tambah Stok Bahan Baku (Restok / PO Masuk)</h3>
          <p className="small muted" style={{ margin: '4px 0 12px' }}>
            Input stok masuk untuk menambah persediaan bahan baku di gudang database secara permanen.
          </p>
          <div className="grid g3">
            <div className="field">
              <label htmlFor="restockId">Pilih Bahan Baku</label>
              <select
                id="restockId"
                value={restockForm.ingredientId}
                onChange={(e) => {
                  const newId = e.target.value;
                  const ing = (data.ingredients || []).find((i) => i.id === newId);
                  setRestockForm({
                    ...restockForm,
                    ingredientId: newId,
                    unitPrice: ing?.price != null ? String(ing.price) : restockForm.unitPrice,
                  });
                }}
              >
                {(data.ingredients || []).map((ing) => (
                  <option key={ing.id} value={ing.id}>
                    {ing.name} (Stok: {nf2(ing.stock)} {ing.unit})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="restockQty">
                Jumlah Masuk ({currentRestockIng?.unit || 'satuan'})
              </label>
              <input
                id="restockQty"
                type="number"
                min="0.001"
                step="any"
                placeholder="Contoh: 1000"
                value={restockForm.quantity}
                onChange={(e) => setRestockForm({ ...restockForm, quantity: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="restockPrice">
                Harga Beli Satuan (Rp/{currentRestockIng?.unit || 'satuan'})
              </label>
              <input
                id="restockPrice"
                type="number"
                min="0"
                step="any"
                placeholder="Contoh: 12"
                value={restockForm.unitPrice}
                onChange={(e) => setRestockForm({ ...restockForm, unitPrice: e.target.value })}
              />
            </div>
          </div>
          <div className="field" style={{ marginTop: 8 }}>
            <label htmlFor="restockNote">Catatan Restok (Opsional)</label>
            <input
              id="restockNote"
              placeholder="Contoh: Pembelian dari Toko Bahan Roti / Pasar"
              value={restockForm.note}
              onChange={(e) => setRestockForm({ ...restockForm, note: e.target.value })}
            />
          </div>
          {restockMsg && <div className={`msg ${restockMsg.kind}`}>{restockMsg.text}</div>}
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <button type="submit" className="btn sm primary">Simpan Penambahan Stok</button>
            <button type="button" className="btn sm" onClick={() => setShowRestock(false)}>Batal</button>
          </div>
        </form>
      )}

      <div className="scroll" style={{ marginTop: 8 }}>
        <table>
          <thead>
            <tr>
              <th>Bahan</th>
              <th className="r">Stok</th>
              <th className="r">Batas pesan ulang</th>
              <th className="r">Harga beli terkini</th>
              <th>Status</th>
              <th className="r">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {(data.ingredients || []).length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', padding: '24px' }} className="muted">
                  Belum ada data bahan baku. Klik <b>"+ Tambah Bahan Baru"</b> di atas untuk mendaftarkan bahan.
                </td>
              </tr>
            ) : (
              data.ingredients.map((i) => {
                const isLow = i.stock <= i.rop;
                return (
                  <tr key={i.id}>
                    <td>
                      <b>{i.name}</b>
                    </td>
                    <td className="r num">
                      {nf2(i.stock)} {i.unit}
                    </td>
                    <td className="r num">
                      {nf2(i.rop)} {i.unit}
                    </td>
                    <td className="r num">
                      {rp(i.price)}/{i.unit}
                    </td>
                    <td>
                      {isLow ? (
                        <span className="pill warn">Pesan ulang</span>
                      ) : (
                        <span className="pill good">Aman</span>
                      )}
                    </td>
                    <td className="r">
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn sm primary"
                          title="Tambah stok bahan ini"
                          onClick={() => openRestockModal(i.id)}
                        >
                          + Stok
                        </button>
                        {isLow && (
                          <button
                            type="button"
                            className="btn sm"
                            title="Otomatis pesan sesuai batas ROP"
                            onClick={() => issuePo(i.id)}
                          >
                            Auto PO
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
