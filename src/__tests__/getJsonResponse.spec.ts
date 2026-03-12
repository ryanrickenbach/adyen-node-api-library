import getJsonResponse from "../helpers/getJsonResponse";
import Resource from "../services/resource";

describe("getJsonResponse", () => {
    const mockResource = {
        request: jest.fn(),
    } as unknown as Resource;

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it("should return empty string when response is falsy", async () => {
        (mockResource.request as jest.Mock).mockResolvedValue("");

        const result = await getJsonResponse(mockResource, { test: "data" });
        expect(result).toBe("");
    });

    it("should return empty string when response is null", async () => {
        (mockResource.request as jest.Mock).mockResolvedValue(null);

        const result = await getJsonResponse(mockResource, { test: "data" });
        expect(result).toBe("");
    });

    it("should return 'ok' string as-is for terminal API responses", async () => {
        (mockResource.request as jest.Mock).mockResolvedValue("ok");

        const result = await getJsonResponse(mockResource, { test: "data" });
        expect(result).toBe("ok");
    });

    it("should parse valid JSON response string", async () => {
        (mockResource.request as jest.Mock).mockResolvedValue("{\"status\":\"success\",\"count\":42}");

        const result = await getJsonResponse(mockResource, { test: "data" });
        expect(result).toEqual({ status: "success", count: 42 });
    });

    it("should return raw string when JSON parsing fails", async () => {
        const consoleSpy = jest.spyOn(console, "warn").mockImplementation();
        (mockResource.request as jest.Mock).mockResolvedValue("this is not valid json");

        const result = await getJsonResponse(mockResource, { test: "data" });
        expect(result).toBe("this is not valid json");
        expect(consoleSpy).toHaveBeenCalledWith(
            expect.stringContaining("Unexpected error in getJsonResponse:"),
            expect.any(String),
        );

        consoleSpy.mockRestore();
    });

    it("should return non-string response directly", async () => {
        const responseObject = { already: "parsed" };
        (mockResource.request as jest.Mock).mockResolvedValue(responseObject);

        const result = await getJsonResponse(mockResource, { test: "data" });
        expect(result).toBe(responseObject);
    });

    it("should stringify object request before sending", async () => {
        (mockResource.request as jest.Mock).mockResolvedValue("{\"result\":\"ok\"}");

        await getJsonResponse(mockResource, { foo: "bar" });
        expect(mockResource.request).toHaveBeenCalledWith("{\"foo\":\"bar\"}", {});
    });

    it("should pass string request as-is", async () => {
        (mockResource.request as jest.Mock).mockResolvedValue("{\"result\":\"ok\"}");

        await getJsonResponse(mockResource, "{\"already\":\"stringified\"}");
        expect(mockResource.request).toHaveBeenCalledWith("{\"already\":\"stringified\"}", {});
    });

    it("should forward requestOptions to resource.request", async () => {
        (mockResource.request as jest.Mock).mockResolvedValue("{\"result\":\"ok\"}");

        const requestOptions = { idempotencyKey: "key-123" };
        await getJsonResponse(mockResource, { test: "data" }, requestOptions);
        expect(mockResource.request).toHaveBeenCalledWith("{\"test\":\"data\"}", requestOptions);
    });
});
