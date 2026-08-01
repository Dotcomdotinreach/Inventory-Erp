import { useState, useEffect } from 'react';
import { Plus, Search, Edit2, Trash2, LayoutGrid, List, X, Eye, Image, FileText, Upload, Download } from 'lucide-react';
import { supplierApi } from '../api/supplier.api';
import { fileApi } from '../api/file.api';
import { API_BASE } from '../api/client';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../components/ConfirmModal';
import { Link } from 'react-router-dom';

const statusColors = {
  pending: 'bg-amber-100 text-amber-700',
  active: 'bg-emerald-100 text-emerald-700',
  received: 'bg-blue-100 text-blue-700',
  inactive: 'bg-red-100 text-red-700',
};

export default function Procurement() {
  const { t } = useTranslation();
  const { confirm, ConfirmModal } = useConfirm();
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({});
  const [showForm, setShowForm] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [viewMode, setViewMode] = useState(() => localStorage.getItem('procurementViewMode') || 'list');

  const toggleView = (mode) => {
    setViewMode(mode);
    localStorage.setItem('procurementViewMode', mode);
  };

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      const { data } = await supplierApi.getAll({ page, limit: 10, search });
      setSuppliers(data.data);
      setPagination(data.pagination);
    } catch (err) {
      toast.error('Failed to load suppliers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
    const handler = () => fetchSuppliers();
    window.addEventListener('app:refresh', handler);
    return () => window.removeEventListener('app:refresh', handler);
  }, [page, search]);

  const handleDelete = async (id) => {
    const ok = await confirm('Are you sure you want to delete this supplier?', null, t('app.delete'));
    if (!ok) return;
    try {
      await supplierApi.delete(id);
      toast.success('Supplier deleted');
      fetchSuppliers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete supplier');
    }
  };

  const calcSupplierTotal = (s) => {
    if (!s.materials || s.materials.length === 0) return 0;
    return s.materials.reduce((sum, m) => sum + (m.unitPrice || 0) * (m.quantity || 0), 0);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">{t('procurement.title')}</h2>
          <p className="text-slate-500 text-sm mt-1">{t('procurement.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-100 rounded-lg p-1">
            <button
              onClick={() => toggleView('list')}
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'list' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
              title="List view"
            >
              <List size={16} />
            </button>
            <button
              onClick={() => toggleView('grid')}
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
              title="Grid view"
            >
              <LayoutGrid size={16} />
            </button>
          </div>
          <button
            onClick={() => { setEditingSupplier(null); setShowForm(true); }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
          >
            <Plus size={16} /> <span className="hidden sm:inline">{t('procurement.addNewSupplier')}</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200">
        <div className="p-4 border-b border-slate-200">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              placeholder={t('procurement.searchSuppliers')}
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {viewMode === 'list' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[800px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="text-left px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.supplierId').replace(' / ', '<br>') }} />
                  <th className="text-left px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.supplierName').replace(' / ', '<br>') }} />
                  <th className="text-center px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.materialsCount').replace(' / ', '<br>') }} />
                  <th className="text-right px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.totalPrice').replace(' / ', '<br>') }} />
                  <th className="text-right px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('app.actions').replace(' / ', '<br>') }} />
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="5" className="text-center py-8 text-slate-400">{t('app.loading')}</td></tr>
                ) : suppliers.length === 0 ? (
                  <tr><td colSpan="5" className="text-center py-8 text-slate-400">{t('app.noData')}</td></tr>
                ) : (
                  suppliers.map((s) => (
                    <tr key={s._id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{s.supplierId}</td>
                      <td className="px-4 py-3">
                        <Link to={`/procurement/${s._id}`} className="font-medium text-slate-800 hover:text-blue-600">{s.supplierName}</Link>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                          {s.materials?.length || 0}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-800">{calcSupplierTotal(s).toFixed(2)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link to={`/procurement/${s._id}`} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded">
                            <Eye size={14} />
                          </Link>
                          <button onClick={() => handleDelete(s._id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-slate-100 rounded">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            {loading ? (
              <div className="text-center py-8 text-slate-400">{t('app.loading')}</div>
            ) : suppliers.length === 0 ? (
              <div className="text-center py-8 text-slate-400">{t('app.noData')}</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {suppliers.map((s) => (
                  <div key={s._id} className="bg-white border border-slate-200 rounded-xl p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1 min-w-0">
                        <Link to={`/procurement/${s._id}`} className="text-sm font-semibold text-slate-800 hover:text-blue-600 truncate block">{s.supplierName}</Link>
                        <div className="text-xs text-slate-400 font-mono mt-0.5">{s.supplierId}</div>
                      </div>
                      <div className="flex gap-1 ml-2 flex-shrink-0">
                        <Link to={`/procurement/${s._id}`} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded">
                          <Eye size={14} />
                        </Link>
                        <button onClick={() => handleDelete(s._id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-slate-100 rounded">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-3">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                        {s.materials?.length || 0} {t('procurement.materialsCount').toLowerCase()}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                      <span>{t('procurement.totalPrice')}:</span>
                      <span className="font-medium text-slate-800">{calcSupplierTotal(s).toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {pagination.pages > 1 && (
          <div className="p-4 border-t border-slate-200 flex items-center justify-between">
            <span className="text-sm text-slate-500">
              {t('app.showing')} {((page - 1) * 10) + 1} {t('app.of')} {Math.min(page * 10, pagination.total)} {t('app.of')} {pagination.total}
            </span>
            <div className="flex gap-1">
              {Array.from({ length: pagination.pages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`px-3 py-1 rounded text-sm ${
                    p === page ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {showForm && (
        <SupplierForm
          supplier={editingSupplier}
          onClose={() => { setShowForm(false); setEditingSupplier(null); }}
          onSuccess={() => { setShowForm(false); setEditingSupplier(null); fetchSuppliers(); }}
        />
      )}

      {ConfirmModal}
    </div>
  );
}

function SupplierForm({ supplier, onClose, onSuccess }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    supplierName: supplier?.supplierName || '',
    contactPerson: supplier?.contactPerson || '',
    email: supplier?.email || '',
    phone: supplier?.phone || '',
    notes: supplier?.notes || '',
  });
  const emptyMaterial = { materialCode: '', materialName: '', category: '', subcategory: '', unit: 'pcs', manufacturer: '', brand: '', unitPrice: '', quantity: '', minimumStock: '', description: '', status: 'pending', imageFile: null, imagePreview: null };
  const [materials, setMaterials] = useState(
    supplier?.materials?.length > 0
      ? supplier.materials.map((m) => ({
          materialCode: m.materialCode || '',
          materialName: m.materialName || '',
          category: m.category || '',
          subcategory: m.subcategory || '',
          unit: m.unit || 'pcs',
          manufacturer: m.manufacturer || '',
          brand: m.brand || '',
          unitPrice: m.unitPrice || '',
          quantity: m.quantity || '',
          minimumStock: m.minimumStock || '',
          description: m.description || '',
          status: m.status || 'pending',
          imageFile: null,
          imagePreview: m.image ? `${API_BASE}/${m.image}` : null,
        }))
      : [{ ...emptyMaterial }]
  );
  const [loading, setLoading] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [docLoading, setDocLoading] = useState(false);

  const fetchDocuments = async () => {
    if (!supplier?._id) return;
    try {
      const { data } = await fileApi.getFiles({ relatedTo: 'supplier', relatedId: supplier._id });
      setDocuments(data.data || []);
    } catch {}
  };

  useEffect(() => {
    if (supplier?._id) fetchDocuments();
  }, [supplier?._id]);

  const handleDocSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setPendingFiles((prev) => [...prev, ...files.map((f) => ({ file: f, preview: URL.createObjectURL(f) }))]);
    e.target.value = '';
  };

  const removePendingFile = (index) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const uploadPendingFiles = async (supplierId) => {
    if (pendingFiles.length === 0) return;
    setDocLoading(true);
    try {
      for (const pf of pendingFiles) {
        const formData = new FormData();
        formData.append('file', pf.file);
        formData.append('category', 'document');
        formData.append('relatedTo', 'supplier');
        formData.append('relatedId', supplierId);
        await fileApi.upload(formData);
      }
      setPendingFiles([]);
      await fetchDocuments();
    } catch {
      toast.error(t('procurement.uploadFailed'));
    } finally {
      setDocLoading(false);
    }
  };

  const handleDocDelete = async (fileId) => {
    try {
      await fileApi.delete(fileId);
      setDocuments((prev) => prev.filter((d) => d._id !== fileId));
      toast.success(t('procurement.documentDeleted'));
    } catch {
      toast.error(t('procurement.deleteFailed'));
    }
  };

  const addMaterial = () => {
    setMaterials([...materials, { ...emptyMaterial }]);
  };

  const removeMaterial = (index) => {
    if (materials.length <= 1) return;
    setMaterials(materials.filter((_, i) => i !== index));
  };

  const updateMaterial = (index, field, value) => {
    const updated = [...materials];
    updated[index] = { ...updated[index], [field]: value };
    setMaterials(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const filteredMaterials = materials
        .filter((m) => m.materialName)
        .map((m, i) => ({
          materialCode: m.materialCode || '',
          materialName: m.materialName || '',
          category: m.category || '',
          subcategory: m.subcategory || '',
          unit: m.unit || 'pcs',
          manufacturer: m.manufacturer || '',
          brand: m.brand || '',
          unitPrice: Number(m.unitPrice) || 0,
          quantity: Number(m.quantity) || 0,
          minimumStock: Number(m.minimumStock) || 0,
          description: m.description || '',
          status: m.status || 'pending',
        }));
      const payload = { ...form, materials: filteredMaterials };
      let savedSupplier;
      if (supplier) {
        const { data } = await supplierApi.update(supplier._id, payload);
        savedSupplier = data.data;
        toast.success('Supplier updated');
      } else {
        const { data } = await supplierApi.create(payload);
        savedSupplier = data.data;
        toast.success('Supplier created');
      }
      for (let i = 0; i < materials.length; i++) {
        if (materials[i].imageFile && savedSupplier) {
          const formData = new FormData();
          formData.append('image', materials[i].imageFile);
          await supplierApi.uploadMaterialImage(savedSupplier._id, i, formData);
        }
      }
      if (pendingFiles.length > 0 && savedSupplier) {
        await uploadPendingFiles(savedSupplier._id);
      }
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save supplier');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="p-4 sm:p-6 border-b border-slate-200">
          <h3 className="text-lg font-semibold">{supplier ? t('procurement.editSupplier') : t('procurement.addNewSupplier')}</h3>
        </div>
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('procurement.supplierName')} *</label>
              <input type="text" value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('procurement.contactPerson')}</label>
              <input type="text" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('procurement.email')}</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('procurement.phone')}</label>
              <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-medium text-slate-700">{t('procurement.materials')}</label>
              <button type="button" onClick={addMaterial}
                className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs hover:bg-blue-700">
                <Plus size={12} /> {t('procurement.addMaterial')}
              </button>
            </div>
            <div className="space-y-3">
              {materials.map((m, i) => (
                <div key={i} className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-slate-500">{t('procurement.material')} #{i + 1}</span>
                    {materials.length > 1 && (
                      <button type="button" onClick={() => removeMaterial(i)}
                        className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded">
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-12 gap-3">
                    <div className="col-span-12 sm:col-span-2 flex flex-col items-center">
                      {m.imagePreview ? (
                        <div className="relative">
                          <img src={m.imagePreview} alt="Preview" className="w-20 h-20 object-cover rounded-lg border border-slate-200" />
                          <button type="button" onClick={() => updateMaterial(i, 'imagePreview', null)}
                            className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600">
                            <X size={10} />
                          </button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center w-20 h-20 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-blue-400 hover:bg-blue-50/50 transition-colors">
                          <Image size={18} className="text-slate-400" />
                          <span className="text-[9px] text-slate-400 mt-0.5">{t('inventory.photo')}</span>
                          <input type="file" accept="image/*" onChange={(e) => {
                            const file = e.target.files[0];
                            if (file) updateMaterial(i, 'imageFile', file);
                            if (file) updateMaterial(i, 'imagePreview', URL.createObjectURL(file));
                          }} className="hidden" />
                        </label>
                      )}
                    </div>
                    <div className="col-span-12 sm:col-span-10 grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">{t('procurement.materialName')} *</label>
                        <input type="text" value={m.materialName} onChange={(e) => updateMaterial(i, 'materialName', e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" required />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">{t('procurement.category')} *</label>
                        <select value={m.category} onChange={(e) => updateMaterial(i, 'category', e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
                          <option value="">{t('procurement.selectCategory')}</option>
                          <option value="Electrical">Electrical</option>
                          <option value="Cables">Cables</option>
                          <option value="Conduits">Conduits</option>
                          <option value="Enclosures">Enclosures</option>
                          <option value="Earthing">Earthing</option>
                          <option value="Cable Management">Cable Management</option>
                          <option value="General">General</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">{t('procurement.subcategory')}</label>
                        <input type="text" value={m.subcategory} onChange={(e) => updateMaterial(i, 'subcategory', e.target.value)}
                          placeholder={t('procurement.subcategoryPlaceholder')}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">{t('procurement.unit')} *</label>
                        <input type="text" value={m.unit} onChange={(e) => updateMaterial(i, 'unit', e.target.value)} placeholder="pcs, meters, kg"
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">{t('procurement.manufacturer')}</label>
                        <input type="text" value={m.manufacturer} onChange={(e) => updateMaterial(i, 'manufacturer', e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">{t('procurement.brand')}</label>
                        <input type="text" value={m.brand} onChange={(e) => updateMaterial(i, 'brand', e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">{t('procurement.unitPrice')}</label>
                        <input type="number" step="0.01" value={m.unitPrice} onChange={(e) => updateMaterial(i, 'unitPrice', e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">{t('procurement.quantity')}</label>
                        <input type="number" value={m.quantity} onChange={(e) => updateMaterial(i, 'quantity', e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">{t('procurement.minimumStock')}</label>
                        <input type="number" value={m.minimumStock} onChange={(e) => updateMaterial(i, 'minimumStock', e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-500 mb-1">{t('app.status')}</label>
                        <select value={m.status} onChange={(e) => updateMaterial(i, 'status', e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
                          <option value="pending">{t('procurement.pending')}</option>
                          <option value="received">{t('procurement.received')}</option>
                        </select>
                      </div>
                    <div className="col-span-12 sm:col-span-3">
                      <label className="block text-xs text-slate-500 mb-1">{t('procurement.description')}</label>
                      <input type="text" value={m.description} onChange={(e) => updateMaterial(i, 'description', e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                    </div>
                  </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('app.notes')}</label>
            <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
          </div>

          <div className="sm:col-span-2 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-medium text-slate-700">{t('procurement.documents')}</label>
              <label className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs hover:bg-blue-700 cursor-pointer">
                <Upload size={12} /> {t('procurement.addDocument')}
                <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx" onChange={handleDocSelect} className="hidden" />
              </label>
            </div>
            {documents.length === 0 && pendingFiles.length === 0 ? (
              <p className="text-xs text-slate-400">{t('procurement.noDocuments')}</p>
            ) : (
              <div className="space-y-2">
                {documents.map((doc) => (
                  <div key={doc._id || doc.filename} className="flex items-center justify-between p-2 bg-slate-50 rounded-lg">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText size={14} className="text-slate-400 flex-shrink-0" />
                      <span className="text-sm text-slate-700 truncate">{doc.originalName}</span>
                      <span className="text-[10px] text-slate-400 flex-shrink-0">{(doc.size / 1024).toFixed(1)} KB</span>
                    </div>
                    <div className="flex items-center gap-1 ml-2 flex-shrink-0">
                      <a href={fileApi.download(doc._id)} target="_blank" rel="noopener noreferrer" className="p-1 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded" title={t('app.view')}>
                        <Eye size={12} />
                      </a>
                      <a href={fileApi.download(doc._id)} className="p-1 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded" title={t('app.download')}>
                        <Download size={12} />
                      </a>
                      <button type="button" onClick={() => handleDocDelete(doc._id)} className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded" title={t('app.delete')}>
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
                {pendingFiles.map((pf, i) => (
                  <div key={`pending-${i}`} className="flex items-center justify-between p-2 bg-blue-50 rounded-lg border border-blue-200">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText size={14} className="text-blue-400 flex-shrink-0" />
                      <span className="text-sm text-slate-700 truncate">{pf.file.name}</span>
                      <span className="text-[10px] text-slate-400 flex-shrink-0">{(pf.file.size / 1024).toFixed(1)} KB</span>
                      <span className="text-[10px] text-blue-500 font-medium flex-shrink-0">new</span>
                    </div>
                    <button type="button" onClick={() => removePendingFile(i)} className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded" title={t('app.delete')}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={onClose} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-sm">{t('app.cancel')}</button>
            <button type="submit" disabled={loading} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50">
              {loading ? t('app.saving') : t('app.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
