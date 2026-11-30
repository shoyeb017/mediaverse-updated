export function readCart() {
  try {
    const items = JSON.parse(localStorage.getItem('cartItems') || '[]');
    if (!Array.isArray(items)) return [];
    const merged = new Map();
    for (const item of items) {
      const id = Number(item.PRO_ID), quantity = Number(item.quantity), price = Number(item.PRICE);
      if (!Number.isSafeInteger(id) || !Number.isSafeInteger(quantity) || quantity < 1 || !Number.isFinite(price) || price < 0) continue;
      const previous = merged.get(id);
      merged.set(id, { ...item, PRO_ID: id, PRICE: price, quantity: Math.min(10000, (previous?.quantity || 0) + quantity) });
    }
    return [...merged.values()];
  } catch { return []; }
}
export function saveCart(items) {
  localStorage.setItem('cartItems', JSON.stringify(items));
  window.dispatchEvent(new Event('cart-changed'));
}
export function addToCart(product, quantity) {
  const items = readCart();
  const existing = items.find(item => item.PRO_ID === Number(product.PRO_ID));
  const total = (existing?.quantity || 0) + quantity;
  if (!Number.isSafeInteger(quantity) || quantity < 1 || total > Number(product.QUANTITY)) throw new Error('This quantity is not available.');
  if (existing) existing.quantity = total;
  else items.push({ ...product, PRO_ID: Number(product.PRO_ID), PRICE: Number(product.PRICE), quantity });
  saveCart(items);
}
