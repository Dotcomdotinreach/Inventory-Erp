import client, { API_BASE } from './client';

export const supplierApi = {
  getAll: (params) => client.get('/suppliers', { params }),
  getById: (id) => client.get(`/suppliers/${id}`),
  create: (data) => client.post('/suppliers', data),
  update: (id, data) => client.put(`/suppliers/${id}`, data),
  delete: (id) => client.delete(`/suppliers/${id}`),
  toggleMaterialStatus: (supplierId, materialIndex, status) =>
    client.put(`/suppliers/${supplierId}/materials/${materialIndex}/status`, { status }),
  uploadMaterialImage: (supplierId, materialIndex, formData) =>
    client.post(`/suppliers/${supplierId}/materials/${materialIndex}/image`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  uploadDocuments: (supplierId, formData) =>
    client.post(`/suppliers/${supplierId}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  deleteDocument: (supplierId, docId) =>
    client.delete(`/suppliers/${supplierId}/documents/${docId}`),
  previewDocument: (supplierId, docId) =>
    `${API_BASE}/api/suppliers/${supplierId}/documents/${docId}/preview`,
  downloadDocument: (supplierId, docId) =>
    `${API_BASE}/api/suppliers/${supplierId}/documents/${docId}/download`,
};
