export function readStoredValue(key, fallback) {
  const value = localStorage.getItem(key);
  return value ? JSON.parse(value) : fallback;
}

function cartKey(user) {
  return user ? `cartItems_${user._id}` : 'cartItems_guest';
}

export function readCart(user) {
  return readStoredValue(cartKey(user), []);
}

// A guest can leave the cart URL to use a list or sign in for Buy Now.
// Keep this tab's active cart separate from older carts on shared browsers.
const guestCheckoutKey = 'guestShoppingCart';

export function rememberGuestCart(items) {
  if (items.length) sessionStorage.setItem(guestCheckoutKey, JSON.stringify(items));
  else sessionStorage.removeItem(guestCheckoutKey);
}

export function guestCheckoutCart() {
  return JSON.parse(sessionStorage.getItem(guestCheckoutKey) || '[]');
}

export function saveCart(user, items) {
  localStorage.setItem(cartKey(user), JSON.stringify(items));
  if (!user && sessionStorage.getItem(guestCheckoutKey)) rememberGuestCart(items);
}

export function cartOnSignIn(user) {
  const account = readCart(user);
  const guest = guestCheckoutCart();
  if (account.length || !guest.length) return account;
  saveCart(user, guest);
  rememberGuestCart([]);
  return guest;
}

export function clearCart(user) {
  localStorage.removeItem(cartKey(user));
  localStorage.removeItem('cartItems');
}
