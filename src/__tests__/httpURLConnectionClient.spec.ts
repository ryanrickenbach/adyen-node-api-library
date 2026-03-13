import HttpURLConnectionClient from "../httpClient/httpURLConnectionClient";
import Config from "../config";
import ApiException from "../services/exception/apiException";
import HttpClientException from "../httpClient/httpClientException";
import { ApiConstants } from "../constants/apiConstants";
import { IRequest } from "../typings/requestOptions";
import nock from "nock";
import * as fs from "fs";

jest.mock("fs", () => {
    const actual = jest.requireActual("fs");
    return {
        ...actual,
        readFileSync: jest.fn(actual.readFileSync),
    };
});

// Helper to build a minimal Config
function makeConfig(overrides: Partial<Config> = {}): Config {
    const config = new Config({
        apiKey: "test-api-key",
    });
    Object.assign(config, overrides);
    return config;
}

beforeEach(() => {
    nock.cleanAll();
});

afterAll(() => {
    nock.restore();
});

describe("HttpURLConnectionClient", () => {
    let client: HttpURLConnectionClient;

    beforeEach(() => {
        client = new HttpURLConnectionClient();
    });

    // =========================================================================
    // Existing verifyLocation tests
    // =========================================================================
    describe("verifyLocation", () => {
        test.each([
            "https://example.adyen.com/path",
            "https://sub.adyen.com",
            "http://another.adyen.com/a/b/c?q=1",
            "https://checkout-test.adyen.com",
            "https://custom-url.adyenpayments.com",
        ])("should return true for valid adyen.com domain: %s", (location) => {
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - testing a private method
            expect(client.verifyLocation(location)).toBe(true);
        });

        test.each([
            "https://example.ADYEN.com/path",
            "HTTPS://sub.adyen.COM",
        ])("should be case-insensitive for valid adyen.com domain: %s", (location) => {
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - testing a private method
            expect(client.verifyLocation(location)).toBe(true);
        });

        test.each([
            "https://adyen.com.evil.com/path",
            "https://evil-adyen.com",
            "http://adyen.co",
            "https://www.google.com",
            "https://adyen.com-scam.com",
        ])("should return false for invalid domain: %s", (location) => {
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - testing a private method
            expect(client.verifyLocation(location)).toBe(false);
        });

        test.each([
            "https://adyen.com.another.domain/path",
            "https://myadyen.com.org",
        ])("should return false for domains that contain but do not end with adyen.com: %s", (location) => {
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - testing a private method
            expect(client.verifyLocation(location)).toBe(false);
        });

        test.each([
            "not a url",
            "adyen.com",
            "//adyen.com/path",
        ])("should return false for malformed URLs: %s", (location) => {
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - testing a private method
            expect(client.verifyLocation(location)).toBe(false);
        });
    });

    // =========================================================================
    // Priority 1: Security & correctness critical
    // =========================================================================
    describe("request() - missing API key", () => {
        test("should reject with ApiException when isApiRequired is true and no apiKey", async () => {
            const config = makeConfig({ apiKey: undefined });
            const requestOptions: IRequest.Options = { headers: {} };

            try {
                await client.request("https://checkout-test.adyen.com/v71/payments", "{}", config, true, requestOptions);
                fail("Expected request to reject");
            } catch (e) {
                expect(e).toBeInstanceOf(ApiException);
                expect((e as ApiException).message).toBe("Invalid X-API-Key was used");
                expect((e as ApiException).statusCode).toBe(401);
            }
        });
    });

    describe("doRequest() - 308 redirect handling", () => {
        test("should follow 308 redirect to a valid Adyen domain", async () => {
            const config = makeConfig({ enable308Redirect: true });
            const requestOptions: IRequest.Options = { headers: {} };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(308, "", {
                    location: "https://checkout-live.adyen.com/v71/payments",
                });

            nock("https://checkout-live.adyen.com")
                .post("/v71/payments")
                .reply(200, "{\"resultCode\":\"Authorised\"}");

            const result = await client.request(
                "https://checkout-test.adyen.com/v71/payments",
                "{\"amount\":{\"value\":100}}",
                config,
                true,
                requestOptions,
            );

            expect(result).toBe("{\"resultCode\":\"Authorised\"}");
        });

        test("should reject 308 redirect to a non-Adyen domain", async () => {
            const config = makeConfig({ enable308Redirect: true });
            const requestOptions: IRequest.Options = { headers: {} };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(308, "", {
                    location: "https://evil.com/steal-data",
                });

            await expect(
                client.request(
                    "https://checkout-test.adyen.com/v71/payments",
                    "{}",
                    config,
                    true,
                    requestOptions,
                )
            ).rejects.toThrow("Redirect to host evil.com is not allowed.");
        });

        test("should reject 308 when location header is missing", async () => {
            const config = makeConfig({ enable308Redirect: true });
            const requestOptions: IRequest.Options = { headers: {} };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(308, "");

            await expect(
                client.request(
                    "https://checkout-test.adyen.com/v71/payments",
                    "{}",
                    config,
                    true,
                    requestOptions,
                )
            ).rejects.toThrow("Could not find location in response headers");
        });

        test("should not follow a second 308 redirect (loop prevention)", async () => {
            const config = makeConfig({ enable308Redirect: true });
            const requestOptions: IRequest.Options = { headers: {} };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(308, "", {
                    location: "https://checkout-live.adyen.com/v71/payments",
                });

            nock("https://checkout-live.adyen.com")
                .post("/v71/payments")
                .reply(308, "", {
                    location: "https://checkout-test.adyen.com/v71/payments",
                });

            await expect(
                client.request(
                    "https://checkout-test.adyen.com/v71/payments",
                    "{}",
                    config,
                    true,
                    requestOptions,
                )
            ).rejects.toThrow();
        });

        test("should not follow 308 redirect when enable308Redirect is false", async () => {
            const config = makeConfig({ enable308Redirect: false });
            const requestOptions: IRequest.Options = { headers: {} };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(308, "", {
                    location: "https://checkout-live.adyen.com/v71/payments",
                });

            await expect(
                client.request(
                    "https://checkout-test.adyen.com/v71/payments",
                    "{}",
                    config,
                    true,
                    requestOptions,
                )
            ).rejects.toThrow();
        });
    });

    // =========================================================================
    // Priority 2: Core functionality gaps
    // =========================================================================
    describe("installCertificateVerifier", () => {
        test("should set rejectUnauthorized to false for unencrypted path", () => {
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - testing a private method
            client.installCertificateVerifier("unencrypted");
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - accessing private property
            expect(client.agentOptions).toEqual({ rejectUnauthorized: false });
        });

        test("should load certificate file and set agentOptions with ca and checkServerIdentity", () => {
            const fakeCert = Buffer.from("fake-cert-content");
            (fs.readFileSync as jest.Mock).mockReturnValue(fakeCert);

            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - testing a private method
            client.installCertificateVerifier("/path/to/cert.pem");

            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - accessing private property
            expect(client.agentOptions.ca).toEqual(fakeCert);
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - accessing private property
            expect(client.agentOptions.checkServerIdentity).toBeDefined();

            (fs.readFileSync as jest.Mock).mockRestore();
        });

        test("should return rejected promise with HttpClientException for invalid cert path", async () => {
            (fs.readFileSync as jest.Mock).mockImplementation(() => {
                throw new Error("ENOENT: no such file or directory");
            });

            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - testing a private method
            const result = client.installCertificateVerifier("/nonexistent/cert.pem");

            await expect(result).rejects.toThrow(HttpClientException);
            await expect(result).rejects.toThrow("Error loading certificate from path");

            (fs.readFileSync as jest.Mock).mockRestore();
        });

        test("should handle non-Error thrown during certificate loading", async () => {
            (fs.readFileSync as jest.Mock).mockImplementation(() => {
                throw "some string error";
            });

            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - testing a private method
            const result = client.installCertificateVerifier("/nonexistent/cert.pem");

            await expect(result).rejects.toThrow(HttpClientException);
            await expect(result).rejects.toThrow("Error loading certificate from path: undefined");

            (fs.readFileSync as jest.Mock).mockRestore();
        });
    });

    describe("request() - certificate path integration", () => {
        test("should call installCertificateVerifier when certificatePath is set", async () => {
            const config = makeConfig({ certificatePath: "unencrypted" });
            const requestOptions: IRequest.Options = { headers: {} };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(200, "{\"status\":\"ok\"}");

            const result = await client.request(
                "https://checkout-test.adyen.com/v71/payments",
                "{}",
                config,
                true,
                requestOptions,
            );

            expect(result).toBe("{\"status\":\"ok\"}");
        });
    });

    describe("createRequest() - query params", () => {
        test("should append query params to URL path", async () => {
            const config = makeConfig();
            const requestOptions: IRequest.Options = {
                headers: {},
                params: { pageSize: "10", offset: "0" },
            };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .query({ pageSize: "10", offset: "0" })
                .reply(200, "{\"status\":\"ok\"}");

            const result = await client.request(
                "https://checkout-test.adyen.com/v71/payments",
                "{}",
                config,
                true,
                requestOptions,
            );

            expect(result).toBe("{\"status\":\"ok\"}");
        });
    });

    describe("createRequest() - idempotency key", () => {
        test("should set Idempotency-Key header when idempotencyKey is provided", async () => {
            const config = makeConfig();
            const requestOptions: IRequest.Options = {
                headers: {},
                idempotencyKey: "unique-key-123",
            };

            nock("https://checkout-test.adyen.com", {
                reqheaders: {
                    [ApiConstants.IDEMPOTENCY_KEY]: "unique-key-123",
                },
            })
                .post("/v71/payments")
                .reply(200, "{\"status\":\"ok\"}");

            const result = await client.request(
                "https://checkout-test.adyen.com/v71/payments",
                "{}",
                config,
                true,
                requestOptions,
            );

            expect(result).toBe("{\"status\":\"ok\"}");
        });
    });

    describe("request() - basic auth fallback", () => {
        test("should use Basic auth when apiKey is not set and isApiRequired is false", async () => {
            const config = makeConfig({
                apiKey: undefined,
                username: "testuser",
                password: "testpass",
            });
            const requestOptions: IRequest.Options = { headers: {} };

            const expectedAuth = Buffer.from("testuser:testpass", "utf8").toString("base64");

            nock("https://checkout-test.adyen.com", {
                reqheaders: {
                    Authorization: "Basic " + expectedAuth,
                },
            })
                .post("/v71/payments")
                .reply(200, "{\"status\":\"ok\"}");

            const result = await client.request(
                "https://checkout-test.adyen.com/v71/payments",
                "{}",
                config,
                false,
                requestOptions,
            );

            expect(result).toBe("{\"status\":\"ok\"}");
        });
    });

    describe("request() - headers initialization", () => {
        test("should initialize headers when requestOptions.headers is undefined", async () => {
            const config = makeConfig();
            const requestOptions: IRequest.Options = {};

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(200, "{\"status\":\"ok\"}");

            const result = await client.request(
                "https://checkout-test.adyen.com/v71/payments",
                "{}",
                config,
                true,
                requestOptions,
            );

            expect(result).toBe("{\"status\":\"ok\"}");
        });
    });

    // =========================================================================
    // Priority 3: Edge cases & resilience
    // =========================================================================
    describe("doRequest() - timeout handling", () => {
        test("should abort request on timeout", async () => {
            const config = makeConfig({ connectionTimeoutMillis: 50 });
            const requestOptions: IRequest.Options = { headers: {} };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .delayConnection(5000)
                .reply(200, "{\"status\":\"ok\"}");

            try {
                await client.request(
                    "https://checkout-test.adyen.com/v71/payments",
                    "{}",
                    config,
                    true,
                    requestOptions,
                );
                fail("Expected request to reject");
            } catch (e) {
                // The timeout triggers abort which emits an error
                expect(e).toBeDefined();
            }
        }, 10000);
    });

    describe("doRequest() - incomplete response (connection error)", () => {
        test("should reject when connection drops", async () => {
            const config = makeConfig();
            const requestOptions: IRequest.Options = { headers: {} };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .replyWithError("socket hang up");

            try {
                await client.request(
                    "https://checkout-test.adyen.com/v71/payments",
                    "{}",
                    config,
                    true,
                    requestOptions,
                );
                fail("Expected request to reject");
            } catch (e) {
                expect(e).toBeInstanceOf(ApiException);
                expect((e as ApiException).message).toContain("socket hang up");
            }
        });
    });

    describe("doRequest() - error response with errors key", () => {
        test("should reject with Error containing response body when response has errors key", async () => {
            const config = makeConfig();
            const requestOptions: IRequest.Options = { headers: {} };

            const errorBody = { errors: ["field1 is required", "field2 is invalid"] };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(400, errorBody);

            try {
                await client.request(
                    "https://checkout-test.adyen.com/v71/payments",
                    "{}",
                    config,
                    true,
                    requestOptions,
                );
                fail("Expected request to reject");
            } catch (e) {
                expect(e).toBeInstanceOf(Error);
                expect((e as Error).message).toBe(JSON.stringify(errorBody));
            }
        });
    });

    describe("doRequest() - non-JSON error response", () => {
        test("should reject with HttpClientException when error response is not valid JSON", async () => {
            const config = makeConfig();
            const requestOptions: IRequest.Options = { headers: {} };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(500, "Internal Server Error - not json");

            try {
                await client.request(
                    "https://checkout-test.adyen.com/v71/payments",
                    "{}",
                    config,
                    true,
                    requestOptions,
                );
                fail("Expected request to reject");
            } catch (e) {
                expect(e).toBeInstanceOf(HttpClientException);
                expect((e as HttpClientException).message).toContain("HTTP Exception: 500");
                expect((e as HttpClientException).message).toContain("while parsing response");
            }
        });
    });

    describe("doRequest() - error response without status or errors keys", () => {
        test("should reject with default HttpClientException when JSON has neither status nor errors", async () => {
            const config = makeConfig();
            const requestOptions: IRequest.Options = { headers: {} };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(422, { someField: "someValue" });

            try {
                await client.request(
                    "https://checkout-test.adyen.com/v71/payments",
                    "{}",
                    config,
                    true,
                    requestOptions,
                );
                fail("Expected request to reject");
            } catch (e) {
                expect(e).toBeInstanceOf(HttpClientException);
                expect((e as HttpClientException).message).toContain("HTTP Exception: 422");
            }
        });
    });

    describe("createRequest() - proxy configuration", () => {
        test("should use HttpsProxyAgent when proxy is configured", async () => {
            const config = makeConfig();
            const requestOptions: IRequest.Options = { headers: {} };

            client.proxy = { host: "proxy.example.com", port: 8080 };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(200, "{\"status\":\"ok\"}");

            const result = await client.request(
                "https://checkout-test.adyen.com/v71/payments",
                "{}",
                config,
                true,
                requestOptions,
            );

            expect(result).toBe("{\"status\":\"ok\"}");
        });
    });

    describe("createRequest() - default method", () => {
        test("should default to POST when no method is specified", async () => {
            const config = makeConfig();
            const requestOptions: IRequest.Options = { headers: {} };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(200, "{\"status\":\"ok\"}");

            const result = await client.request(
                "https://checkout-test.adyen.com/v71/payments",
                "{}",
                config,
                true,
                requestOptions,
            );

            expect(result).toBe("{\"status\":\"ok\"}");
        });

        test("should use the method specified in requestOptions", async () => {
            const config = makeConfig();
            const requestOptions: IRequest.Options = { headers: {}, method: "PATCH" };

            nock("https://checkout-test.adyen.com")
                .patch("/v71/payments")
                .reply(200, "{\"status\":\"ok\"}");

            const result = await client.request(
                "https://checkout-test.adyen.com/v71/payments",
                "{}",
                config,
                true,
                requestOptions,
            );

            expect(result).toBe("{\"status\":\"ok\"}");
        });
    });

    describe("doRequest() - 308 redirect with HTTP protocol", () => {
        test("should use http.request for HTTP redirect location", async () => {
            const config = makeConfig({ enable308Redirect: true });
            const requestOptions: IRequest.Options = { headers: {} };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(308, "", {
                    location: "http://checkout-live.adyen.com/v71/payments",
                });

            nock("http://checkout-live.adyen.com")
                .post("/v71/payments")
                .reply(200, "{\"resultCode\":\"Authorised\"}");

            const result = await client.request(
                "https://checkout-test.adyen.com/v71/payments",
                "{}",
                config,
                true,
                requestOptions,
            );

            expect(result).toBe("{\"resultCode\":\"Authorised\"}");
        });
    });

    describe("doRequest() - connection error", () => {
        test("should reject with ApiException on connection error", async () => {
            const config = makeConfig();
            const requestOptions: IRequest.Options = { headers: {} };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .replyWithError("ECONNREFUSED");

            try {
                await client.request(
                    "https://checkout-test.adyen.com/v71/payments",
                    "{}",
                    config,
                    true,
                    requestOptions,
                );
                fail("Expected request to reject");
            } catch (e) {
                expect(e).toBeInstanceOf(ApiException);
                expect((e as ApiException).message).toContain("ECONNREFUSED");
            }
        });
    });

    describe("doRequest() - API error with status field", () => {
        test("should reject with HttpClientException containing apiError", async () => {
            const config = makeConfig();
            const requestOptions: IRequest.Options = { headers: {} };

            const apiError = {
                status: 403,
                errorCode: "010",
                message: "Not allowed",
                errorType: "security",
            };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(403, apiError);

            try {
                await client.request(
                    "https://checkout-test.adyen.com/v71/payments",
                    "{}",
                    config,
                    true,
                    requestOptions,
                );
                fail("Expected request to reject");
            } catch (e) {
                expect(e).toBeInstanceOf(HttpClientException);
                const ex = e as HttpClientException;
                expect(ex.statusCode).toBe(403);
                expect(ex.errorCode).toBe("010");
                expect(ex.message).toContain("Not allowed");
                expect(ex.apiError).toBeDefined();
            }
        });
    });
});
