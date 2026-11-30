import { useState } from 'react';
import { rp, nf, nf2 } from '../../../utils/formatters';
import { DEFAULT_RECIPE_PRESETS } from '../../../utils/erpHelpers';
import erpService from '../../../api/erpService';

const STANDARD_TEMPLATE = DEFAULT_RECIPE_PRESETS[0].items;

export default function ResepBom({ data, setData, notify, refreshData, goTab }) {
  // Mode: null (tampilkan daftar resep) | 'create' (buat resep baru) | 'edit' (edit resep)
  const [editorMode, setEditorMode] = useState(null);
  const [editingRecipeId, setEditingRecipeId] = useState(null);

  // Form State
  const [recipeName, setRecipeName] = useState('');
  const [yieldQty, setYieldQty] = useState('60');
  const [opex, setOpex] = useState('45000');
  const [isActive, setIsActive] = useState(false);
  const [recipeItems, setRecipeItems] = useState([]); // [{ ingredientId, quantity }]

  // Add ingredient dropdown state
  const [selectedIngId, setSelectedIngId] = useState('');
  const [addQty, setAddQty] = useState('');

  const [msg, setMsg] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Daftar resep dari database
  const recipesList = Array.isArray(data.recipes) ? data.recipes : [];

  // Helper mencari bahan dari master
  const getIng = (id) =>
    (data.ingredients || []).find((i) => i.id === id) || {
      id,
      name: id,
      unit: 'satuan',
      price: 0,
      stock: 0,
    };

  // Bahan baku yang belum ada di resep saat ini
  const availableIngredients = (data.ingredients || []).filter(
    (ing) => !recipeItems.some((r) => r.ingredientId === ing.id)
  );

  // Buka editor untuk membuat resep baru dari nol
  const openCreateMode = (initialItems = [], defaultName = '', defYield = '60', defOpex = '45000') => {
    setEditorMode('create');
    setEditingRecipeId(null);
    setRecipeName(defaultName);
    setYieldQty(defYield);
    setOpex(defOpex);
    setIsActive(recipesList.length === 0);
    setRecipeItems(initialItems.map((item) => ({ ...item })));
    setSelectedIngId('');
    setAddQty('');
    setMsg(null);
  };

  // Buka editor untuk mengedit resep yang sudah tersimpan
  const openEditMode = (recipe) => {
    setEditorMode('edit');
    setEditingRecipeId(recipe.id);
    setRecipeName(recipe.name || '');
    setYieldQty(String(recipe.yield || 60));
    setOpex(String(recipe.opex || 45000));
    setIsActive(Boolean(recipe.is_active));
    const items = (recipe.items || []).map((it) => ({
      ingredientId: it.ingredientId || it.ingredient_id || it.id,
      quantity: Number(it.quantity ?? it.qty ?? 0),
    }));
    setRecipeItems(items);
    setSelectedIngId('');
    setAddQty('');
    setMsg(null);
  };

  // Tutup editor dan kembali ke daftar resep
  const closeEditor = () => {
    setEditorMode(null);
    setEditingRecipeId(null);
    setRecipeName('');
    setRecipeItems([]);
    setMsg(null);
  };

  // Tambah bahan ke resep
  const handleAddItem = (e) => {
    e.preventDefault();
    if (!selectedIngId) {
      return setMsg({ kind: 'bad', text: 'Pilih bahan baku terlebih dahulu.' });
    }
    const q = Number(addQty);
    if (!(q > 0)) {
      return setMsg({ kind: 'bad', text: 'Masukkan takaran bahan yang lebih dari 0.' });
    }

    setRecipeItems((prev) => [...prev, { ingredientId: selectedIngId, quantity: q }]);
    setSelectedIngId('');
    setAddQty('');
    setMsg(null);
  };

  // Update takaran bahan yang sudah ada di resep
  const handleUpdateItemQty = (ingredientId, val) => {
    setRecipeItems((prev) =>
      prev.map((item) =>
        item.ingredientId === ingredientId
          ? { ...item, quantity: val === '' ? '' : Math.max(0, Number(val)) }
          : item
      )
    );
  };

  // Hapus bahan dari resep
  const handleRemoveItem = (ingredientId) => {
    setRecipeItems((prev) => prev.filter((item) => item.ingredientId !== ingredientId));
  };

  // Muat komposisi standar Paolotory ke editor
  const handleLoadTemplate = () => {
    const templateItems = [];
    for (const t of STANDARD_TEMPLATE) {
      const targetId = t.ingredientId || t.id;
      const matched = (data.ingredients || []).find(
        (i) => i.id === targetId || i.name.toLowerCase().includes(targetId)
      );
      if (matched) {
        templateItems.push({ ingredientId: matched.id, quantity: t.quantity });
      }
    }

    if (templateItems.length === 0) {
      return setMsg({
        kind: 'bad',
        text: 'Bahan baku standar belum terdaftar di tab Bahan Baku. Daftarkan Tepung, Gula, Ragi, dll terlebih dahulu.',
      });
    }

    setRecipeItems(templateItems);
    setMsg({
      kind: 'good',
      text: `Berhasil memuat ${templateItems.length} bahan rekomendasi resep standar Paolotory.`,
    });
  };

  // Simpan resep ke database (Create atau Update)
  const handleSaveRecipe = async (e) => {
    if (e && e.preventDefault) e.preventDefault();

    const fail = (text) => {
      setMsg({ kind: 'bad', text });
      if (typeof notify === 'function') notify(text);
      return;
    };

    if (!recipeName.trim()) {
      return fail('Nama resep wajib diisi (contoh: Bakpau Cokelat Lumer).');
    }
    if (recipeItems.length === 0) {
      return fail('Resep harus memiliki minimal 1 bahan baku. Pilih bahan pada form "Tambah Bahan ke Dalam Resep" lalu klik "+ Masukkan ke Resep".');
    }
    const yNum = Number(yieldQty);
    if (!Number.isInteger(yNum) || yNum < 1) {
      return fail('Hasil resep (yield) harus bilangan bulat minimal 1 butir.');
    }
    const opNum = Number(opex);
    if (!(opNum >= 0)) {
      return fail('Biaya operasional (opex) harus angka minimal 0.');
    }

    for (const item of recipeItems) {
      const q = Number(item.quantity);
      const ing = getIng(item.ingredientId);
      if (!(q > 0)) {
        return fail(`Takaran untuk bahan ${ing.name} harus lebih dari 0.`);
      }
    }

    setIsSaving(true);
    setMsg(null);
    try {
      const payload = {
        name: recipeName.trim(),
        yield: yNum,
        opex: opNum,
        isActive,
        items: recipeItems.map((item) => ({
          ingredientId: item.ingredientId,
          quantity: Number(item.quantity),
        })),
      };

      let savedRecipe = null;
      if (editorMode === 'create') {
        const res = await erpService.createRecipe(payload);
        savedRecipe = res?.data?.recipe;
        notify(`Resep "${payload.name}" berhasil dibuat dan disimpan ke database!`);
      } else {
        const res = await erpService.updateRecipeById(editingRecipeId, payload);
        savedRecipe = res?.data?.recipe;
        notify(`Perubahan pada resep "${payload.name}" berhasil disimpan ke database!`);
      }

      if (typeof setData === 'function') {
        setData((prev) => {
          const prevRecipes = Array.isArray(prev?.recipes) ? prev.recipes : [];
          const newOrUpdated = savedRecipe
            ? { ...savedRecipe, items: payload.items }
            : { ...payload, id: editingRecipeId || `rcp-${Date.now().toString(36)}`, is_active: isActive };

          let nextRecipes;
          if (editorMode === 'create') {
            nextRecipes = [...prevRecipes, newOrUpdated];
          } else {
            nextRecipes = prevRecipes.map((r) => (r.id === editingRecipeId ? newOrUpdated : r));
          }
          if (payload.isActive) {
            nextRecipes = nextRecipes.map((r) => ({
              ...r,
              is_active: r.id === (savedRecipe?.id || editingRecipeId),
            }));
          }
          return {
            ...prev,
            recipes: nextRecipes,
          };
        });
      }

      closeEditor();
      if (typeof refreshData === 'function') refreshData();
    } catch (err) {
      const errMsg = err.message || 'Gagal menyimpan resep ke database';
      setMsg({ kind: 'bad', text: errMsg });
      if (typeof notify === 'function') notify(errMsg);
    } finally {
      setIsSaving(false);
    }
  };

  // Aktifkan resep sebagai BOM default
  const handleActivateRecipe = async (recipe) => {
    try {
      await erpService.activateRecipe(recipe.id);
      notify(`Resep "${recipe.name}" sekarang aktif sebagai BOM default produksi.`);
      if (typeof refreshData === 'function') refreshData();
    } catch (err) {
      notify(err.message || 'Gagal mengaktifkan resep');
    }
  };

  // Hapus resep dari database
  const handleDeleteRecipe = async (recipe) => {
    if (recipe.is_active) {
      return notify('Resep yang sedang aktif tidak dapat dihapus. Aktifkan resep lain terlebih dahulu.');
    }
    if (!window.confirm(`Apakah Anda yakin ingin menghapus resep "${recipe.name}"?`)) {
      return;
    }
    try {
      await erpService.deleteRecipe(recipe.id);
      notify(`Resep "${recipe.name}" berhasil dihapus dari database.`);
      if (typeof refreshData === 'function') refreshData();
    } catch (err) {
      notify(err.message || 'Gagal menghapus resep');
    }
  };

  // Kalkulasi Biaya Live
  const y = Number(yieldQty) || 1;
  const op = Number(opex) || 0;
  const totalMaterialCost = recipeItems.reduce((acc, item) => {
    const ing = getIng(item.ingredientId);
    return acc + (Number(item.quantity) || 0) * (ing.price || 0);
  }, 0);
  const totalBatchCost = totalMaterialCost + op;
  const hppPerUnit = y > 0 ? totalBatchCost / y : 0;

  return (
    <div className="panel">
      {/* Header Utama */}
      <div className="row sp" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2>Resep & Standar Bill of Materials (BOM)</h2>
          <span className="small muted">
            Kelola master resep produksi, takaran bahan baku, dan standar HPP yang tersimpan di database PostgreSQL.
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {editorMode === null && (
            <button
              type="button"
              className="btn sm primary"
              onClick={() => openCreateMode([], '', '60', '45000')}
            >
              + Buat Resep Baru
            </button>
          )}
          {typeof goTab === 'function' && (
            <button
              type="button"
              className="btn sm"
              onClick={() => goTab(2)}
              title="Pergi ke tab Produksi SPK"
            >
              Ke Produksi (SPK) →
            </button>
          )}
        </div>
      </div>

      {msg && <div className={`msg ${msg.kind}`} style={{ marginTop: 12 }}>{msg.text}</div>}

      {/* TAMPILAN 1: DAFTAR RESEP TERSIMPAN DI DATABASE */}
      {editorMode === null ? (
        <div style={{ marginTop: 16 }}>
          {recipesList.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px 16px', background: 'var(--steam)', borderRadius: 8 }}>
              <h3>Belum Ada Resep Tersimpan di Database</h3>
              <p className="small muted" style={{ margin: '8px auto 16px', maxWidth: 480 }}>
                Database belum memiliki master resep. Klik tombol di bawah untuk membuat resep baru dari awal atau muat template bawaan.
              </p>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => openCreateMode([], '', '60', '45000')}
                >
                  + Buat Resep Baru Sekarang
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => openCreateMode(STANDARD_TEMPLATE, 'Bakpau Ayam Gurih (Standar)', '60', '45000')}
                >
                  Gunakan Template Standar
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Nama Resep</th>
                      <th>Status di SPK</th>
                      <th className="r">Hasil (Yield)</th>
                      <th className="r">Biaya Opex</th>
                      <th className="r">Jumlah Bahan</th>
                      <th className="r">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recipesList.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <b>{r.name}</b>
                        </td>
                        <td>
                          {r.is_active ? (
                            <span className="pill good">Aktif (BOM Default)</span>
                          ) : (
                            <span className="pill muted">Tersimpan</span>
                          )}
                        </td>
                        <td className="r num">{nf(r.yield)} butir</td>
                        <td className="r num">{rp(r.opex)}</td>
                        <td className="r num">{r.items?.length || 0} bahan</td>
                        <td className="r">
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn sm"
                              onClick={() => openEditMode(r)}
                              title="Edit takaran bahan atau parameter resep"
                            >
                              Edit Resep
                            </button>
                            {!r.is_active && (
                              <button
                                type="button"
                                className="btn sm primary"
                                onClick={() => handleActivateRecipe(r)}
                                title="Jadikan resep aktif default untuk SPK"
                              >
                                Jadikan Aktif
                              </button>
                            )}
                            {!r.is_active && (
                              <button
                                type="button"
                                className="btn sm"
                                style={{ color: 'var(--bad, #ef4444)', borderColor: 'currentColor' }}
                                onClick={() => handleDeleteRecipe(r)}
                                title="Hapus resep ini dari database"
                              >
                                Hapus
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Template Cepat untuk Membuat Resep Baru */}
              <div style={{ marginTop: 24, padding: 14, background: 'var(--steam)', borderRadius: 8 }}>
                <h4>Pilihan Template Resep Siap Pakai:</h4>
                <p className="small muted" style={{ margin: '4px 0 12px' }}>
                  Klik salah satu variasi di bawah untuk langsung membuka formulir pembuatan resep baru dengan komposisi yang telah disiapkan:
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 }}>
                  {DEFAULT_RECIPE_PRESETS.map((preset) => (
                    <div
                      key={preset.name}
                      style={{
                        background: 'var(--surface, #ffffff)',
                        padding: '10px 12px',
                        borderRadius: 6,
                        border: '1px solid var(--line, #e2e8f0)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <b>{preset.name}</b>
                        <div className="small muted" style={{ marginTop: 4 }}>
                          Yield {preset.yield} butir · {preset.items.length} bahan baku
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn sm"
                        style={{ marginTop: 10 }}
                        onClick={() => openCreateMode(preset.items, preset.name, String(preset.yield), String(preset.opex))}
                      >
                        + Buat Resep Ini
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        /* TAMPILAN 2: FORM EDITOR (BUAT RESEP BARU ATAU EDIT RESEP) */
        <div style={{ marginTop: 16 }}>
          <div className="row sp" style={{ background: 'var(--steam)', padding: '10px 14px', borderRadius: 8, marginBottom: 14 }}>
            <div>
              <h3 style={{ margin: 0 }}>
                {editorMode === 'create' ? '+ Buat Resep Baru' : `Edit Resep: ${recipeName}`}
              </h3>
              <span className="small muted">
                {editorMode === 'create'
                  ? 'Isi nama, hasil, biaya operasional, dan komposisi bahan baku.'
                  : 'Perbarui parameter dan takaran bahan baku resep ini.'}
              </span>
            </div>
            <button type="button" className="btn sm" onClick={closeEditor}>
              ✕ Batal / Kembali ke Daftar
            </button>
          </div>

          <div className="grid g-main" style={{ gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)' }}>
            <div>
              {/* Parameter Resep */}
              <div style={{ background: 'var(--steam)', padding: 14, borderRadius: 8, marginBottom: 14 }}>
                <h4>1. Informasi Resep</h4>
                <div className="field" style={{ marginTop: 10 }}>
                  <label htmlFor="rname">
                    Nama Resep / Produk <span style={{ color: 'var(--bad)' }}>*</span>
                  </label>
                  <input
                    id="rname"
                    placeholder="Contoh: Bakpau Cokelat Lumer Belgia"
                    value={recipeName}
                    onChange={(e) => setRecipeName(e.target.value)}
                    required
                  />
                </div>

                <div className="grid g2" style={{ marginTop: 10 }}>
                  <div className="field">
                    <label htmlFor="ryield">Hasil Produksi per 1 Resep (Yield / Butir)</label>
                    <input
                      id="ryield"
                      type="number"
                      min="1"
                      step="1"
                      value={yieldQty}
                      onChange={(e) => setYieldQty(e.target.value)}
                    />
                    <span className="small muted">Jumlah butir yang dihasilkan 1 adonan</span>
                  </div>
                  <div className="field">
                    <label htmlFor="ropex">Biaya Operasional per Resep (Opex / Rp)</label>
                    <input
                      id="ropex"
                      type="number"
                      min="0"
                      step="500"
                      value={opex}
                      onChange={(e) => setOpex(e.target.value)}
                    />
                    <span className="small muted">Biaya gas, listrik, air, tenaga kerja</span>
                  </div>
                </div>

                <div style={{ marginTop: 10 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                    />
                    <span>Jadikan resep ini aktif sebagai BOM default di SPK Produksi</span>
                  </label>
                </div>
              </div>

              {/* Tabel Takaran Bahan Baku */}
              <div style={{ background: 'var(--steam)', padding: 14, borderRadius: 8 }}>
                <div className="row sp" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
                  <h4 style={{ margin: 0 }}>2. Takaran Bahan Baku (BOM per 1 Resep)</h4>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={handleLoadTemplate}
                    title="Isi otomatis dengan komposisi standar Paolotory"
                  >
                    Muat Standar Paolotory
                  </button>
                </div>

                {recipeItems.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '24px 12px' }} className="muted small">
                    Belum ada bahan baku dalam resep ini.
                    <br />
                    Gunakan form di bawah untuk memasukkan bahan baku satu per satu.
                  </div>
                ) : (
                  <div className="scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Bahan Baku</th>
                          <th className="r" style={{ width: 140 }}>Takaran (1 Resep)</th>
                          <th className="r">Stok Gudang</th>
                          <th className="r">Harga Satuan</th>
                          <th className="r">Biaya Bahan</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {recipeItems.map((item) => {
                          const ing = getIng(item.ingredientId);
                          const subtotal = (Number(item.quantity) || 0) * (ing.price || 0);
                          return (
                            <tr key={item.ingredientId}>
                              <td>
                                <b>{ing.name}</b>
                              </td>
                              <td className="r">
                                <div style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
                                  <input
                                    className="mini num"
                                    type="number"
                                    min="0.001"
                                    step="any"
                                    style={{ width: 80, textAlign: 'right' }}
                                    value={item.quantity}
                                    onChange={(e) => handleUpdateItemQty(item.ingredientId, e.target.value)}
                                  />
                                  <span className="small muted">{ing.unit}</span>
                                </div>
                              </td>
                              <td className="r num">{nf2(ing.stock)} {ing.unit}</td>
                              <td className="r num">{rp(ing.price)}/{ing.unit}</td>
                              <td className="r num"><b>{rp(subtotal)}</b></td>
                              <td className="r">
                                <button
                                  type="button"
                                  className="btn sm"
                                  style={{ color: 'var(--bad, #ef4444)', borderColor: 'currentColor' }}
                                  onClick={() => handleRemoveItem(item.ingredientId)}
                                  title="Hapus bahan dari resep"
                                >
                                  ✕
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Form Tambah Bahan ke Resep */}
                <form
                  onSubmit={handleAddItem}
                  style={{
                    marginTop: 14,
                    padding: 10,
                    background: 'var(--surface, #ffffff)',
                    borderRadius: 6,
                    border: '1px solid var(--line, #e2e8f0)',
                  }}
                >
                  <h5 style={{ margin: '0 0 8px' }}>+ Tambah Bahan ke Dalam Resep</h5>
                  <div className="grid g3" style={{ alignItems: 'flex-end' }}>
                    <div className="field">
                      <label htmlFor="selIng">Pilih Bahan dari Master</label>
                      <select
                        id="selIng"
                        value={selectedIngId}
                        onChange={(e) => setSelectedIngId(e.target.value)}
                      >
                        <option value="">-- Pilih Bahan Baku --</option>
                        {availableIngredients.map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.name} (Stok: {nf2(i.stock)} {i.unit})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="itemQty">
                        Takaran ({selectedIngId ? getIng(selectedIngId).unit : 'satuan'})
                      </label>
                      <input
                        id="itemQty"
                        type="number"
                        min="0.001"
                        step="any"
                        placeholder="Contoh: 1000"
                        value={addQty}
                        onChange={(e) => setAddQty(e.target.value)}
                      />
                    </div>
                    <div>
                      <button
                        type="submit"
                        className="btn sm primary"
                        style={{ width: '100%' }}
                        disabled={!selectedIngId}
                      >
                        + Masukkan ke Resep
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>

            {/* Panel Kanan: Simulasi Biaya & Simpan */}
            <div>
              <div className="panel hot">
                <h3>Simulasi Biaya & HPP Resep</h3>
                <p className="small muted" style={{ margin: '4px 0 12px' }}>
                  Perkiraan biaya pokok untuk resep <b>{recipeName || 'Baru'}</b>.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="row sp">
                    <span className="muted">Total Biaya Bahan Baku:</span>
                    <span className="num"><b>{rp(totalMaterialCost)}</b></span>
                  </div>
                  <div className="row sp">
                    <span className="muted">Biaya Operasional (Opex):</span>
                    <span className="num"><b>{rp(op)}</b></span>
                  </div>
                  <div className="row sp" style={{ borderTop: '1px solid var(--line, #e2e8f0)', paddingTop: 6 }}>
                    <span><b>Total Biaya 1 Resep:</b></span>
                    <span className="num" style={{ fontSize: 16 }}><b>{rp(totalBatchCost)}</b></span>
                  </div>
                  <div className="row sp">
                    <span className="muted">Hasil Produksi:</span>
                    <span className="num">{nf(y)} butir</span>
                  </div>
                </div>

                <div className="kpi" style={{ marginTop: 14, background: 'var(--surface, #ffffff)', padding: 12, borderRadius: 6 }}>
                  <div className="l">Standar HPP per Butir</div>
                  <div className="v num" style={{ fontSize: 24, color: 'var(--accent, #3b82f6)' }}>
                    {rp(hppPerUnit)}
                  </div>
                  <div className="small muted">
                    Estimasi biaya pokok per butir saat diproduksi ke cold storage
                  </div>
                </div>

                <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {msg && (
                    <div className={`msg ${msg.kind}`} style={{ margin: '0 0 8px' }}>
                      {msg.text}
                    </div>
                  )}
                  <button
                    type="button"
                    className="btn primary lg"
                    style={{ width: '100%' }}
                    disabled={isSaving}
                    onClick={handleSaveRecipe}
                  >
                    {isSaving
                      ? 'Menyimpan ke Database...'
                      : editorMode === 'create'
                      ? 'Simpan Resep Baru ke Database'
                      : 'Simpan Perubahan Resep ke Database'}
                  </button>
                  <button
                    type="button"
                    className="btn lg"
                    style={{ width: '100%' }}
                    onClick={closeEditor}
                  >
                    Batal
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
