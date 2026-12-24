import assert from "node:assert/strict";
import { test } from "node:test";
import { products } from "../src/catalog.js";
import { invoice } from "../src/invoice.js";
import { render } from "../src/render.js";
for (const id of Object.keys(products)) {
  for (let quantity = 1; quantity <= 10; quantity++) {
    test(`${quantity} x ${id} has the right subtotal`, () => {
      assert.equal(invoice([{ id, quantity }]).subtotal, products[id].cents * quantity);
    });
  }
}
test("fixed discount never exceeds the subtotal", () => assert.equal(invoice([{ id: "pen", quantity: 1 }], "FIVER").discount, 199));
test("renders totals", () => assert.match(render(invoice([{ id: "book", quantity: 1 }])), /Total \$12\.95/));
