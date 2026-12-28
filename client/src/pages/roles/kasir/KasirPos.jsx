import { useState } from 'react';
import { nf, rp } from '../../../utils/formatters';
import {
  POS_PRODUCTS,
  addLog,
  cartTotal,
  coldStock,
  consumeCold,
  posPrice,
  findPosProduct,
} from '../../../utils/erpHelpers';
import erpService from '../../../api/erpService';

function loadStoredMenu() {
  try {
    const raw = localStorage.getItem('pos_custom_menu');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveStoredMenu(items) {
  try {
    localStorage.setItem('pos_custom_menu', JSON.stringify(items));
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }
}

// Tab 1: Kasir (buka shift, kelola menu, pilih produk, bayar)
export default function KasirPos({ data, setData, user, refreshData }) {
  const [openCash, setOpenCash] = useState('300000');
  const [recv, setRecv] = useState('');
  const [msg, setMsg] = useState(null); // { text, kind }

  // State untuk form tambah menu baru
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [newMenu, setNewMenu] = useState({
    name: '',
    note: '',
    price: '',
    cold: '1',
  });
  const [addMenuMsg, setAddMenuMsg] = useState(null);
  const [savingMenu, setSavingMenu] = useState(false);

  // Gabungkan menu kustom dari data.posProducts (server) dan localStorage
  const serverCustom = (data.posProducts || []).filter((p) => !p.isStandard);
  const storedCustom = loadStoredMenu();
  const customProducts = [
    ...serverCustom,
    ...storedCustom.filter((sc) => !serverCustom.some((sv) => sv.id === sc.id)),
  ];

  // Gabungkan produk standar bawaan dengan menu kustom
  const allProducts = [
    ...POS_PRODUCTS,
    ...customProducts.filter((c) => !POS_PRODUCTS.some((sp) => sp.id === c.id)),
  ];

  // State pelaporan produk rusak
  const [showSpoilage, setShowSpoilage] = useState(false);
  const [spoilProduct, setSpoilProduct] = useState('hangat');
  const [spoilQty, setSpoilQty] = useState('1');
  const [spoilReason, setSpoilReason] = useState('Basi / lewat hari');
  const [spoilNote, setSpoilNote] = useState('');
  const [spoilMsg, setSpoilMsg] = useState(null);

  const { pos } = data;
  const activeShift = pos?.shift || data?.shift;

  const updatePos = (change) => setData((d) => ({ ...d, pos: { ...d.pos, ...change(d.pos) } }));

  // Tambah Menu Baru di Kasir
  const handleAddMenu = async (e) => {
    e.preventDefault();
    const name = newMenu.name.trim();
    const price = Number(newMenu.price);
    const cold = Number(newMenu.cold || 0);

    if (name.length < 2) {
      return setAddMenuMsg({ kind: 'bad', text: 'Nama menu minimal 2 karakter.' });
    }
    if (!(price >= 500)) {
      return setAddMenuMsg({ kind: 'bad', text: 'Harga jual menu minimal Rp500.' });
    }
    if (!Number.isInteger(cold) || cold < 0) {
      return setAddMenuMsg({ kind: 'bad', text: 'Pemotongan cold storage harus angka bulat (boleh 0).' });
    }

    setSavingMenu(true);
    setAddMenuMsg(null);

    const newProd = {
      id: 'menu-' + name.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + price,
      name,
      note: newMenu.note.trim() || 'Menu tambahan kasir',
      price,
      cold,
      coldUnits: cold,
      isStandard: false,
    };

    try {
      // Simpan ke database jika endpoint backend tersedia
      if (typeof erpService.createPosProduct === 'function') {
        const res = await erpService.createPosProduct({
          name,
          note: newMenu.note.trim() || undefined,
          price,
          coldUnits: cold,
        }).catch(() => null);

        if (res?.data?.product) {
          newProd.id = res.data.product.id;
        }
      }

      const updated = [...customProducts, newProd];
      saveStoredMenu(updated);

      setData((d) => ({
        ...d,
        posProducts: [...(d.posProducts || []), newProd],
      }));

      setNewMenu({ name: '', note: '', price: '', cold: '1' });
      setAddMenuMsg({ kind: 'good', text: `Menu "${name}" (${rp(price)}) berhasil ditambahkan ke kasir!` });
      setShowAddMenu(false);
      setMsg({ kind: 'good', text: `Menu "${name}" berhasil ditambahkan dan siap dijual.` });
      if (typeof refreshData === 'function') refreshData();
    } catch (err) {
      setAddMenuMsg({ kind: 'bad', text: err.message || 'Gagal menambahkan menu.' });
    } finally {
      setSavingMenu(false);
    }
  };

  // Hapus menu kustom
  const handleDeleteCustomMenu = async (prodId) => {
    try {
      if (typeof erpService.deletePosProduct === 'function') {
        await erpService.deletePosProduct(prodId).catch(() => null);
      }
      const updated = customProducts.filter((p) => p.id !== prodId);
      saveStoredMenu(updated);

      // Hapus dari cart jika sedang terpilih
      updatePos((p) => {
        const cart = { ...p.cart };
        delete cart[prodId];
        return { cart };
      });

      setData((d) => ({
        ...d,
        posProducts: (d.posProducts || []).filter((p) => p.id !== prodId),
      }));

      setMsg({ kind: 'good', text: 'Menu berhasil dihapus dari kasir.' });
      if (typeof refreshData === 'function') refreshData();
    } catch {
      setMsg({ kind: 'bad', text: 'Gagal menghapus menu.' });
    }
  };

  // Lapor Produk Rusak
  const handleReportSpoilage = async (e) => {
    e.preventDefault();
    const q = Number(spoilQty);
    if (!Number.isInteger(q) || q < 1) {
      return setSpoilMsg({ kind: 'bad', text: 'Jumlah produk rusak minimal 1 butir.' });
    }
    try {
      const selectedProd = findPosProduct(data, spoilProduct, allProducts);
      await erpService.reportSpoilage({
        productId: spoilProduct,
        quantity: q,
        reason: spoilReason,
        note: spoilNote.trim() || undefined,
        coldUnits: selectedProd.cold || 0,
      });
      setSpoilMsg({ kind: 'good', text: `Produk rusak (${q} unit) berhasil dicatat di database.` });
      setSpoilQty('1');
      setSpoilNote('');
      if (typeof refreshData === 'function') refreshData();
    } catch (err) {
      setSpoilMsg({ kind: 'bad', text: err.message || 'Gagal mencatat produk rusak di database.' });
    }
  };

  const openShift = async () => {
    const cash = Number(openCash);
    if (cash < 0) return;
    try {
      await erpService.openShift(cash);
      setData((d) =>
        addLog(
          { ...d, pos: { ...d.pos, shift: { open: cash }, sales: [] } },
          'kas',
          `Shift dibuka dengan modal ${rp(cash)}`,
          user.name
        )
      );
      if (typeof refreshData === 'function') refreshData();
    } catch (err) {
      setMsg({ kind: 'bad', text: err.message || 'Gagal membuka shift di database' });
    }
  };

  if (!activeShift) {
    return (
      <div className="panel" style={{ maxWidth: 460 }}>
        <h2>Buka shift dulu</h2>
        <p className="muted">Transaksi baru bisa dicatat setelah modal awal kasir diisi.</p>
        <div className="field">
          <label htmlFor="openCash">Modal awal kasir (Rp)</label>
          <input
            id="openCash"
            type="number"
            min="0"
            value={openCash}
            onChange={(e) => setOpenCash(e.target.value)}
          />
        </div>
        {msg && <div className={`msg ${msg.kind}`}>{msg.text}</div>}
        <button type="button" className="btn primary" onClick={openShift}>
          Buka shift
        </button>
      </div>
    );
  }

  const total = cartTotal(data, allProducts);
  const items = Object.entries(pos.cart || {});
  const coldNeed = items.reduce(
    (a, [id, q]) => a + (findPosProduct(data, id, allProducts).cold || 0) * q,
    0
  );
  const cold = coldStock(data);
  const received = Number(recv);

  const add = (id) => {
    updatePos((p) => ({ cart: { ...p.cart, [id]: (p.cart[id] || 0) + 1 } }));
    setMsg(null);
  };

  const dec = (id) =>
    updatePos((p) => {
      const cart = { ...p.cart, [id]: p.cart[id] - 1 };
      if (cart[id] <= 0) delete cart[id];
      return { cart };
    });

  const clear = () => {
    updatePos(() => ({ cart: {} }));
    setRecv('');
  };

  const choosePay = (pay) => {
    updatePos(() => ({ pay }));
    setMsg(null);
  };

  const checkout = async () => {
    if (!items.length) {
      return setMsg({ kind: 'bad', text: 'Pilih minimal satu produk untuk checkout.' });
    }
    if (coldNeed > cold) {
      return setMsg({
        kind: 'bad',
        text: `Cold storage hanya ${cold} butir, pesanan butuh ${coldNeed} butir.`,
      });
    }
    if (pos.pay === 'tunai' && !(received >= total)) {
      return setMsg({ kind: 'bad', text: 'Uang diterima kurang dari total pembayaran.' });
    }

    try {
      const apiItems = items.map(([id, q]) => {
        const prod = findPosProduct(data, id, allProducts);
        return {
          productId: id,
          quantity: q,
          name: prod.name,
          price: posPrice(data, prod),
          coldUnits: prod.cold || 0,
        };
      });

      await erpService.checkoutPos({
        items: apiItems,
        paymentMethod: pos.pay || 'tunai',
        receivedAmount: pos.pay === 'tunai' ? received : undefined,
      });

      const units = items.reduce(
        (a, [id, q]) => a + (findPosProduct(data, id, allProducts).cold || 1) * q,
        0
      );

      setData((d) =>
        addLog(
          {
            ...d,
            batches: consumeCold(d.batches, coldNeed),
            pos: {
              ...d.pos,
              sales: [...(d.pos.sales || []), { total, pay: d.pos.pay }],
              revenue: (d.pos.revenue || 0) + total,
              units: (d.pos.units || 0) + units,
              cart: {},
            },
          },
          'pos',
          `Penjualan kasir ${rp(total)} (${pos.pay || 'tunai'}) tersimpan di database`,
          user.name
        )
      );
      setRecv('');
      setMsg({ kind: 'good', text: 'Pembayaran berhasil disimpan di database. Struk siap dicetak.' });
      if (typeof refreshData === 'function') refreshData();
    } catch (err) {
      setMsg({ kind: 'bad', text: err.message || 'Gagal menyimpan transaksi kasir' });
    }
  };

  return (
    <div className="pos">
      <div>
        {/* Header Menu Kasir & Tombol Tambah Menu */}
        <div className="row sp" style={{ marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0 }}>Menu Produk</h2>
            <span className="small muted">Pilih produk untuk menambah pesanan pembeli</span>
          </div>
          <button
            type="button"
            className="btn sm primary"
            onClick={() => setShowAddMenu((s) => !s)}
          >
            {showAddMenu ? '✕ Tutup Form' : '+ Tambah Menu'}
          </button>
        </div>

        {/* Panel Form Tambah Menu Baru */}
        {showAddMenu && (
          <form
            className="panel"
            style={{
              marginBottom: 16,
              border: '1.5px solid var(--brand)',
              background: 'var(--surface)',
            }}
            onSubmit={handleAddMenu}
          >
            <h3>Tambah Menu Baru</h3>
            <p className="small muted" style={{ margin: '4px 0 12px' }}>
              Menu baru langsung ditambahkan ke pilihan kasir dan dapat dipesan saat shift aktif.
            </p>
            <div className="grid g2">
              <div className="field">
                <label htmlFor="nmName">Nama Menu / Produk *</label>
                <input
                  id="nmName"
                  placeholder="Contoh: Bakpau Cokelat Lumer"
                  value={newMenu.name}
                  onChange={(e) => setNewMenu({ ...newMenu, name: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="nmPrice">Harga Jual (Rp) *</label>
                <input
                  id="nmPrice"
                  type="number"
                  min="500"
                  step="500"
                  placeholder="Contoh: 12000"
                  value={newMenu.price}
                  onChange={(e) => setNewMenu({ ...newMenu, price: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="nmNote">Keterangan / Varian</label>
                <input
                  id="nmNote"
                  placeholder="Contoh: Satuan kukusan hangat"
                  value={newMenu.note}
                  onChange={(e) => setNewMenu({ ...newMenu, note: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="nmCold">Potong Stok Cold Storage (butir)</label>
                <input
                  id="nmCold"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="0 untuk minuman / 1 untuk bakpau satuan"
                  value={newMenu.cold}
                  onChange={(e) => setNewMenu({ ...newMenu, cold: e.target.value })}
                />
              </div>
            </div>

            {/* Pilihan cepat preset varian */}
            <div style={{ marginTop: 6, marginBottom: 14 }}>
              <div className="small muted" style={{ marginBottom: 6 }}>
                Preset cepat varian:
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() =>
                    setNewMenu({
                      name: 'Bakpau Cokelat Lumer',
                      note: 'Satuan kukusan isi cokelat',
                      price: String(data.price?.kasir || 12000),
                      cold: '1',
                    })
                  }
                >
                  + Cokelat
                </button>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() =>
                    setNewMenu({
                      name: 'Bakpau Keju Manis',
                      note: 'Satuan kukusan isi keju',
                      price: String(data.price?.kasir || 12000),
                      cold: '1',
                    })
                  }
                >
                  + Keju
                </button>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() =>
                    setNewMenu({
                      name: 'Bakpau Kacang Hijau',
                      note: 'Satuan kukusan kacang hijau',
                      price: String(data.price?.kasir || 12000),
                      cold: '1',
                    })
                  }
                >
                  + Kacang Hijau
                </button>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() =>
                    setNewMenu({
                      name: 'Es Teh Manis',
                      note: 'Minuman segar dingin',
                      price: '5000',
                      cold: '0',
                    })
                  }
                >
                  + Es Teh (0 cold)
                </button>
              </div>
            </div>

            {addMenuMsg && <div className={`msg ${addMenuMsg.kind}`}>{addMenuMsg.text}</div>}
            <div className="row">
              <button type="submit" className="btn primary sm" disabled={savingMenu}>
                {savingMenu ? 'Menyimpan...' : 'Simpan Menu'}
              </button>
              <button type="button" className="btn sm" onClick={() => setShowAddMenu(false)}>
                Batal
              </button>
            </div>
          </form>
        )}

        {/* Tiles Produk Kasir */}
        <div className="tiles">
          {allProducts.map((p) => (
            <div key={p.id} style={{ position: 'relative', display: 'flex' }}>
              <button
                type="button"
                className="tile"
                style={{ width: '100%' }}
                onClick={() => add(p.id)}
              >
                <b>{p.name}</b>
                <span className="muted small">{p.note}</span>
                <span className="pr num">{rp(posPrice(data, p))}</span>
              </button>
              {!p.isStandard && (
                <button
                  type="button"
                  style={{
                    position: 'absolute',
                    top: 6,
                    right: 6,
                    background: 'var(--surface)',
                    border: '1px solid var(--line)',
                    borderRadius: '50%',
                    width: 24,
                    height: 24,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: 'var(--bad)',
                    fontSize: 12,
                    lineHeight: 1,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm(`Hapus menu "${p.name}" dari kasir?`)) {
                      handleDeleteCustomMenu(p.id);
                    }
                  }}
                  title="Hapus menu ini"
                  aria-label={`Hapus menu ${p.name}`}
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Bagian Lapor Produk Rusak */}
        <div style={{ marginTop: 18 }}>
          <button
            type="button"
            className="btn sm"
            onClick={() => setShowSpoilage((s) => !s)}
          >
            {showSpoilage ? 'Tutup form produk rusak' : '+ Catat produk rusak / basi'}
          </button>
          {showSpoilage && (
            <form className="panel" style={{ marginTop: 10, maxWidth: 440 }} onSubmit={handleReportSpoilage}>
              <h3>Lapor Produk Rusak</h3>
              <p className="small muted">Produk beku yang rusak akan otomatis memotong batch di database.</p>
              <div className="field">
                <label htmlFor="spProduct">Produk</label>
                <select id="spProduct" value={spoilProduct} onChange={(e) => setSpoilProduct(e.target.value)}>
                  {allProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} {p.cold > 0 ? `(${p.cold} butir cold)` : '(Non-cold)'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="spQty">Jumlah</label>
                <input id="spQty" type="number" min="1" value={spoilQty} onChange={(e) => setSpoilQty(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="spReason">Alasan</label>
                <select id="spReason" value={spoilReason} onChange={(e) => setSpoilReason(e.target.value)}>
                  <option>Basi / lewat hari</option>
                  <option>Kemasan sobek / rusak</option>
                  <option>Gosong / cacat kukusan</option>
                  <option>Jatuh / kotor</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="spNote">Catatan (opsional)</label>
                <input id="spNote" value={spoilNote} onChange={(e) => setSpoilNote(e.target.value)} placeholder="Keterangan tambahan" />
              </div>
              {spoilMsg && <div className={`msg ${spoilMsg.kind}`}>{spoilMsg.text}</div>}
              <button type="submit" className="btn sm danger">Simpan Produk Rusak</button>
            </form>
          )}
        </div>
      </div>

      {/* Keranjang Pesanan Kasir */}
      <div className="panel flat stack" style={{ gap: 10 }}>
        <h2>Pesanan</h2>
        {items.length ? (
          <ul className="cart">
            {items.map(([id, q]) => {
              const p = findPosProduct(data, id, allProducts);
              return (
                <li key={id}>
                  <span>
                    <b>{p.name}</b>
                    <br />
                    <span className="muted small num">{rp(posPrice(data, p))}</span>
                  </span>
                  <span className="qty">
                    <button type="button" aria-label="Kurangi" onClick={() => dec(id)}>
                      −
                    </button>
                    <b className="num">{q}</b>
                    <button type="button" aria-label="Tambah" onClick={() => add(id)}>
                      +
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="empty">Ketuk produk pada menu di samping untuk menambah pesanan.</div>
        )}
        <div className="row sp">
          <span className="muted">Total</span>
          <span className="total num">{rp(total)}</span>
        </div>
        {msg && <div className={`msg ${msg.kind}`}>{msg.text}</div>}
        <div className="row">
          <button
            type="button"
            className={pos.pay === 'tunai' ? 'btn primary' : 'btn'}
            onClick={() => choosePay('tunai')}
          >
            Tunai
          </button>
          <button
            type="button"
            className={pos.pay === 'qris' ? 'btn primary' : 'btn'}
            onClick={() => choosePay('qris')}
          >
            QRIS
          </button>
        </div>
        {pos.pay === 'tunai' ? (
          <>
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="recv">Uang diterima (Rp)</label>
              <input
                id="recv"
                type="number"
                min="0"
                step="1000"
                value={recv}
                onChange={(e) => setRecv(e.target.value)}
              />
            </div>
            <div className="row sp small">
              <span className="muted">Kembalian</span>
              <b className="num" id="change">
                {received >= total && total > 0 ? rp(received - total) : '—'}
              </b>
            </div>
          </>
        ) : (
          <div className="small muted">
            Pembayaran QRIS. Konfirmasi setelah pembayaran dari pelanggan masuk.
          </div>
        )}
        {coldNeed > 0 && (
          <span className="small muted">
            Memakai {coldNeed} butir dari cold storage ({nf(cold)} butir tersedia)
          </span>
        )}
        <button type="button" className="btn primary lg" disabled={!total} onClick={checkout}>
          Selesaikan pembayaran
        </button>
        {total > 0 && (
          <button type="button" className="link" onClick={clear}>
            Kosongkan pesanan
          </button>
        )}
      </div>
    </div>
  );
}
