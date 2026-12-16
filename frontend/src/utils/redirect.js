export function storeRedirect(search) {
  const path = new URLSearchParams(search).get('redirect');
  if (!path || !/^\/(?!\/)[^\\\s]*$/.test(path)) return '/';
  return path;
}
