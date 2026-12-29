import { describe, expect, it } from 'vitest';
import { consumeCold, posPrice, stockOf } from '../src/utils/erpHelpers';
import { rp } from '../src/utils/formatters';
import { areaOf } from '../src/utils/roles';

describe('pemformatan dan perhitungan', () => {
  it('TC-09 rp() memformat angka ke Rupiah', () => {
    expect(rp(12500)).toBe('Rp12.500');
  });

  it('TC-10 stockOf() tidak pernah menghasilkan stok negatif', () => {
    expect(stockOf({ sent: 5, sold: 4, returned: 3 })).toBe(0);
  });

  it('TC-11 posPrice() menghitung harga pack isi 6 dengan diskon', () => {
    const pack6 = { cold: 6, disc: 1 / 12, isStandard: true };
    expect(posPrice({ price: { kasir: 12000 } }, pack6)).toBe(66000);
  });

  it('TC-12 consumeCold() mengambil batch paling dekat kedaluwarsa lebih dulu', () => {
    const batches = [
      { id: 'baru', left_qty: 10, exp_date: '2027-02-01' },
      { id: 'lama', left_qty: 4, exp_date: '2027-01-01' },
    ];
    const result = consumeCold(batches, 6);
    expect(result.map((b) => b.left_qty)).toEqual([8, 0]);
  });
});

describe('pemetaan peran', () => {
  it('TC-13 areaOf() memetakan peran server ke area client', () => {
    expect(areaOf('pos')).toBe('kasir');
  });

  it('TC-14 areaOf() membiarkan peran yang tidak dikenal', () => {
    expect(areaOf('tamu')).toBe('tamu');
  });
});
