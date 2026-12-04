import test from "node:test";
import assert from "node:assert/strict";
import { buildTradeoffPlottedPoints, findNearestTradeoffPoint } from "./modelTradeoffScatter";

const GEOMETRY = {
  width: 900,
  height: 360,
  margin: { top: 18, right: 28, bottom: 54, left: 62 },
};

test("buildTradeoffPlottedPoints fans tied coordinates within plot boundaries", () => {
  const input = [
    { model: { id: "m1" }, score: 65, cost: 14.8 },
    { model: { id: "m2" }, score: 65, cost: 14.8 },
    { model: { id: "m3" }, score: 60, cost: 1.5 },
  ];
  const maxX = GEOMETRY.width - GEOMETRY.margin.right;
  const xForCost = (cost: number) => (cost > 10 ? maxX : 450);
  const yForScore = (score: number) => (score === 65 ? GEOMETRY.margin.top : 180);

  const plotted = buildTradeoffPlottedPoints(input, xForCost, yForScore, GEOMETRY);
  assert.equal(plotted[0]!.isTied, true);
  assert.equal(plotted[0]!.tiedCount, 2);
  assert.equal(plotted[2]!.isTied, false);
  assert.notEqual(plotted[0]!.visibleX, plotted[1]!.visibleX);
  assert.ok(plotted[0]!.visibleX <= maxX);
  assert.ok(plotted[1]!.visibleX <= maxX);
  assert.ok(plotted[0]!.visibleY >= GEOMETRY.margin.top);
});

test("findNearestTradeoffPoint picks closest dot without neighbor stealing", () => {
  const plotted = [
    {
      model: { id: "early" },
      score: 57,
      cost: 0.05,
      x: 240,
      y: 180,
      visibleX: 240,
      visibleY: 180,
      isTied: false,
      tiedCount: 1,
    },
    {
      model: { id: "later" },
      score: 57,
      cost: 0.07,
      x: 258,
      y: 180,
      visibleX: 258,
      visibleY: 180,
      isTied: false,
      tiedCount: 1,
    },
  ];

  // Cursor right near the earlier-rendered dot selects "early", never stolen by "later"
  assert.equal(findNearestTradeoffPoint(plotted, 241, 181)?.model.id, "early");
  // Cursor shifted toward "later" switches cleanly at the Voronoi boundary
  assert.equal(findNearestTradeoffPoint(plotted, 255, 179)?.model.id, "later");
  // Outside capture radius returns null
  assert.equal(findNearestTradeoffPoint(plotted, 400, 180), null);
});
