import apiClient from '@/services/apiClient';
import type { User } from '@/stores/authStore';

export interface UpdateProfileData {
  fullname?: string;
  phone?: string;
  dob?: string | null;
  gender?: string | null;
}

export interface ChangePasswordData {
  current_password: string;
  new_password: string;
}

export const userApi = {
  updateProfile: async (data: UpdateProfileData): Promise<User> => {
    const response = await apiClient.put('/users/profile', data);
    return response.data;
  },

  changePassword: async (data: ChangePasswordData): Promise<{ message: string; access_token?: string }> => {
    const response = await apiClient.put('/users/change-password', data);
    if (response.data?.access_token) {
      localStorage.setItem('accessToken', response.data.access_token);
    }
    return response.data;
  },
};