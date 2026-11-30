import { ROLES } from '../../utils/roles';
import BahanBaku from './produksi/BahanBaku';
import ResepBom from './produksi/ResepBom';
import ProduksiSpk from './produksi/ProduksiSpk';
import BatchKedaluwarsa from './produksi/BatchKedaluwarsa';
import CatatanPengurangan from './produksi/CatatanPengurangan';

export default function ProduksiView({ tab, data, setData, notify, user, refreshData, goTab }) {
  const actions = { data, setData, notify, user, refreshData, goTab };

  if (tab === 0) return <BahanBaku {...actions} />;
  if (tab === 1) return <ResepBom {...actions} />;
  if (tab === 2) return <ProduksiSpk {...actions} />;
  if (tab === 3) return <BatchKedaluwarsa data={data} />;
  if (tab === 4) return <CatatanPengurangan {...actions} />;

  return <div className="empty">Produksi: tab "{ROLES.produksi.tabs[tab]}" belum dipindahkan</div>;
}
