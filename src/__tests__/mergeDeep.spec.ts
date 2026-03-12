import mergeDeep from "../utils/mergeDeep";

describe("mergeDeep", () => {
    it("should return source when target is null", () => {
        const result = mergeDeep(null, { a: 1 });
        expect(result).toEqual({ a: 1 });
    });

    it("should return source when target is undefined", () => {
        const result = mergeDeep(undefined, { a: 1 });
        expect(result).toEqual({ a: 1 });
    });

    it("should return source when target is not an object", () => {
        const result = mergeDeep("string" as unknown as Record<string, unknown>, { a: 1 });
        expect(result).toEqual({ a: 1 });
    });

    it("should return source when source is not an object", () => {
        const result = mergeDeep({ a: 1 }, 42 as unknown as Record<string, unknown>);
        expect(result).toBe(42);
    });

    it("should concatenate arrays when both target and source values are arrays", () => {
        const result = mergeDeep({ a: [1, 2] }, { a: [3, 4] });
        expect(result).toEqual({ a: [1, 2, 3, 4] });
    });

    it("should deeply merge nested objects", () => {
        const result = mergeDeep(
            { a: { b: 1, c: 2 } },
            { a: { d: 3 } }
        );
        expect(result).toEqual({ a: { b: 1, c: 2, d: 3 } });
    });

    it("should override primitive values with source values", () => {
        const result = mergeDeep(
            { a: 1, b: "hello" },
            { a: 2, b: "world" }
        );
        expect(result).toEqual({ a: 2, b: "world" });
    });

    it("should add new keys from source to target", () => {
        const result = mergeDeep({ a: 1 }, { b: 2 });
        expect(result).toEqual({ a: 1, b: 2 });
    });

    it("should handle deeply nested structures", () => {
        const result = mergeDeep(
            { a: { b: { c: 1 } } },
            { a: { b: { d: 2 } } }
        );
        expect(result).toEqual({ a: { b: { c: 1, d: 2 } } });
    });

    it("should override target object with source primitive", () => {
        const result = mergeDeep(
            { a: { nested: true } },
            { a: "replaced" }
        );
        expect(result).toEqual({ a: "replaced" });
    });

    it("should merge target array with source object (array indices become keys)", () => {
        const result = mergeDeep(
            { a: [1, 2] },
            { a: { key: "value" } }
        );
        // Arrays are objects, so mergeDeep treats them as objects and merges keys
        expect(result.a).toHaveProperty("key", "value");
    });

    it("should not mutate the original target deeply", () => {
        const target = { a: { b: 1 } };
        const source = { a: { c: 2 } };
        const result = mergeDeep({ ...target }, source);
        expect(result).toEqual({ a: { b: 1, c: 2 } });
        expect(target.a).toEqual({ b: 1 });
    });

    it("should handle empty source object", () => {
        const result = mergeDeep({ a: 1, b: 2 }, {});
        expect(result).toEqual({ a: 1, b: 2 });
    });

    it("should handle empty target object", () => {
        const result = mergeDeep({}, { a: 1, b: 2 });
        expect(result).toEqual({ a: 1, b: 2 });
    });
});
