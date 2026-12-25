import api from './api';

export const register = (payload) => api.post('/auth/register', payload).then((r) => r.data);
export const verifyOtp = (payload) => api.post('/auth/verify-otp', payload).then((r) => r.data);
export const login = (payload) => api.post('/auth/login', payload).then((r) => r.data);
export const refreshSession = () => api.post('/auth/refresh').then((r) => r.data);
export const forgotPassword = (payload) => api.post('/auth/forgot-password', payload).then((r) => r.data);
export const resetPassword = (payload) => api.post('/auth/reset-password', payload).then((r) => r.data);
export const checkReferralCode = (code) => api.get('/auth/referral-check', { params: { code } }).then((r) => r.data);
