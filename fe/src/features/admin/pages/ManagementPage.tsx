//fe/src/features/admin/pages/ManagementPage.tsx
import { useState, useEffect } from 'react'
import { Search, Plus, Download, Trash2 } from 'lucide-react'
import type { ManagementKind } from '../types/admin.types'
import { MANAGEMENT_CONFIGS } from '../types/admin.types'
import { PageHeading } from '../components/PageHeading'
import { AdminButton } from '../components/AdminButton'
import { EntityEditor } from '../components/EntityEditor'
import { Button } from '../../../components/ui/Button' // Component UI
import { Modal } from '../../../components/ui/Modal' // Để hiện thông báo xóa
import axios from 'axios'

const api = axios.create({ baseURL: 'http://127.0.0.1:8000/api/v1' });

export function ManagementPage({ kind }: { kind: ManagementKind }) {
  const config = MANAGEMENT_CONFIGS[kind]
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [data, setData] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [editData, setEditData] = useState<any>(null)
  
  // State cho Modal Xóa
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<number | null>(null)

  const canCreate = ['products', 'categories', 'pages'].includes(kind)

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.get('/products/admin/all');
      setData(res.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (kind !== 'products') return;
    let cancelled = false;
    api
      .get('/products/admin/all')
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch((error) => {
        console.error(error);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [kind]);

  const filteredData = data.filter((item: any) => 
    item.name?.toLowerCase().includes(query.toLowerCase())
  );

  const handleDeleteClick = (id: number) => {
    setDeleteId(id);
    setIsDeleteModalOpen(true);
  }

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/products/${deleteId}`);
      setIsDeleteModalOpen(false);
      fetchData(); // Load lại danh sách
    } catch (err) {
      console.error(err);
      alert("Lỗi khi xóa sản phẩm!");
    }
  }

  return (
    <main className="page-content">
      <PageHeading
        eyebrow={config.eyebrow}
        title={config.title}
        description={config.subtitle}
        actions={
          <>
            <AdminButton variant="outline" onClick={() => alert('Chưa hỗ trợ xuất file.')}>
              <Download /> Xuất dữ liệu
            </AdminButton>
            {canCreate && (
              <AdminButton onClick={() => { setEditData(null); setOpen(true); }}>
                <Plus /> Thêm {config.singular}
              </AdminButton>
            )}
          </>
        }
      />

      <section className="management-panel">
        <div className="management-toolbar">
          <div className="filter-tabs">
            <AdminButton variant="ghost" className="selected">Tất cả <span>—</span> {data.length}</AdminButton>
          </div>
          <div className="filter-tools">
            <div className="table-search">
              <Search size={16} />
              <input placeholder={`Tìm kiếm...`} value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {config.columns.map((c) => <th key={c}>{c}</th>)}
                <th>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 && !loading && (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: '20px' }}>Chưa có sản phẩm nào</td></tr>
              )}
              {filteredData.map((item: any) => (
                <tr key={item.id}>
                  <td style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <img src={item.images?.[0]?.image_url} style={{ width: '40px', height: '40px', objectFit: 'cover' }} />
                    <span>{item.name}</span>
                  </td>
                  <td>{item.variants?.[0]?.sku || '—'}</td>
                  <td>{item.category_name || item.category_id}</td>
                  <td>{Number(item.price).toLocaleString('vi-VN')} đ</td>
                  <td>{item.variants?.reduce((sum: number, v: any) => sum + v.stock, 0) || 0}</td>
                  <td>
                    <span className={`subtle-badge ${item.status === 'ACTIVE' ? 'text-[#7f0019] bg-[#7f0019]/10' : ''}`}>
                      {item.status === 'ACTIVE' ? 'Đang hiển thị' : 'Đã ẩn'}
                    </span>
                  </td>
                  <td style={{ display: 'flex', gap: '8px' }}>
                    {/* DÙNG COMPONENT BUTTON UI CỦA EM */}
                    <Button variant="primary" size="sm" onClick={() => { setEditData(item); setOpen(true); }}>
                      Sửa
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleDeleteClick(item.id)}>
                      <Trash2 size={14} />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {canCreate && <EntityEditor kind={kind} open={open} onOpenChange={setOpen} onSuccess={fetchData} editData={editData} />}

      {/* MODAL XÁC NHẬN XÓA */}
      <Modal isOpen={isDeleteModalOpen} onClose={() => setIsDeleteModalOpen(false)} title="Xác nhận xóa" type="error" actionText="Xóa ngay">
        <p>Bạn có chắc chắn muốn xóa sản phẩm này? Hành động này không thể hoàn tác.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setIsDeleteModalOpen(false)}>Hủy</Button>
          <Button variant="primary" size="sm" onClick={confirmDelete}>Xóa ngay</Button>
        </div>
      </Modal>
    </main>
  )
}