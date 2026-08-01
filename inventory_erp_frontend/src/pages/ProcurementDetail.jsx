import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Edit2, Package, Plus, X, Image, FileText, Upload, Trash2, Eye, Download } from 'lucide-react';
import { supplierApi } from '../api/supplier.api';
import { fileApi } from '../api/file.api';
import { API_BASE, getAccessToken } from '../api/client';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../components/ConfirmModal';
import toast from 'react-hot-toast';

const statusColors = {
  pending: 'bg-amber-100 text-amber-700',
  received: 'bg-blue-100 text-blue-700',
};

export default function ProcurementDetail() {
  const { t } = useTranslation();
  const { confirm, ConfirmModal } = useConfirm();
  const { id } = useParams();
  const [supplier, setSupplier] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [previewFile, setPreviewFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [descPreview, setDescPreview] = useState(null);
  const fileInputRef = useRef(null);

  const fetchSupplier = async () => {
    try {
      const { data } = await supplierApi.getById(id);
      setSupplier(data.data);
    } catch (err) {
      toast.error('Failed to load supplier');
    } finally {
      setLoading(false);
    }
  };

  const fetchDocuments = async () => {
    try {
      const { data } = await fileApi.getFiles({ relatedTo: 'supplier', relatedId: id });
      setDocuments(data.data || []);
    } catch {}
  };

  useEffect(() => {
    fetchSupplier();
    fetchDocuments();
  }, [id]);

  useEffect(() => {
    if (!previewFile) { setPreviewUrl(null); return; }
    let cancelled = false;
    fileApi.preview(previewFile._id).then((url) => {
      if (!cancelled) setPreviewUrl(url);
    });
    return () => { cancelled = true; if (previewUrl) URL.revokeObjectURL(previewUrl); };
  }, [previewFile]);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', 'document');
    formData.append('relatedTo', 'supplier');
    formData.append('relatedId', id);
    setUploading(true);
    setUploadProgress(0);
    try {
      await fileApi.upload(formData, (pct) => setUploadProgress(pct));
      toast.success(t('procurement.documentUploaded'));
      await fetchDocuments();
    } catch (err) {
      toast.error(err?.response?.data?.message || t('procurement.uploadFailed'));
    } finally {
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDocDelete = async (fileId) => {
    const ok = await confirm(t('procurement.confirmDeleteFile'), null, t('app.delete'));
    if (!ok) return;
    try {
      await fileApi.delete(fileId);
      setDocuments((prev) => prev.filter((d) => d._id !== fileId));
      toast.success(t('procurement.documentDeleted'));
    } catch (err) {
      toast.error(t('procurement.deleteFailed'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!supplier) {
    return (
      <div className="text-center py-20 text-slate-400">{t('app.noData')}</div>
    );
  }

  const calcTotal = (m) => (m.unitPrice || 0) * (m.quantity || 0);
  const grandTotal = supplier.materials?.reduce((sum, m) => sum + calcTotal(m), 0) || 0;
  const allReceived = supplier.materials?.length > 0 && supplier.materials.every((m) => m.status === 'received');
  const overallStatus = allReceived ? 'received' : 'pending';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/procurement" className="p-2 hover:bg-slate-100 rounded-lg text-slate-600">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h2 className="text-2xl font-bold text-slate-800">{supplier.supplierName}</h2>
            <p className="text-slate-500 text-sm">{supplier.supplierId}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${statusColors[overallStatus]}`}>
            {overallStatus}
          </span>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 text-sm"
          >
            <Edit2 size={14} /> {t('app.edit')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 mb-1">{t('procurement.contactPerson')}</div>
          <div className="text-sm font-medium text-slate-800">{supplier.contactPerson || '-'}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 mb-1">{t('procurement.email')}</div>
          <div className="text-sm font-medium text-slate-800">{supplier.email || '-'}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 mb-1">{t('procurement.phone')}</div>
          <div className="text-sm font-medium text-slate-800">{supplier.phone || '-'}</div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <Package size={18} /> {t('procurement.materials')} ({supplier.materials?.length || 0})
          </h3>
          <div className="text-sm font-medium text-slate-600">
            {t('procurement.totalPrice')}: <span className="text-slate-800">{grandTotal.toFixed(2)}</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="text-left px-4 py-3 font-medium text-slate-600">#</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.materialCode').replace(' / ', '<br>') }} />
                <th className="text-left px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.materialName').replace(' / ', '<br>') }} />
                <th className="text-left px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.category').replace(' / ', '<br>') }} />
                <th className="text-left px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.subcategory').replace(' / ', '<br>') }} />
                <th className="text-center px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.unit').replace(' / ', '<br>') }} />
                <th className="text-left px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.manufacturer').replace(' / ', '<br>') }} />
                <th className="text-left px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.brand').replace(' / ', '<br>') }} />
                <th className="text-right px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.unitPrice').replace(' / ', '<br>') }} />
                <th className="text-right px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.quantity').replace(' / ', '<br>') }} />
                <th className="text-right px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.minimumStock').replace(' / ', '<br>') }} />
                <th className="text-right px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.totalPrice').replace(' / ', '<br>') }} />
                <th className="text-center px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('app.status').replace(' / ', '<br>') }} />
                <th className="text-left px-4 py-3 font-medium text-slate-600" dangerouslySetInnerHTML={{ __html: t('procurement.description').replace(' / ', '<br>') }} />
              </tr>
            </thead>
            <tbody>
              {!supplier.materials || supplier.materials.length === 0 ? (
                <tr>
                  <td colSpan="14" className="text-center py-8 text-slate-400">{t('app.noData')}</td>
                </tr>
              ) : (
                supplier.materials.map((m, i) => (
                  <tr key={m._id || i} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-500">{i + 1}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{m.materialCode || '-'}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{m.materialName || '-'}</td>
                    <td className="px-4 py-3 text-slate-600">{m.category || '-'}</td>
                    <td className="px-4 py-3 text-slate-600">{m.subcategory || '-'}</td>
                    <td className="px-4 py-3 text-center text-slate-600">{m.unit || '-'}</td>
                    <td className="px-4 py-3 text-slate-600">{m.manufacturer || '-'}</td>
                    <td className="px-4 py-3 text-slate-600">{m.brand || '-'}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{m.unitPrice?.toFixed(2) || '-'}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{m.quantity || '-'}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{m.minimumStock || '-'}</td>
                    <td className="px-4 py-3 text-right font-medium text-slate-800">{calcTotal(m).toFixed(2)}</td>
                    <td className="px-4 py-3 text-center">
                      <select
                        value={m.status || 'pending'}
                        onChange={async (e) => {
                          try {
                            await supplierApi.toggleMaterialStatus(supplier._id, i, e.target.value);
                            await fetchSupplier();
                            toast.success(t('app.updated'));
                          } catch { toast.error(t('app.failed')); }
                        }}
                        className={`px-2 py-0.5 rounded-full text-xs font-medium border-0 focus:ring-2 focus:ring-blue-500 cursor-pointer ${statusColors[m.status || 'pending']}`}
                      >
                        <option value="pending">{t('procurement.pending')}</option>
                        <option value="received">{t('procurement.received')}</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {m.description ? (
                        <button onClick={() => setDescPreview(m)} className="p-1 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded" title={t('app.view')}>
                          <Eye size={14} />
                        </button>
                      ) : <span className="text-slate-400">-</span>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {supplier.notes && (
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 mb-1">{t('app.notes')}</div>
          <div className="text-sm text-slate-700">{supplier.notes}</div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-slate-800">{t('procurement.documents')}</h3>
          <button onClick={() => fileInputRef.current?.click()} disabled={uploading} className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs hover:bg-slate-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
            <Upload size={14} /> <span className="hidden sm:inline">{uploading ? `${uploadProgress}%` : t('procurement.upload')}</span>
          </button>
          <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx" onChange={handleFileUpload} className="hidden" />
        </div>
        {uploading && (
          <div className="mb-4">
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
              <div className="bg-blue-600 h-full rounded-full transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
            </div>
            <p className="text-xs text-slate-500 mt-1">{t('procurement.uploading') || 'Uploading...'} {uploadProgress}%</p>
          </div>
        )}
        {documents.length === 0 ? (
          <div className="text-center py-4 text-slate-400 text-sm">{t('procurement.noDocuments')}</div>
        ) : (
          <div className="space-y-2">
            {documents.map((f) => (
              <div key={f._id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText size={16} className="text-slate-400 flex-shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{f.originalName}</div>
                    <div className="text-xs text-slate-500">{f.category} • {(f.size / 1024).toFixed(1)} KB</div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => setPreviewFile(f)} className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-slate-100 rounded">
                    <Eye size={14} />
                  </button>
                  <a href={fileApi.download(f._id)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded">
                    <Download size={14} />
                  </a>
                  <button onClick={() => handleDocDelete(f._id)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-slate-100 rounded">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showForm && (
        <SupplierForm
          supplier={supplier}
          onClose={() => setShowForm(false)}
          onSuccess={() => { setShowForm(false); fetchSupplier(); }}
        />
      )}

      {previewFile && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setPreviewFile(null)}>
          <div className="bg-white rounded-xl w-full max-w-full sm:max-w-4xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800 truncate">{previewFile.originalName}</h3>
              <div className="flex items-center gap-2">
                <a href={fileApi.download(previewFile._id)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded">
                  <Download size={16} />
                </a>
                <button onClick={() => setPreviewFile(null)} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded">
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4">
              {!previewUrl ? (
                <div className="text-center py-8 text-slate-400">{t('app.loading')}</div>
              ) : previewFile.mimetype?.startsWith('image/') ? (
                <img src={previewUrl} alt={previewFile.originalName} className="max-w-full mx-auto rounded-lg" />
              ) : previewFile.mimetype === 'application/pdf' ? (
                <iframe src={previewUrl} className="w-full h-[70vh] rounded-lg border" title={previewFile.originalName} />
              ) : (
                <div className="text-center py-8">
                  <FileText size={36} className="mx-auto mb-4 text-slate-300" />
                  <p className="text-sm text-slate-700 mb-1">{previewFile.originalName}</p>
                  <p className="text-xs text-slate-500 mb-4">{(previewFile.size / 1024).toFixed(1)} KB</p>
                  <a href={fileApi.download(previewFile._id)} className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
                    <Download size={16} /> {t('procurement.downloadToView')}
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {descPreview && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setDescPreview(null)}>
          <div className="bg-white rounded-xl w-full max-w-md shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">{descPreview.materialName || t('procurement.description')}</h3>
              <button onClick={() => setDescPreview(null)} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded">
                <X size={16} />
              </button>
            </div>
            <div className="p-4">
              <p className="text-sm text-slate-700 whitespace-pre-wrap">{descPreview.description}</p>
            </div>
          </div>
        </div>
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
        .map((m) => ({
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
      const { data } = await supplierApi.update(supplier._id, { ...form, materials: filteredMaterials });
      toast.success('Supplier updated');
      const savedSupplier = data.data;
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
          <h3 className="text-lg font-semibold">{t('procurement.editSupplier')}</h3>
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
                        <textarea value={m.description} onChange={(e) => updateMaterial(i, 'description', e.target.value)}
                          maxLength={500} rows={3}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none" />
                        <div className="text-[10px] text-slate-400 mt-0.5">{(m.description || '').length}/500</div>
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
