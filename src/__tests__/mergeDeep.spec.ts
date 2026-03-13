import mergeDeep from "../utils/mergeDeep";

describe("mergeDeep", () => {
    describe("non-object inputs (early return branch)", () => {
        it("should return source when target is a primitive", () => {
            const result = mergeDeep("string" as unknown as Record<string, unknown>, { a: 1 });
            expect(result).toEqual({ a: 1 });
        });

        it("should return source when target is null", () => {
            const result = mergeDeep(null as unknown as Record<string, unknown>, { a: 1 });
            expect(result).toEqual({ a: 1 });
        });

        it("should return source when source is a primitive", () => {
            const result = mergeDeep({ a: 1 }, "string" as unknown as Record<string, unknown>);
            expect(result).toBe("string");
        });

        it("should return source when source is null", () => {
            const result = mergeDeep({ a: 1 }, null as unknown as Record<string, unknown>);
            expect(result).toBeNull();
        });

        it("should return source when both are primitives", () => {
            const result = mergeDeep(42 as unknown as Record<string, unknown>, "hello" as unknown as Record<string, unknown>);
            expect(result).toBe("hello");
        });
    });

    describe("object merging", () => {
        it("should merge two flat objects", () => {
            const result = mergeDeep({ a: 1 }, { b: 2 });
            expect(result).toEqual({ a: 1, b: 2 });
        });

        it("should overwrite primitive values from source", () => {
            const result = mergeDeep({ a: 1, b: 2 }, { b: 3 });
            expect(result).toEqual({ a: 1, b: 3 });
        });

        it("should deep merge nested objects", () => {
            const target = { a: { x: 1, y: 2 }, b: 3 };
            const source = { a: { y: 10, z: 20 } };
            const result = mergeDeep(target, source);
            expect(result).toEqual({ a: { x: 1, y: 10, z: 20 }, b: 3 });
        });

        it("should concatenate arrays", () => {
            const result = mergeDeep({ a: [1, 2] }, { a: [3, 4] });
            expect(result).toEqual({ a: [1, 2, 3, 4] });
        });

        it("should handle source with null values overwriting object values", () => {
            const result = mergeDeep({ a: { nested: true } }, { a: null } as unknown as Record<string, unknown>);
            expect(result).toEqual({ a: null });
        });

        it("should handle empty source object", () => {
            const target = { a: 1, b: 2 };
            const result = mergeDeep(target, {});
            expect(result).toEqual({ a: 1, b: 2 });
        });

        it("should handle empty target object", () => {
            const result = mergeDeep({}, { a: 1 });
            expect(result).toEqual({ a: 1 });
        });

        it("should handle deeply nested merges", () => {
            const target = { a: { b: { c: { d: 1 } } } };
            const source = { a: { b: { c: { e: 2 } } } };
            const result = mergeDeep(target, source);
            expect(result).toEqual({ a: { b: { c: { d: 1, e: 2 } } } });
        });

        it("should not mutate the nested source objects", () => {
            const source = { a: { x: 1 } };
            const sourceCopy = JSON.parse(JSON.stringify(source));
            mergeDeep({ a: { y: 2 } }, source);
            expect(source).toEqual(sourceCopy);
        });
    });
});
