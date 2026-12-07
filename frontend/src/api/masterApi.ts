import { apiClient } from './client';
import {
  AnalyticsRangePreset,
  IMasterKpis,
  IMasterPerformanceData,
  IMasterPublicProfile
} from '../types';

export const masterApi = {
  getPerformanceSummary: async (params?: {
    range?: AnalyticsRangePreset;
    startDate?: string;
    endDate?: string;
    workerId?: string;
  }) => {
    const res = await apiClient.get<{
      success: boolean;
      data: {
        filter: { range: AnalyticsRangePreset; startDate: string | null; endDate: string | null };
        kpis: IMasterKpis;
      };
    }>('/masters/performance/summary', { params });
    return res.data;
  },

  getPerformanceAnalytics: async (params?: {
    range?: AnalyticsRangePreset;
    startDate?: string;
    endDate?: string;
    workerId?: string;
    page?: number;
    limit?: number;
  }) => {
    const res = await apiClient.get<{
      success: boolean;
      data: IMasterPerformanceData;
    }>('/masters/performance/analytics', { params });
    return res.data;
  },

  getEligibleMasters: async (params?: {
    district?: string;
    serviceId?: string;
    serviceIds?: string;
    serviceCategories?: string;
    preferredDate1?: string;
    preferredDate2?: string;
    includeUnavailable?: boolean;
    availability?: string;
    search?: string;
    sortBy?: string;
    page?: number;
    limit?: number;
  }) => {
    const res = await apiClient.get<{
      success: boolean;
      data: {
        masters: IMasterPublicProfile[];
        total: number;
        page: number;
        pages: number;
      };
    }>('/masters/eligible', { params });
    return res.data;
  },

  getMasterPublicProfile: async (
    id: string,
    params?: {
      district?: string;
      serviceId?: string;
      serviceIds?: string;
      preferredDate1?: string;
      preferredDate2?: string;
    }
  ) => {
    const res = await apiClient.get<{
      success: boolean;
      data: { master: IMasterPublicProfile };
    }>(`/masters/${id}/public-profile`, { params });
    return res.data;
  },

  compareMasters: async (
    ids: string[],
    params?: { preferredDate1?: string; preferredDate2?: string }
  ) => {
    const res = await apiClient.get<{
      success: boolean;
      data: { masters: IMasterPublicProfile[] };
    }>('/masters/compare', {
      params: {
        ids: ids.join(','),
        ...params
      }
    });
    return res.data;
  }
};
