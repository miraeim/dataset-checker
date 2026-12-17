import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { validateConservationAreasCsv } from "../src/domain/validator";

describe("validateConservationAreasCsv", () => {
  it("detects all expected errors and warnings in conservation-area-sample.csv", () => {
    const samplePath = path.join(__dirname, "../sample-data/conservation-area-sample.csv");
    const csv = fs.readFileSync(samplePath, "utf-8");

    const result = validateConservationAreasCsv(csv);

    expect(result.failed).toBe(false);
    expect(result.summary).toEqual({
      totalRows: 12,
      validRows: 3, 
      errorCount: 10,
      warningCount: 1, 
    });

    // unknown column warning on row 1
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        row: 1,
        field: "ward",
        severity: "warning",
        type: "unknown-column",
      })
    );

    // look for specific row errors
    expect(result.issues).toContainEqual(
      expect.objectContaining({ row: 4, field: "geometry", type: "outside-bounding-box" })
    );
    expect(result.issues).toContainEqual(
      expect.objectContaining({ row: 5, field: "reference", type: "required" })
    );
    expect(result.issues).toContainEqual(
      expect.objectContaining({ row: 6, field: "reference", type: "duplicate" })
    );
    expect(result.issues).toContainEqual(
      expect.objectContaining({ row: 7, field: "geometry", type: "invalid-wkt" })
    );
    expect(result.issues).toContainEqual(
      expect.objectContaining({ row: 8, field: "start-date", type: "invalid-date" })
    );
    expect(result.issues).toContainEqual(
      expect.objectContaining({ row: 9, field: "start-date", type: "invalid-date" })
    );
    expect(result.issues).toContainEqual(
      expect.objectContaining({ row: 10, field: "end-date", type: "end-date-before-start-date" })
    );
    expect(result.issues).toContainEqual(
      expect.objectContaining({ row: 11, field: "documentation-url", type: "invalid-url" })
    );
    expect(result.issues).toContainEqual(
      expect.objectContaining({ row: 12, field: "name", type: "required" })
    );
    expect(result.issues).toContainEqual(
      expect.objectContaining({ row: 12, field: "organisation", type: "invalid-format" })
    );
  });

  it("fails the whole file when a required column is missing", () => {
    const csv = `reference,name,organisation
CA01,Market Square,local-authority:DEMO`;

    const result = validateConservationAreasCsv(csv);

    expect(result.failed).toBe(true);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        row: 1,
        field: "geometry",
        severity: "error",
        type: "missing-required-column",
      })
    );
  });

  it("accepts a CSV that starts with a byte order mark", () => {
    const csv =
  "\uFEFF" +
  '"reference",name,organisation,geometry\n' +
  'CA01,Market Square,local-authority:DEMO,"POLYGON((-1.10 52.60,-1.09 52.60,-1.09 52.61,-1.10 52.61,-1.10 52.60))"\n';

    const result = validateConservationAreasCsv(csv);

    expect(result.failed).toBe(false);
  });
});
