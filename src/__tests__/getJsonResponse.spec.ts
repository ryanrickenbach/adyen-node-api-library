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

    it("should return empty string when response is null/undefined", async () => {
        (mockResource.request as jest.Mock).mockResolvedValue(null);
        const result = await getJsonResponse(mockResource, { test: "data" });
        expect(result).toBe("");
    });

    it("should return ok as-is for TerminalAPI responses", async () => {
        (mockResource.request as jest.Mock).mockResolvedValue("ok");
        const result = await getJsonResponse(mockResource, { test: "data" });
        expect(result).toBe("ok");
    });

    it("should parse valid JSON string responses", async () => {
        const responseObj = { resultCode: "Authorised", pspReference: "abc123" };
        (mockResource.request as jest.Mock).mockResolvedValue(JSON.stringify(responseObj));
        const result = await getJsonResponse(mockResource, { test: "data" });
        expect(result).toEqual(responseObj);
    });

    it("should return raw response and log warning when JSON parsing fails", async () => {
        const warnSpy = jest.spyOn(console, "warn").mockImplementation();
        (mockResource.request as jest.Mock).mockResolvedValue("not valid json {{{");
        const result = await getJsonResponse(mockResource, { test: "data" });
        expect(result).toBe("not valid json {{{");
        expect(warnSpy).toHaveBeenCalledWith(
            expect.stringContaining("Unexpected error in getJsonResponse:"),
            expect.any(String)
        );
        warnSpy.mockRestore();
    });

    it("should pass through non-string responses directly", async () => {
        const responseObj = { resultCode: "Authorised" };
        (mockResource.request as jest.Mock).mockResolvedValue(responseObj);
        const result = await getJsonResponse(mockResource, { test: "data" });
        expect(result).toEqual(responseObj);
    });

    it("should stringify object request before sending", async () => {
        const requestObj = { merchantAccount: "TestMerchant" };
        (mockResource.request as jest.Mock).mockResolvedValue("{\"resultCode\":\"OK\"}");
        await getJsonResponse(mockResource, requestObj);
        expect(mockResource.request).toHaveBeenCalledWith(
            JSON.stringify(requestObj),
            expect.any(Object)
        );
    });

    it("should pass string request directly without stringifying", async () => {
        const requestStr = "{\"merchantAccount\":\"TestMerchant\"}";
        (mockResource.request as jest.Mock).mockResolvedValue("{\"resultCode\":\"OK\"}");
        await getJsonResponse(mockResource, requestStr);
        expect(mockResource.request).toHaveBeenCalledWith(
            requestStr,
            expect.any(Object)
        );
    });

    it("should pass requestOptions to resource.request", async () => {
        const requestOptions = { idempotencyKey: "key-123", headers: {} };
        (mockResource.request as jest.Mock).mockResolvedValue("{\"resultCode\":\"OK\"}");
        await getJsonResponse(mockResource, "test", requestOptions);
        expect(mockResource.request).toHaveBeenCalledWith("test", requestOptions);
    });
});
