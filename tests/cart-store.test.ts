import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { useCartStore } from "../components/providers/cart-store";
import { products } from "../lib/data";

const product = products[0];

beforeEach(() => {
  useCartStore.setState({ items: [], savedItems: [] });
});

for (const quantity of [2, 20]) {
  test(`moving ${quantity} saved units to the cart preserves their subtotal`, () => {
    const { addItem, saveForLater, moveToCart } = useCartStore.getState();
    addItem(product, quantity);
    saveForLater(product.id);
    moveToCart(product.id);

    const { items, savedItems, subtotal } = useCartStore.getState();
    assert.deepEqual(items, [{ product, quantity }]);
    assert.deepEqual(savedItems, []);
    assert.equal(subtotal(), product.price * quantity);
  });
}

for (const [saved, expected] of [[2, 3], [20, 20]]) {
  test(`adding a new unit when ${saved} are saved leaves ${expected} in the cart`, () => {
    const { addItem, saveForLater } = useCartStore.getState();
    addItem(product, saved);
    saveForLater(product.id);
    addItem(product);

    const { items, savedItems } = useCartStore.getState();
    assert.deepEqual(items, [{ product, quantity: expected }]);
    assert.deepEqual(savedItems, []);
  });
}

test("restoring a product already in the cart combines both lines once", () => {
  useCartStore.setState({
    items: [{ product, quantity: 3 }],
    savedItems: [{ product, quantity: 2 }]
  });
  useCartStore.getState().moveToCart(product.id);
  const { items, savedItems } = useCartStore.getState();
  assert.deepEqual(items, [{ product, quantity: 5 }]);
  assert.deepEqual(savedItems, []);
});
