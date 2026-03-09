import getJsonResponse from "../helpers/getJsonResponse";
import Resource from "../services/resource";

// Mock the Resource class
const mockRequest = jest.fn();
const mockResource = {
    request: mockRequest,
} as unknown as Resource;

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe("getJsonResponse", () => {

    test("should return empty string when response is falsy (empty/null)", async () => {
        mockRequest.mockResolvedValue("");
        const result = await getJsonResponse(mockResource, { foo: "bar" });
        expect(result).toBe("");
    });

    test("should return empty string when response is undefined", async () => {
        mockRequest.mockResolvedValue(undefined);
        const result = await getJsonResponse(mockResource, { foo: "bar" });
        expect(result).toBe("");
    });

    test("should return non-string response directly (TerminalApiResponse path)", async () => {
        const terminalResponse = { SaleToPOIResponse: { MessageHeader: {} } };
        mockRequest.mockResolvedValue(terminalResponse);
        const result = await getJsonResponse(mockResource, "some request");
        expect(result).toBe(terminalResponse);
    });

    test("should return 'ok' string for TerminalAPI async responses", async () => {
        mockRequest.mockResolvedValue("ok");
        const result = await getJsonResponse(mockResource, { foo: "bar" });
        expect(result).toBe("ok");
    });

    test("should parse valid JSON response string", async () => {
        const responseObj = { status: "success", data: [1, 2, 3] };
        mockRequest.mockResolvedValue(JSON.stringify(responseObj));
        const result = await getJsonResponse(mockResource, { foo: "bar" });
        expect(result).toEqual(responseObj);
    });

    test("should return raw string and warn on invalid JSON response", async () => {
        mockRequest.mockResolvedValue("this is not json");
        const result = await getJsonResponse(mockResource, { foo: "bar" });
        expect(result).toBe("this is not json");
        expect(console.warn).toHaveBeenCalledWith(
            "Unexpected error in getJsonResponse:",
            expect.any(String),
        );
    });

    test("should stringify object request before sending", async () => {
        mockRequest.mockResolvedValue(JSON.stringify({ result: "ok" }));
        await getJsonResponse(mockResource, { merchantAccount: "test" });
        expect(mockRequest).toHaveBeenCalledWith(
            JSON.stringify({ merchantAccount: "test" }),
            expect.any(Object),
        );
    });

    test("should pass string request directly without re-stringifying", async () => {
        mockRequest.mockResolvedValue(JSON.stringify({ result: "ok" }));
        await getJsonResponse(mockResource, "already a string");
        expect(mockRequest).toHaveBeenCalledWith(
            "already a string",
            expect.any(Object),
        );
    });

    test("should pass request options through to resource", async () => {
        mockRequest.mockResolvedValue(JSON.stringify({ result: "ok" }));
        const requestOptions = { method: "GET" as const, headers: { "X-Custom": "value" } };
        await getJsonResponse(mockResource, "test", requestOptions);
        expect(mockRequest).toHaveBeenCalledWith("test", requestOptions);
    });

    test("should use empty object as default request options", async () => {
        mockRequest.mockResolvedValue(JSON.stringify({ result: "ok" }));
        await getJsonResponse(mockResource, "test");
        expect(mockRequest).toHaveBeenCalledWith("test", {});
    });
});
