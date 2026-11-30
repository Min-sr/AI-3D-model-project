// src/features/users/services/addressApi.ts
import apiClient from '@/services/apiClient';

export interface AddressData {
  receiver_name: string;
  phone: string;
  province: string;
  district: string;
  ward: string;
  detail_address: string;
  is_default: boolean;
}

export const addressApi = {
  getAll: async () => {
    const res = await apiClient.get('/addresses/');
    return res.data;
  },
  create: async (data: AddressData) => {
    const res = await apiClient.post('/addresses/', data);
    return res.data;
  },
  update: async (id: number, data: AddressData) => {
    const res = await apiClient.put(`/addresses/${id}`, data);
    return res.data;
  },
  delete: async (id: number) => {
    await apiClient.delete(`/addresses/${id}`);
  },
};