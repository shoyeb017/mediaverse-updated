import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readCart, saveCart, addToCart } from '../src/lib/cart.js';
const values = new Map();
globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
globalThis.window = { dispatchEvent() {} };
beforeEach(() => values.clear());
const product = { PRO_ID: 1, PRICE: '12.50', QUANTITY: 5, NAME: 'Test' };
test('repeated additions merge quantities and normalize prices', () => {
  addToCart(product, 1); addToCart(product, 2);
  assert.equal(readCart().length, 1); assert.equal(readCart()[0].quantity, 3); assert.equal(readCart()[0].PRICE, 12.5);
});
test('invalid browser storage recovers to an empty cart', () => {
  values.set('cartItems', '{invalid'); assert.deepEqual(readCart(), []);
  saveCart([{ ...product, quantity: -1 }]); assert.deepEqual(readCart(), []);
});
test('out of stock additions cannot change the cart', () => {
  addToCart(product, 5); assert.throws(() => addToCart(product, 1), /not available/);
  assert.equal(readCart()[0].quantity, 5);
});
