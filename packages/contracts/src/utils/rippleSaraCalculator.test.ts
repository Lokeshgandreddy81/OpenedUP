import assert from "node:assert/strict";
import test from "node:test";
import {
  adaptRippleSaraCalculator,
  evaluateRippleCalculatorExpression,
} from "./rippleSaraCalculator.js";

const validSpec = {
  version: "1.0",
  state: { price: 120, discount: 15 },
  ui: {
    type: "SaraCalculator",
    props: {
      title: "Discount calculator",
      summary: "Change the assumptions to see the discount amount.",
      resultLabel: "Discount amount",
      expression: "state.price * state.discount / 100",
      inputs: [
        { id: "price", label: "Price", min: 0, max: 100_000, step: 1 },
        { id: "discount", label: "Discount (%)", min: 0, max: 100, step: 0.5 },
      ],
    },
  },
};

test("adapts a Ripple 1.0 host-catalog calculator and evaluates its initial result", () => {
  const adapted = adaptRippleSaraCalculator(JSON.stringify(validSpec));
  assert.equal(adapted.success, true);
  if (!adapted.success) return;
  assert.equal(adapted.payload.type, "ripple_calculator");
  assert.equal(adapted.payload.assumptions, undefined);
  assert.equal(adapted.payload.inputs[0]?.control, undefined);
  assert.equal(
    evaluateRippleCalculatorExpression(adapted.payload.expression, { price: 120, discount: 15 }),
    18
  );
});

test("adapts bounded planning assumptions and per-input controls", () => {
  const spec = {
    ...validSpec,
    ui: {
      ...validSpec.ui,
      props: {
        ...validSpec.ui.props,
        assumptions: ["Five working days per week", "Capacity stays constant"],
        inputs: validSpec.ui.props.inputs.map((input, index) => ({
          ...input,
          ...(index === 0 ? { control: "slider" } : { control: "number" }),
        })),
      },
    },
  };
  const adapted = adaptRippleSaraCalculator(spec);
  assert.equal(adapted.success, true);
  if (!adapted.success) return;
  assert.deepEqual(adapted.payload.assumptions, [
    "Five working days per week",
    "Capacity stays constant",
  ]);
  assert.equal(adapted.payload.inputs[0]?.control, "slider");
  assert.equal(adapted.payload.inputs[1]?.control, "number");
});

test("preserves the opt-in budget scenario comparison marker", () => {
  const adapted = adaptRippleSaraCalculator({
    ...validSpec,
    ui: {
      ...validSpec.ui,
      props: { ...validSpec.ui.props, scenarioComparison: "budget" },
    },
  });
  assert.equal(adapted.success, true);
  if (adapted.success) assert.equal(adapted.payload.scenarioComparison, "budget");
});

test("rejects invalid planning assumptions and control metadata", () => {
  const withProps = (overrides: Record<string, unknown>) => ({
    ...validSpec,
    ui: {
      ...validSpec.ui,
      props: { ...validSpec.ui.props, ...overrides },
    },
  });
  assert.equal(
    adaptRippleSaraCalculator(withProps({ assumptions: Array(9).fill("Assumption") })).success,
    false
  );
  assert.equal(adaptRippleSaraCalculator(withProps({ assumptions: [""] })).success, false);
  assert.equal(
    adaptRippleSaraCalculator({
      ...validSpec,
      ui: {
        ...validSpec.ui,
        props: {
          ...validSpec.ui.props,
          inputs: validSpec.ui.props.inputs.map((input, index) =>
            index === 0 ? { ...input, control: "toggle" } : input
          ),
        },
      },
    }).success,
    false
  );
});

test("rejects model actions, unknown spec fields, undeclared state, and out-of-range initial values", () => {
  assert.equal(adaptRippleSaraCalculator({ ...validSpec, onEvent: "fetch" }).success, false);
  assert.equal(
    adaptRippleSaraCalculator({ ...validSpec, ui: { ...validSpec.ui, onClick: "navigate" } })
      .success,
    false
  );
  assert.equal(
    adaptRippleSaraCalculator({ ...validSpec, state: { ...validSpec.state, token: 5 } }).success,
    false
  );
  assert.equal(
    adaptRippleSaraCalculator({ ...validSpec, state: { ...validSpec.state, discount: 150 } })
      .success,
    false
  );
});

test("accepts only basic arithmetic and declared numeric state fields", () => {
  assert.equal(evaluateRippleCalculatorExpression("(state.a + 4) * 2", { a: 3 }), 14);
  assert.throws(
    () => evaluateRippleCalculatorExpression("state.missing + 1", { a: 1 }),
    /Unknown calculator input/
  );
  assert.throws(() => evaluateRippleCalculatorExpression("fetch(1)", { a: 1 }), /basic arithmetic/);
  assert.throws(
    () => evaluateRippleCalculatorExpression("state.a / 0", { a: 1 }),
    /divide by zero/
  );
  assert.throws(
    () => evaluateRippleCalculatorExpression("state.a.constructor", { a: 1 }),
    /basic arithmetic/
  );
});
