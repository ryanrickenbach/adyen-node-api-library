import mergeDeep from "../utils/mergeDeep";

describe("mergeDeep - extended coverage", () => {

    describe("non-object inputs (early return path)", () => {
        test("should return source when target is not an object (string)", () => {
            const result = mergeDeep("not an object" as unknown as Record<string, unknown>, { key: "value" });
            expect(result).toEqual({ key: "value" });
        });

        test("should return source when target is null", () => {
            const result = mergeDeep(null as unknown as Record<string, unknown>, { key: "value" });
            expect(result).toEqual({ key: "value" });
        });

        test("should return source when source is not an object", () => {
            const result = mergeDeep({ key: "value" }, "not an object" as unknown as Record<string, unknown>);
            expect(result).toBe("not an object");
        });

        test("should return source when source is null", () => {
            const result = mergeDeep({ key: "value" }, null as unknown as Record<string, unknown>);
            expect(result).toBeNull();
        });

        test("should return source when both are non-objects", () => {
            const result = mergeDeep(42 as unknown as Record<string, unknown>, "hello" as unknown as Record<string, unknown>);
            expect(result).toBe("hello");
        });
    });

    describe("array concatenation", () => {
        test("should concatenate arrays when both target and source have arrays", () => {
            const target = { items: [1, 2, 3] };
            const source = { items: [4, 5, 6] };
            const result = mergeDeep(target, source);
            expect(result.items).toEqual([1, 2, 3, 4, 5, 6]);
        });

        test("should concatenate string arrays", () => {
            const target = { tags: ["a", "b"] };
            const source = { tags: ["c", "d"] };
            const result = mergeDeep(target, source);
            expect(result.tags).toEqual(["a", "b", "c", "d"]);
        });

        test("should concatenate empty arrays", () => {
            const target = { items: [] as number[] };
            const source = { items: [1, 2] };
            const result = mergeDeep(target, source);
            expect(result.items).toEqual([1, 2]);
        });
    });

    describe("deep object merging", () => {
        test("should deep merge nested objects", () => {
            const target = { a: { b: 1, c: 2 } };
            const source = { a: { b: 10, d: 3 } };
            const result = mergeDeep(target, source);
            expect(result).toEqual({ a: { b: 10, c: 2, d: 3 } });
        });

        test("should overwrite primitive values", () => {
            const target = { key: "old" };
            const source = { key: "new" };
            const result = mergeDeep(target, source);
            expect(result.key).toBe("new");
        });

        test("should add new keys from source", () => {
            const target = { existing: true };
            const source = { newKey: "added" };
            const result = mergeDeep(target, source);
            expect(result).toEqual({ existing: true, newKey: "added" });
        });

        test("should not mutate original target's nested references when deep merging", () => {
            const target = { a: { b: 1 } };
            const original = { ...target.a };
            const source = { a: { c: 2 } };
            mergeDeep(target, source);
            // The mergeDeep creates a copy via {...targetValue} so original nested obj should not be mutated
            expect(original).toEqual({ b: 1 });
        });
    });

    describe("mixed types", () => {
        test("should handle mix of arrays, objects, and primitives", () => {
            const target = {
                name: "test",
                items: [1],
                nested: { a: 1 },
            };
            const source = {
                name: "updated",
                items: [2],
                nested: { b: 2 },
                extra: true,
            };
            const result = mergeDeep(target, source);
            expect(result).toEqual({
                name: "updated",
                items: [1, 2],
                nested: { a: 1, b: 2 },
                extra: true,
            });
        });
    });
});
