import { useState } from 'react';
import { diffTxt, nf, nf2, rp } from '../../../utils/formatters';
import { findIngredient, DEFAULT_RECIPE_PRESETS, RECIPE_PRESETS_KEY } from '../../../utils/erpHelpers';
import erpService from '../../../api/erpService';

function getAvailableRecipes(data) {
  const list = [];

  // 1. Prioritas Utama: Seluruh Master Resep Tersimpan di Database (data.recipes)
  if (Array.isArray(data.recipes) && data.recipes.length > 0) {
    data.recipes.forEach((r) => {
      const mappedItems = (r.items || []).map((it) => ({
        ingredientId: it.ingredientId || it.ingredient_id || it.id,
        quantity: Number(it.quantity ?? it.qty ?? 0),
      }));
      list.push({
        id: r.id,
        name: r.name,
        yield: Number(r.yield || 60),
        opex: Number(r.opex || 45000),
        isActive: Boolean(r.is_active),
        items: mappedItems,
      });
    });
    // Urutkan resep yang aktif agar berada paling atas
    list.sort((a, b) => (b.isActive ? 1 : 0) - (a.isActive ? 1 : 0));
    return list;
  }

  // 2. Fallback: Resep Aktif dari Database (data.recipe / data.bom)
  const dbItems = [];
  if (Array.isArray(data.recipe?.items) && data.recipe.items.length > 0) {
    data.recipe.items.forEach((it) => {
      dbItems.push({
        ingredientId: it.ingredient_id || it.ingredientId || it.id,
        quantity: Number(it.quantity ?? it.qty ?? 0),
      });
    });
  } else if (Array.isArray(data.bom?.items) && data.bom.items.length > 0) {
    data.bom.items.forEach((it) => {
      if (Array.isArray(it)) {
        dbItems.push({ ingredientId: it[0], quantity: Number(it[1]) });
      } else {
        dbItems.push({
          ingredientId: it.ingredient_id || it.ingredientId || it.id,
          quantity: Number(it.quantity ?? it.qty ?? 0),
        });
      }
    });
  }

  if (dbItems.length > 0) {
    list.push({
      id: 'db_active',
      name: 'Resep Aktif Standar (Utama)',
      yield: Number(data.recipe?.yield || data.bom?.yield || 60),
      opex: Number(data.recipe?.opex || data.bom?.opex || 45000),
      isActive: true,
      items: dbItems,
    });
  }

  // 3. Fallback: Muat Preset Bawaan & Preset Tersimpan dari LocalStorage
  let stored;
  try {
    stored = JSON.parse(localStorage.getItem(RECIPE_PRESETS_KEY) || 'null');
  } catch {
    stored = null;
  }
  const presetsToUse = Array.isArray(stored) && stored.length > 0 ? stored : DEFAULT_RECIPE_PRESETS;

  presetsToUse.forEach((p, idx) => {
    if (!list.some((l) => l.name === p.name)) {
      list.push({
        id: `preset_${idx}`,
        name: p.name,
        yield: Number(p.yield || 60),
        opex: Number(p.opex || 45000),
        isActive: false,
        items: p.items || [],
      });
    }
  });

  return list;
}

// Tab 3: Catat produksi (SPK) dan pengurangan bahan baku
export default function ProduksiSpk({ data, refreshData, goTab }) {
  const availableRecipes = getAvailableRecipes(data);
  const [selectedRecipeIndex, setSelectedRecipeIndex] = useState(0);

  const [qty, setQty] = useState('1'); // jumlah resep
  const [mode, setMode] = useState('auto'); // 'auto' atau 'manual'
  const [manual, setManual] = useState(null); // pemakaian manual per bahan
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState(null); // { text, kind }

  const activeIdx = selectedRecipeIndex >= 0 && selectedRecipeIndex < availableRecipes.length ? selectedRecipeIndex : 0;
  const selectedRecipe = availableRecipes[activeIdx] || null;

  const q = Number(qty);
  const valid = Number.isInteger(q) && q >= 1;
  const recipes = valid ? q : 0;

  const currentYield = Number(selectedRecipe?.yield || 60);
  const currentOpex = Number(selectedRecipe?.opex || 45000);
  const butir = recipes * currentYield;

  // Daftar bahan baku khusus untuk resep yang dipilih
  const recipeItems = selectedRecipe?.items || [];
  const needs = recipeItems.map((item) => {
    const id = item.ingredientId || item.id || (Array.isArray(item) ? item[0] : '');
    const perRecipe = Number(item.quantity ?? item.qty ?? (Array.isArray(item) ? item[1] : 0));
    return {
      id,
      perRecipe,
      std: perRecipe * recipes,
    };
  });

  const manualBase = manual ?? Object.fromEntries(needs.map((n) => [n.id, n.std]));
  const usedFor = (n) => (mode === 'manual' ? Number(manualBase[n.id]) || 0 : n.std);
  const isManual = mode === 'manual';

  const mat = needs.reduce((a, n) => a + usedFor(n) * findIngredient(data, n.id).price, 0);
  const hppActual = butir > 0 ? (mat + currentOpex * recipes) / butir : 0;
  const standardCost = needs.reduce((a, n) => a + n.perRecipe * findIngredient(data, n.id).price, 0);
  const hppStandard = currentYield > 0 ? (standardCost + currentOpex) / currentYield : 0;

  const short = needs
    .filter((n) => usedFor(n) > findIngredient(data, n.id).stock + 1e-9)
    .map((n) => findIngredient(data, n.id).name);

  const changeQty = (e) => {
    setQty(e.target.value);
    setManual(null);
  };
  const changeMode = (m) => {
    setMode(m);
    setManual(null);
  };
  const changeManual = (id, value) =>
    setManual({ ...manualBase, [id]: value === '' ? 0 : Math.max(0, Number(value)) });

  const run = async () => {
    if (!selectedRecipe || needs.length === 0) {
      return setMsg({
        kind: 'bad',
        text: 'Resep yang dipilih belum memiliki bahan baku. Silakan atur di tab Resep & BOM.',
      });
    }
    if (!valid) {
      return setMsg({
        kind: 'bad',
        text: 'Isi jumlah resep yang diproduksi (bilangan bulat, minimal 1).',
      });
    }
    if (short.length)
      return setMsg({ kind: 'bad', text: `Stok tidak cukup untuk ${short.join(', ')}.` });
    if (needs.every((n) => usedFor(n) === 0)) {
      return setMsg({ kind: 'bad', text: 'Isi pemakaian minimal satu bahan.' });
    }

    try {
      const payload = {
        recipeCount: recipes,
        usageMode: mode,
        recipeName: selectedRecipe.name,
        recipeYield: currentYield,
        recipeOpex: currentOpex,
        recipeItems: recipeItems.map((it) => ({
          ingredientId: it.ingredientId || it.id || (Array.isArray(it) ? it[0] : ''),
          quantity: Number(it.quantity ?? it.qty ?? (Array.isArray(it) ? it[1] : 0)),
        })),
        note: note.trim()
          ? `${selectedRecipe.name} - ${note.trim()}`
          : `Produksi ${selectedRecipe.name}`,
      };
      if (mode === 'manual') {
        payload.items = Object.fromEntries(needs.map((n) => [n.id, usedFor(n)]));
      }

      const res = await erpService.createProduction(payload);
      const prod = res?.data?.production;
      const batchId = prod?.batch?.id || 'BPK';

      setMsg({
        kind: 'good',
        text: `Batch ${batchId} (${recipes} resep, ${prod?.yieldQty || butir} butir ${selectedRecipe.name}) berhasil diproduksi ke cold storage database.`,
      });
      setManual(null);
      setNote('');
      if (typeof refreshData === 'function') refreshData();
    } catch (err) {
      setMsg({ kind: 'bad', text: err.message || 'Gagal memproses produksi di server' });
    }
  };

  if (!selectedRecipe || needs.length === 0) {
    return (
      <div className="panel" style={{ textAlign: 'center', padding: '40px 20px' }}>
        <h2>Resep & Standar BOM Belum Dibuat</h2>
        <p className="muted small" style={{ margin: '10px auto 20px', maxWidth: 520, lineHeight: 1.6 }}>
          Belum ada bahan baku yang terdaftar di dalam Resep & Bill of Materials (BOM).
          Anda perlu mengatur komposisi dan takaran bahan baku per resep terlebih dahulu sebelum dapat mencatat produksi.
        </p>
        {typeof goTab === 'function' && (
          <button type="button" className="btn primary lg" onClick={() => goTab(1)}>
            Buka Tab "Resep & BOM" untuk Membuat Resep →
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="grid g-main" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.3fr)' }}>
      <div className="panel">
        <h2>Catat produksi (SPK)</h2>
        <p className="muted small" style={{ margin: '4px 0 14px' }}>
          Pilih produk yang akan diproduksi. Bakpau matang akan masuk ke cold storage sebagai batch baru.
        </p>

        {/* Pemilihan Resep / Produk */}
        <div className="field" style={{ background: 'var(--steam)', padding: 10, borderRadius: 6, marginBottom: 12 }}>
          <label htmlFor="selRecipe" style={{ fontWeight: 600 }}>
            Pilih Resep / Produk yang Diproduksi
          </label>
          <select
            id="selRecipe"
            value={activeIdx}
            onChange={(e) => {
              setSelectedRecipeIndex(Number(e.target.value));
              setManual(null);
              setMsg(null);
            }}
          >
            {availableRecipes.map((r, i) => (
              <option key={r.id || i} value={i}>
                {r.name} (Yield: {r.yield} butir)
              </option>
            ))}
          </select>
          <div className="small muted" style={{ marginTop: 4 }}>
            1 resep menghasilkan {currentYield} butir bakpau · Biaya operasional {rp(currentOpex)}/resep
          </div>
        </div>

        <div className="field">
          <label htmlFor="pq">Jumlah resep diproduksi</label>
          <input id="pq" type="number" min="1" step="1" value={qty} onChange={changeQty} />
          <div className="small muted" style={{ marginTop: 4 }}>
            Total hasil produksi: <b>{recipes ? nf(butir) : 0} butir {selectedRecipe.name}</b>
          </div>
        </div>

        <div className="field">
          <label id="pmlab">Cara mengurangi bahan baku</label>
          <div className="seg" role="group" aria-labelledby="pmlab">
            <button
              type="button"
              className="segbtn"
              aria-pressed={!isManual}
              onClick={() => changeMode('auto')}
            >
              <b>Otomatis</b>
              <span>Takaran resep × {recipes} resep</span>
            </button>
            <button
              type="button"
              className="segbtn"
              aria-pressed={isManual}
              onClick={() => changeMode('manual')}
            >
              <b>Manual</b>
              <span>Isi sendiri tiap bahan</span>
            </button>
          </div>
        </div>

        <div className="field">
          <label htmlFor="pn">Catatan produksi (opsional)</label>
          <input
            id="pn"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={`Contoh: Batch pagi ${selectedRecipe.name}`}
          />
        </div>

        <div className="kpi hot" style={{ marginBottom: 12 }}>
          <div className="l">HPP aktual per butir ({selectedRecipe.name})</div>
          <div className="v num">{rp(hppActual)}</div>
          <div className="small muted">Standar resep {rp(hppStandard)}/butir</div>
        </div>

        {short.length > 0 && (
          <div className="msg bad">
            Stok tidak cukup untuk <b>{short.join(', ')}</b>. Terbitkan PO bahan atau kurangi jumlah resep.
          </div>
        )}
        {msg && <div className={`msg ${msg.kind}`}>{msg.text}</div>}
        <button
          type="button"
          className="btn primary lg"
          style={{ width: '100%' }}
          onClick={run}
          disabled={short.length > 0}
        >
          Catat produksi dan kurangi bahan
        </button>
      </div>

      <div className="panel">
        <h2>Pengurangan bahan baku</h2>
        <p className="muted small" style={{ margin: '4px 0 8px' }}>
          Menampilkan bahan baku yang akan dikurangi untuk memproduksi <b>{selectedRecipe.name}</b> ({recipes} resep = {butir} butir).
          {isManual
            ? ' Mode manual: ubah angka pemakaian sesuai kondisi di dapur. Selisih dari resep ikut dicatat.'
            : ' Bahan dipotong otomatis sesuai takaran standar resep.'}
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Bahan Baku</th>
                <th className="r">Sesuai resep</th>
                <th className="r">Akan dikurangi</th>
                {isManual && <th className="r">Selisih</th>}
                <th className="r">Stok gudang</th>
                <th className="r">Sisa setelah produksi</th>
              </tr>
            </thead>
            <tbody>
              {needs.map((n) => {
                const ing = findIngredient(data, n.id);
                const used = usedFor(n);
                const rest = ing.stock - used;
                return (
                  <tr key={n.id}>
                    <td>
                      <b>{ing.name}</b>
                      <div className="small muted">Takaran 1 resep: {nf2(n.perRecipe)} {ing.unit}</div>
                    </td>
                    <td className="r num">
                      {nf2(n.std)} {ing.unit}
                    </td>
                    <td className="r">
                      {isManual ? (
                        <input
                          className="mini num"
                          type="number"
                          min="0"
                          step="any"
                          value={manualBase[n.id]}
                          aria-label={`Terpakai ${ing.name} (${ing.unit})`}
                          onChange={(e) => changeManual(n.id, e.target.value)}
                        />
                      ) : (
                        <span className="num" style={{ fontWeight: 600 }}>
                          {nf2(used)} {ing.unit}
                        </span>
                      )}
                    </td>
                    {isManual && <td className="r num">{diffTxt(used - n.std, ing.unit)}</td>}
                    <td className="r num">{nf2(ing.stock)} {ing.unit}</td>
                    <td
                      className="r num"
                      style={rest < 0 ? { color: 'var(--bad)', fontWeight: 700 } : { fontWeight: 600 }}
                    >
                      {nf2(rest)} {ing.unit}
                      {rest < 0 && <div className="small" style={{ color: 'var(--bad)' }}>Kurang {nf2(Math.abs(rest))}</div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
