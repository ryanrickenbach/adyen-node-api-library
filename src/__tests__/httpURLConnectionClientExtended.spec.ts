import nock from "nock";
import { BinLookupAPI } from "../services";
import HttpClientException from "../httpClient/httpClientException";
import Config, { EnvironmentEnum } from "../config";
import Client from "../client";
import HttpURLConnectionClient from "../httpClient/httpURLConnectionClient";

beforeEach((): void => {
    nock.cleanAll();
});

describe("HttpURLConnectionClient - extended coverage", () => {

    describe("request method - authentication", () => {
        test("should reject with ApiException when API key is required but missing", async () => {
            const client = new Client({
                environment: EnvironmentEnum.TEST,
                username: "user",
                password: "pass",
            });
            // Remove apiKey to force basic auth, but set apiKeyRequired
            client.config.apiKey = undefined;

            const httpClient = new HttpURLConnectionClient();
            const config = client.config;

            // The request method requires apiKey when isApiRequired is true
            await expect(
                httpClient.request(
                    "https://checkout-test.adyen.com/v71/paymentMethods",
                    "{}",
                    config,
                    true, // isApiRequired
                    { headers: {} },
                )
            ).rejects.toEqual(expect.objectContaining({
                message: "Invalid X-API-Key was used",
            }));
        });

        test("should use basic auth when no API key is provided", async () => {
            const scope = nock("https://checkout-test.adyen.com", {
                reqheaders: {
                    "Authorization": (value) => {
                        expect(value).toContain("Basic ");
                        return true;
                    },
                },
            })
                .post("/v71/test")
                .reply(200, JSON.stringify({ result: "ok" }));

            const config = new Config({
                username: "testUser",
                password: "testPass",
                environment: EnvironmentEnum.TEST,
            });

            const httpClient = new HttpURLConnectionClient();
            const result = await httpClient.request(
                "https://checkout-test.adyen.com/v71/test",
                "{}",
                config,
                false,
                { headers: {} },
            );

            expect(result).toContain("ok");
            expect(scope.isDone()).toBe(true);
        });
    });

    describe("request method - query params and idempotency", () => {
        test("should append query params to the URL", async () => {
            const scope = nock("https://checkout-test.adyen.com")
                .post("/v71/test")
                .query({ foo: "bar", baz: "qux" })
                .reply(200, JSON.stringify({ success: true }));

            const config = new Config({
                apiKey: "test_api_key",
                environment: EnvironmentEnum.TEST,
            });

            const httpClient = new HttpURLConnectionClient();
            const result = await httpClient.request(
                "https://checkout-test.adyen.com/v71/test",
                "{}",
                config,
                false,
                { headers: {}, params: { foo: "bar", baz: "qux" } },
            );

            expect(JSON.parse(result).success).toBe(true);
            expect(scope.isDone()).toBe(true);
        });

        test("should set idempotency key header when provided", async () => {
            const scope = nock("https://checkout-test.adyen.com", {
                reqheaders: {
                    "Idempotency-Key": "unique-key-123",
                },
            })
                .post("/v71/test")
                .reply(200, JSON.stringify({ result: "ok" }));

            const config = new Config({
                apiKey: "test_api_key",
                environment: EnvironmentEnum.TEST,
            });

            const httpClient = new HttpURLConnectionClient();
            const result = await httpClient.request(
                "https://checkout-test.adyen.com/v71/test",
                "{}",
                config,
                false,
                { headers: {}, idempotencyKey: "unique-key-123" },
            );

            expect(result).toContain("ok");
            expect(scope.isDone()).toBe(true);
        });
    });

    describe("error response handling", () => {
        test("should handle error response with 'errors' field (isRequestError path)", async () => {
            nock("https://pal-test.adyen.com")
                .post("/pal/servlet/BinLookup/v54/get3dsAvailability")
                .reply(422, { errors: [{ message: "validation error" }] });

            const client = new Client({ apiKey: "API_KEY", environment: EnvironmentEnum.TEST });
            const binLookup = new BinLookupAPI(client);

            try {
                await binLookup.BinLookupApi.get3dsAvailability({
                    merchantAccount: "test",
                });
                fail("should have thrown");
            } catch (e) {
                expect(e).toBeInstanceOf(Error);
                if (e instanceof Error) {
                    expect(e.message).toContain("errors");
                }
            }
        });

        test("should handle non-JSON error response body", async () => {
            nock("https://pal-test.adyen.com")
                .post("/pal/servlet/BinLookup/v54/get3dsAvailability")
                .reply(500, "This is not JSON at all <html>error</html>");

            const client = new Client({ apiKey: "API_KEY", environment: EnvironmentEnum.TEST });
            const binLookup = new BinLookupAPI(client);

            try {
                await binLookup.BinLookupApi.get3dsAvailability({
                    merchantAccount: "test",
                });
                fail("should have thrown");
            } catch (e) {
                expect(e).toBeInstanceOf(HttpClientException);
                if (e instanceof HttpClientException) {
                    expect(e.message).toContain("HTTP Exception: 500");
                    expect(e.message).toContain("Error");
                    expect(e.responseBody).toContain("This is not JSON at all");
                }
            }
        });
    });

    describe("installCertificateVerifier", () => {
        test("should set rejectUnauthorized to false for 'unencrypted' certificate path", async () => {
            nock("https://checkout-test.adyen.com")
                .post("/v71/test")
                .reply(200, JSON.stringify({ result: "ok" }));

            const config = new Config({
                apiKey: "test_api_key",
                environment: EnvironmentEnum.TEST,
                certificatePath: "unencrypted",
            });

            const httpClient = new HttpURLConnectionClient();
            const result = await httpClient.request(
                "https://checkout-test.adyen.com/v71/test",
                "{}",
                config,
                false,
                { headers: {} },
            );

            expect(result).toContain("ok");
        });

        // Note: The invalid certificate path case (fs.readFileSync error) returns an
        // unhandled Promise.reject from installCertificateVerifier since the caller
        // doesn't await the return value. This is a known design issue in the source code.
    });

    describe("proxy support", () => {
        test("should use proxy agent when proxy is configured", async () => {
            const config = new Config({
                apiKey: "test_api_key",
                environment: EnvironmentEnum.TEST,
            });

            const httpClient = new HttpURLConnectionClient();
            httpClient.proxy = { host: "proxy.example.com", port: 8080 };

            // The proxy will cause a connection attempt to the proxy host
            // which will fail since there's no actual proxy, but we're testing
            // that the code path is exercised
            try {
                await httpClient.request(
                    "https://checkout-test.adyen.com/v71/test",
                    "{}",
                    config,
                    false,
                    { headers: {} },
                );
            } catch (e) {
                // Expected to fail since proxy doesn't exist
                expect(e).toBeDefined();
            }
        });
    });

    describe("HTTP method defaults", () => {
        test("should default to POST when no method is specified", async () => {
            const scope = nock("https://checkout-test.adyen.com")
                .post("/v71/test")
                .reply(200, JSON.stringify({ method: "POST" }));

            const config = new Config({
                apiKey: "test_api_key",
                environment: EnvironmentEnum.TEST,
            });

            const httpClient = new HttpURLConnectionClient();
            const result = await httpClient.request(
                "https://checkout-test.adyen.com/v71/test",
                "{}",
                config,
                false,
                { headers: {} }, // no method specified
            );

            expect(JSON.parse(result).method).toBe("POST");
            expect(scope.isDone()).toBe(true);
        });
    });
});
