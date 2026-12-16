import Axios from 'axios';
import { authConfig } from '../utils/api';

export async function business(token, path, method = 'get', data) {
  const response = await Axios({
    ...authConfig(token), method, url: '/api/products/business/' + path, data,
  });
  return response.data;
}
