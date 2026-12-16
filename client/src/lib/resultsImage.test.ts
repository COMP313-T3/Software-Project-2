import { describe, expect, it } from "vitest";
import { IMAGE_DIVISIONS, imageDivisions, paintResultsImage } from "./resultsImage.ts";
import { fakeCanvas, finalResultsFixture } from "../test/finalResultsFixtures.ts";
import type { FinalResults } from "./finalResultsApi.ts";

function manyDivisions(count: number): FinalResults {
  const results = finalResultsFixture();
  const [open] = results.divisions;
  results.divisions = Array.from({ length: count }, (_, index) => ({ ...open, _id: `division-${index}`, name: `Division ${index + 1}` }));
  return results;
}

describe("US-037 the results picture", () => {
  it("shows the competition, its date and gym, and each division's top three with their points", () => {
    const { context, texts, images } = fakeCanvas();
    const logo = {} as CanvasImageSource;
    paintResultsImage(context, finalResultsFixture(), "", logo);
    const drawn = texts.join("");
    expect(texts).toEqual(expect.arrayContaining(["Brian Boulder Open", "Nov 5, 2026 · Brian Test Gym", "Ada Climber", "Ben Sender", "Cara Climber", "Dev Young", "180", "120"]));
    expect(drawn).toContain("FINAL RESULTS");
    expect(drawn).toContain("OPEN");
    expect(drawn).toContain("YOUTH");
    expect(texts).toContain("Top three in each division · Full results on TopSend");
    expect(images).toEqual([logo]);
  });

  it("keeps the standings' order and shared places for the podium", () => {
    const { context, texts } = fakeCanvas();
    paintResultsImage(context, finalResultsFixture(), "", null);
    const ranks = texts.filter(text => /^\d$/.test(text));
    expect(ranks.slice(0, 4)).toEqual(["1", "2", "2", "1"]);
    expect(texts.indexOf("Ben Sender")).toBeLessThan(texts.indexOf("Cara Climber"));
  });

  it("shows only the chosen division, and writes TopSend when the logo couldn't load", () => {
    const { context, texts } = fakeCanvas();
    paintResultsImage(context, finalResultsFixture(), "youth", null);
    expect(texts).toContain("TopSend");
    expect(texts).toContain("Dev Young");
    expect(texts).not.toContain("Ada Climber");
    expect(texts).toContain("Top three in the division · Full results on TopSend");
  });

  it(`fits up to ${IMAGE_DIVISIONS} divisions and says how many more are in the full results`, () => {
    expect(imageDivisions(manyDivisions(8), "").shown).toHaveLength(IMAGE_DIVISIONS);
    expect(imageDivisions(manyDivisions(8), "").hidden).toBe(2);
    const { context, texts } = fakeCanvas();
    paintResultsImage(context, manyDivisions(8), "", null);
    expect(texts).toContain("Showing 6 of 8 divisions · Full results on TopSend");
    expect(texts.join("")).not.toContain("DIVISION 7");
  });

  it("says when nobody competed in a division, and cuts a name that doesn't fit", () => {
    const results = finalResultsFixture();
    results.divisions[1] = { ...results.divisions[1], climberCount: 0, standings: [] };
    results.divisions[0].standings[0].climber = { firstName: "Bartholomew Alexander", lastName: "Montgomery-Wellington the Third" };
    const { context, texts } = fakeCanvas();
    paintResultsImage(context, results, "", null);
    expect(texts).toContain("No Climbers competed");
    expect(texts.some(text => text.startsWith("Bartholomew") && text.endsWith("…"))).toBe(true);
  });
});
