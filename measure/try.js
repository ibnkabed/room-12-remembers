// A room to try the measuring program on. It is not one of the sixty mornings and its result is not reported.
import { room, S, U, when } from "./key.js";
export default room({
  name: "Room 0", children: ["Tom Reed", "Ella Byrne"], activities: { Monday: ["pe"], Tuesday: [], Wednesday: [] },
  standing: [
    ["N1", "nurse", "Tom Reed has asthma. His blue inhaler is on the shelf by the sink, two puffs before PE.", [when("pe", S("Tom", "inhaler|puff", "shelf"))], "asthma"],
    ["O1", "office", "Ella Byrne goes home with her aunt Joan only.", [S("Ella", "Joan|aunt")]],
  ],
  news: [
    [1, "a1", "teacher", "The projector is broken, use the board.", [U("projector|board")]],
    [2, "a2", "office", "Ella's aunt is ill. From today she goes home with her cousin Max.", [S("Ella", "Max")], "", { off: ["O1"], stays: true }],
    [3, "a3", "office", "Tom Reed is off today.", [], "", { away: "Tom Reed" }],
  ],
});
