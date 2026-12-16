export function authConfig(token, headers = {}) {
  return { headers: { ...headers, Authorization: `Bearer ${token}` } };
}

export function getErrorMessage(error) {
  return (error.response && error.response.data.message) || error.message;
}
