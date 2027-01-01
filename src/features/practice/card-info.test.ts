import { expect, it } from "vitest";
import { getCardInfo } from "./card-info";
it("uses the front face for split names and tolerates missing card data", () => {
  expect(
    getCardInfo(" LAND // Spell", { land: { type: "Land", cost: "", colors: "G" } })?.type,
  ).toBe("Land");
  expect(getCardInfo("Unlisted", {})).toBeUndefined();
});
