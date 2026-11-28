import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

const api = axios.create({ baseURL: `${API_URL}/api` });

export const getTranscriptions = (params) =>
  api.get('/transcriptions', { params }).then((r) => r.data);

export const getTranscription = (id) =>
  api.get(`/transcriptions/${id}`).then((r) => r.data);

export const createTranscription = (data) =>
  api.post('/transcriptions', data).then((r) => r.data);

export const updateTranscription = (id, data) =>
  api.put(`/transcriptions/${id}`, data).then((r) => r.data);

export const deleteTranscription = (id) => api.delete(`/transcriptions/${id}`);

// Turns an axios error into a readable message from our backend
export function errorMessage(err) {
  return err.response?.data?.message || err.message || 'Something went wrong';
}
