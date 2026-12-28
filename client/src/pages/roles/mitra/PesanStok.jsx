import { useState } from 'react';
import { dstr, nf, rp } from '../../../utils/formatters';
import { ORDER_STATUS, PUSAT_CATALOG_ITEMS, stockOf } from '../../../utils/erpHelpers';
import erpService from '../../../api/erpService';

// Tab 2: Pesan stok ke pemilik pusat dengan memilih menu / barang
export default function PesanStok({ data, user, partner, refreshData }) {
  // Keranjang pemesanan per varian menu: { [productId]: quantity }
  const [orderItems, setOrderItems] = useState({});
  const [selectedProductId, setSelectedProductId] = useState('');
  const [addQtyInput, setAddQtyInput] = useState('10');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState(null); // { text, kind }
  const [submitting, setSubmitting] = useState(false);

  const mine = (data.orders || []).filter(
    (o) => o.p === partner?.id || o.partner_id === partner?.id
  );

  // Gabungkan katalog standar pusat dengan menu tambahan yang terdaftar di sistem
  const customProducts = (data.posProducts || []).filter((p) => !p.isStandard);
  const catalog = [
    ...PUSAT_CATALOG_ITEMS,
    ...customProducts.map((cp) => ({
      id: cp.id,
      name: cp.name,
      category: 'Menu Tambahan Pusat',
      units: Number(cp.coldUnits ?? cp.cold ?? 1) || 1,
      note: cp.note || 'Produk dari pusat',
    })),
  ];

  const pricePerUnit = Number(data?.price?.mitra ?? 9000);

  // Hitung jumlah butir untuk suatu item katalog
  const getItemPrice = (item) => {
    const units = item.units || 1;
    return units * pricePerUnit;
  };

  // Tambah / kurangi qty item tertentu
  const updateItemQty = (id, newQty) => {
    const q = Math.max(0, Number(newQty) || 0);
    setOrderItems((prev) => {
      const next = { ...prev };
      if (q > 0) next[id] = q;
      else delete next[id];
      return next;
    });
    setMsg(null);
  };

  const handleQuickAdd = (e) => {
    e.preventDefault();
    if (!selectedProductId) {
      return setMsg({ kind: 'bad', text: 'Pilih menu / barang yang ingin ditambahkan.' });
    }
    const q = Number(addQtyInput);
    if (!Number.isInteger(q) || q < 1) {
      return setMsg({ kind: 'bad', text: 'Jumlah pesanan minimal 1.' });
    }
    const current = orderItems[selectedProductId] || 0;
    updateItemQty(selectedProductId, current + q);
    setMsg(null);
  };

  // Hitung total butir fisik dan estimasi tagihan
  const selectedEntries = Object.entries(orderItems).filter(([, q]) => q > 0);
  const totalUnits = selectedEntries.reduce((sum, [id, q]) => {
    const item = catalog.find((c) => c.id === id);
    const multiplier = item?.units || 1;
    return sum + q * multiplier;
  }, 0);

  const totalBill = totalUnits * pricePerUnit;

  // Format rincian menu untuk disimpan ke catatan pesanan
  const formatMenuSummary = () => {
    return selectedEntries
      .map(([id, q]) => {
        const item = catalog.find((c) => c.id === id);
        return `${q}x ${item?.name || id}`;
      })
      .join(', ');
  };

  const send = async (e) => {
    e.preventDefault();

    if (totalUnits < 1) {
      return setMsg({
        kind: 'bad',
        text: 'Pilih minimal satu menu/barang dan tentukan jumlah pesanan terlebih dahulu.',
      });
    }

    if (user?.role !== 'partner') {
      return setMsg({
        kind: 'bad',
        text: 'Mode Pemilik (Hanya Tinjauan): Pesanan stok hanya dapat diajukan oleh akun Mitra terkait.',
      });
    }

    const menuSummary = formatMenuSummary();
    const fullNote = note.trim()
      ? `Menu: ${menuSummary} | Catatan: ${note.trim()}`
      : `Menu: ${menuSummary}`;

    setSubmitting(true);
    setMsg(null);
    try {
      await erpService.createPartnerOrder({
        quantity: totalUnits,
        note: fullNote,
      });

      setMsg({
        kind: 'good',
        text: `Pesanan (${totalUnits} butir) berhasil dikirim ke database! Menunggu persetujuan pemilik pusat.`,
      });
      setOrderItems({});
      setNote('');
      if (typeof refreshData === 'function') refreshData();
    } catch (err) {
      setMsg({ kind: 'bad', text: err.message || 'Gagal mengirim pesanan ke server.' });
    } finally {
      setSubmitting(false);
    }
  };

  // Helper menampilkan catatan atau rincian menu di tabel riwayat
  const renderOrderNote = (noteText) => {
    if (!noteText) return null;
    if (noteText.startsWith('Menu:')) {
      const parts = noteText.split('|');
      const menuPart = parts[0].replace('Menu:', '').trim();
      const extraPart = parts[1] ? parts[1].replace('Catatan:', '').trim() : '';
      return (
        <div style={{ marginTop: 4 }}>
          <div className="small" style={{ color: 'var(--brand)', fontWeight: 500 }}>
            {menuPart}
          </div>
          {extraPart && <div className="small muted">Catatan: {extraPart}</div>}
        </div>
      );
    }
    return <div className="small muted">{noteText}</div>;
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      {/* Panel Informasi Gerai */}
      <div className="panel" style={{ padding: '16px 20px' }}>
        <div className="row sp">
          <div>
            <h2 style={{ margin: 0 }}>Pemesanan Stok Gerai Mitra</h2>
            <p className="muted small" style={{ margin: '4px 0 0' }}>
              Gerai: <b>{partner?.name || 'Gerai Mitra'}</b> ({partner?.type || 'Gerai'}) · Stok saat ini:{' '}
              <b className="num">{nf(stockOf(partner))}</b> butir
            </p>
          </div>
          <div>
            <span className="small muted">Harga Pembelian Mitra: </span>
            <b className="num" style={{ color: 'var(--brand)', fontSize: 16 }}>
              {rp(pricePerUnit)} / butir
            </b>
          </div>
        </div>
      </div>

      <div className="grid g-main">
        {/* Kolom Kiri: Pilihan Menu & Barang dari Pusat */}
        <div className="stack" style={{ gap: 16 }}>
          <div className="panel">
            <h2>Pilih Menu / Barang yang Dijual oleh Pusat</h2>
            <p className="muted small" style={{ margin: '4px 0 14px' }}>
              Klik tombol tambah (<b>+</b>) atau isi jumlah pesanan pada menu yang ingin Anda pasok ke gerai.
            </p>

            {/* Form Cepat Pilihan Dropdown */}
            <form
              onSubmit={handleQuickAdd}
              style={{
                display: 'flex',
                gap: 10,
                alignItems: 'flex-end',
                flexWrap: 'wrap',
                padding: '12px',
                background: 'var(--bg)',
                borderRadius: '8px',
                marginBottom: 16,
              }}
            >
              <div style={{ flex: '1 1 200px' }}>
                <label htmlFor="qpMenu" style={{ fontSize: 12, marginBottom: 4 }}>
                  Pilih Menu Pusat
                </label>
                <select
                  id="qpMenu"
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  style={{ width: '100%', fontSize: 13 }}
                >
                  <option value="">-- Pilih menu / varian pusat --</option>
                  {catalog.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({rp(getItemPrice(c))})
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ width: 100 }}>
                <label htmlFor="qpQty" style={{ fontSize: 12, marginBottom: 4 }}>
                  Jumlah
                </label>
                <input
                  id="qpQty"
                  type="number"
                  min="1"
                  step="1"
                  value={addQtyInput}
                  onChange={(e) => setAddQtyInput(e.target.value)}
                  style={{ width: '100%', fontSize: 13 }}
                />
              </div>
              <button type="submit" className="btn sm primary">
                + Tambah ke Pesanan
              </button>
            </form>

            {/* Daftar Kartu Menu Barang Pusat */}
            <div className="grid g2" style={{ gap: 12 }}>
              {catalog.map((item) => {
                const currentQty = orderItems[item.id] || 0;
                const isSelected = currentQty > 0;
                return (
                  <div
                    key={item.id}
                    className="panel flat"
                    style={{
                      border: isSelected ? '1.5px solid var(--brand)' : '1px solid var(--line)',
                      background: isSelected ? 'var(--steam)' : 'var(--surface)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: 14,
                    }}
                  >
                    <div>
                      <div className="row sp" style={{ alignItems: 'flex-start' }}>
                        <b style={{ fontSize: 15, color: 'var(--ink)' }}>{item.name}</b>
                        <span className="pill idle" style={{ fontSize: 11 }}>
                          {item.category}
                        </span>
                      </div>
                      <div className="small muted" style={{ marginTop: 4 }}>
                        {item.note}
                      </div>
                      <div
                        className="num"
                        style={{
                          marginTop: 6,
                          fontWeight: 700,
                          color: 'var(--brand)',
                          fontSize: 14,
                        }}
                      >
                        {rp(getItemPrice(item))}
                        {item.units > 1 && (
                          <span className="small muted" style={{ fontWeight: 400 }}>
                            {' '}
                            ({item.units} butir/pack)
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Stepper Jumlah */}
                    <div className="row sp" style={{ marginTop: 8 }}>
                      <span className="small muted">Jumlah pesanan:</span>
                      <div className="qty">
                        <button
                          type="button"
                          aria-label="Kurangi"
                          onClick={() => updateItemQty(item.id, currentQty - 1)}
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min="0"
                          value={currentQty || ''}
                          placeholder="0"
                          onChange={(e) => updateItemQty(item.id, e.target.value)}
                          style={{
                            width: 54,
                            textAlign: 'center',
                            padding: '4px 6px',
                            fontWeight: 700,
                          }}
                        />
                        <button
                          type="button"
                          aria-label="Tambah"
                          onClick={() => updateItemQty(item.id, currentQty + 1)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Ringkasan Pesanan & Pengiriman */}
        <div>
          <form className="panel stack" onSubmit={send} noValidate style={{ position: 'sticky', top: 20 }}>
            <h2>Ringkasan Pesanan</h2>
            {user?.role !== 'partner' && (
              <div className="msg warn small" style={{ margin: 0 }}>
                Mode Pemilik: Hanya untuk tinjauan. Pesanan resmi hanya dapat dikirim oleh akun Mitra terkait.
              </div>
            )}

            {selectedEntries.length > 0 ? (
              <ul className="cart" style={{ maxHeight: 240, overflowY: 'auto' }}>
                {selectedEntries.map(([id, q]) => {
                  const item = catalog.find((c) => c.id === id);
                  const itemUnits = (item?.units || 1) * q;
                  const itemCost = itemUnits * pricePerUnit;
                  return (
                    <li key={id}>
                      <div>
                        <b>{item?.name}</b>
                        <div className="small muted">
                          {q} {item?.units > 1 ? 'pack' : 'butir'} ({itemUnits} butir) · {rp(itemCost)}
                        </div>
                      </div>
                      <div className="qty">
                        <button type="button" onClick={() => updateItemQty(id, q - 1)}>
                          −
                        </button>
                        <b className="num">{q}</b>
                        <button type="button" onClick={() => updateItemQty(id, q + 1)}>
                          +
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="empty" style={{ padding: 18, fontSize: 13 }}>
                Belum ada menu yang dipilih. Tentukan menu dan jumlah pesanan di sebelah kiri.
              </div>
            )}

            <div style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
              <div className="row sp" style={{ marginBottom: 4 }}>
                <span className="muted">Total Fisik Butir:</span>
                <b className="num" style={{ fontSize: 18 }}>
                  {nf(totalUnits)} butir
                </b>
              </div>
              <div className="row sp">
                <span className="muted">Estimasi Tagihan:</span>
                <b className="num" style={{ fontSize: 20, color: 'var(--brand)' }}>
                  {rp(totalBill)}
                </b>
              </div>
              <div className="small muted" style={{ marginTop: 2 }}>
                Dihitung dari tarif mitra {rp(pricePerUnit)} / butir
              </div>
            </div>

            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="on">Catatan Pengiriman (opsional)</label>
              <input
                id="on"
                placeholder="Contoh: Butuh diantar sebelum jam 10 pagi"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            {msg && <div className={`msg ${msg.kind}`}>{msg.text}</div>}

            <button
              type="submit"
              className="btn primary lg"
              disabled={totalUnits < 1 || submitting}
            >
              {submitting ? 'Mengirim pesanan...' : `Kirim Pesanan (${totalUnits} Butir)`}
            </button>

            {selectedEntries.length > 0 && (
              <button
                type="button"
                className="link"
                style={{ textAlign: 'center', fontSize: 13 }}
                onClick={() => setOrderItems({})}
              >
                Kosongkan Pilihan Menu
              </button>
            )}
          </form>
        </div>
      </div>

      {/* Tabel Riwayat Pesanan Mitra */}
      <div className="panel">
        <h2>Riwayat Pesanan Gerai Saya</h2>
        <p className="muted small" style={{ margin: '4px 0 12px' }}>
          Pesanan yang disetujui oleh pemilik pusat akan otomatis dijadwalkan pada rute pengiriman kurir.
        </p>
        {mine.length ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Menu / Rincian Barang</th>
                  <th className="r">Total Butir</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {mine.map((o) => (
                  <tr key={o.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{dstr(o.date)}</td>
                    <td>{renderOrderNote(o.note)}</td>
                    <td className="r num" style={{ fontWeight: 600 }}>
                      {nf(o.qty)} butir
                    </td>
                    <td>
                      <span className={`pill ${ORDER_STATUS[o.status] ? ORDER_STATUS[o.status][0] : 'idle'}`}>
                        {ORDER_STATUS[o.status] ? ORDER_STATUS[o.status][1] : o.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">Belum ada riwayat pesanan stok untuk gerai ini.</div>
        )}
      </div>
    </div>
  );
}
