import { apiClient as api } from './client';
import {
  ICreateOrderResponse,
  IDigitalReceipt,
  IPaymentQrData,
  IQrSessionDetails
} from '../types';

export const qrPaymentApi = {
  generateOrGetQr: async (workRequestId: string, regenerate = false): Promise<{
    success: boolean;
    data: IPaymentQrData;
  }> => {
    const res = await api.post(`/qr-payments/work-requests/${workRequestId}/qr`, { regenerate });
    return res.data;
  },

  getSessionByToken: async (token: string): Promise<{
    success: boolean;
    data: IQrSessionDetails;
  }> => {
    const res = await api.get(`/qr-payments/session/${encodeURIComponent(token)}`);
    return res.data;
  },

  createFullPaymentOrder: async (token: string): Promise<{ success: boolean } & ICreateOrderResponse> => {
    const res = await api.post(`/qr-payments/session/${encodeURIComponent(token)}/create-order`, {});
    return res.data;
  },

  verifyFullPayment: async (payload: {
    token: string;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }): Promise<{
    success: boolean;
    data: {
      status: 'SUCCESS' | 'PROCESSING';
      message?: string;
      receipt?: IDigitalReceipt;
      workRequest?: any;
    };
  }> => {
    const res = await api.post('/qr-payments/verify', payload);
    return res.data;
  },

  sandboxSimulateCheckout: async (payload: {
    token: string;
    orderId: string;
    outcome?: 'SUCCESS' | 'PROCESSING' | 'FAILED';
    vpa?: string;
  }): Promise<{
    success: boolean;
    data: {
      outcome: 'SUCCESS' | 'PROCESSING' | 'FAILED';
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
      error?: string;
    };
  }> => {
    const res = await api.post('/qr-payments/sandbox-checkout', payload);
    return res.data;
  },

  markSessionPaymentFailed: async (token: string, orderId?: string, reason?: string) => {
    const res = await api.post(`/qr-payments/session/${encodeURIComponent(token)}/mark-failed`, {
      orderId,
      reason
    });
    return res.data;
  },

  reconcileStatus: async (token: string): Promise<{
    success: boolean;
    data: {
      status: string;
      receipt?: IDigitalReceipt;
      failureReason?: string;
    };
  }> => {
    const res = await api.get(`/qr-payments/session/${encodeURIComponent(token)}/status`);
    return res.data;
  },

  getVerifiedReceipt: async (workRequestId: string): Promise<{
    success: boolean;
    data: { receipt: IDigitalReceipt };
  }> => {
    const res = await api.get(`/qr-payments/receipt/${workRequestId}`);
    return res.data;
  },

  getPaymentHistory: async (params?: {
    status?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }) => {
    const res = await api.get('/qr-payments/history', { params });
    return res.data;
  }
};
