import test from "node:test";
import assert from "node:assert/strict";

function evaluatePassword(password) {
  const minLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const score = [minLength, hasUppercase, hasNumber, hasSpecial].filter(Boolean).length;
  return { minLength, hasUppercase, hasNumber, hasSpecial, score, isStrong: score === 4 };
}

function deriveTodoAlerts(rows) {
  return rows
    .filter((r) => r.missingPod || r.status === "Payment late" || r.status === "Ready to invoice")
    .map((r) => ({ load: r.id, status: r.status }));
}

test("evaluatePassword enforces all 4 rules", () => {
  assert.equal(evaluatePassword("weak").isStrong, false);
  assert.equal(evaluatePassword("Roadbook1!").isStrong, true);
});

test("deriveTodoAlerts surfaces missing POD, late payment, and ready to invoice", () => {
  const alerts = deriveTodoAlerts([
    { id: "L-1", missingPod: true, status: "Needs POD" },
    { id: "L-2", missingPod: false, status: "Paid" },
    { id: "L-3", missingPod: false, status: "Ready to invoice" },
  ]);
  assert.deepEqual(alerts, [
    { load: "L-1", status: "Needs POD" },
    { load: "L-3", status: "Ready to invoice" },
  ]);
});
