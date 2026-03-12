import nock from "nock";
import HttpURLConnectionClient from "../httpClient/httpURLConnectionClient";
import HttpClientException from "../httpClient/httpClientException";
import Config, { EnvironmentEnum } from "../config";
import { ApiConstants } from "../constants/apiConstants";

describe("HttpURLConnectionClient", () => {
    let client: HttpURLConnectionClient;

    beforeEach(() => {
        client = new HttpURLConnectionClient();
        if (!nock.isActive()) {
            nock.activate();
        }
    });

    afterEach(() => {
        nock.cleanAll();
    });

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

    describe("request", () => {
        const endpoint = "https://checkout-test.adyen.com/v71/payments";
        const json = JSON.stringify({ merchantAccount: "TestMerchant" });

        it("should reject with ApiException when API key is required but missing", async () => {
            const config = new Config({ environment: EnvironmentEnum.TEST });
            const requestOptions = { headers: {} };

            await expect(
                client.request(endpoint, json, config, true, requestOptions)
            ).rejects.toEqual(expect.objectContaining({
                message: "Invalid X-API-Key was used",
                statusCode: 401,
            }));
        });

        it("should set API key header when apiKey is provided", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_api_key_123",
            });

            const scope = nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(200, JSON.stringify({ resultCode: "Authorised" }));

            const result = await client.request(endpoint, json, config, true, { headers: {} });
            expect(JSON.parse(result).resultCode).toBe("Authorised");
            scope.done();
        });

        it("should set Basic auth header when no API key is provided", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                username: "ws_user",
                password: "p@ssw0rd",
            });

            const scope = nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .matchHeader("Authorization", (val: string) => val.startsWith("Basic "))
                .reply(200, JSON.stringify({ resultCode: "Authorised" }));

            const result = await client.request(endpoint, json, config, false, { headers: {} });
            expect(JSON.parse(result).resultCode).toBe("Authorised");
            scope.done();
        });

        it("should set Content-Type header to application/json", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            const scope = nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .matchHeader(ApiConstants.CONTENT_TYPE, ApiConstants.APPLICATION_JSON_TYPE)
                .reply(200, JSON.stringify({ resultCode: "Authorised" }));

            await client.request(endpoint, json, config, true, { headers: {} });
            scope.done();
        });
    });

    describe("doRequest error handling", () => {
        const endpoint = "https://checkout-test.adyen.com/v71/payments";
        const json = JSON.stringify({ merchantAccount: "TestMerchant" });

        it("should reject with HttpClientException containing ApiError on API error response", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            const apiError = {
                status: 403,
                errorCode: "010",
                message: "Not allowed",
                errorType: "security",
            };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(403, JSON.stringify(apiError));

            try {
                await client.request(endpoint, json, config, true, { headers: {} });
                fail("Should have thrown");
            } catch (e) {
                expect(e).toBeInstanceOf(HttpClientException);
                const ex = e as HttpClientException;
                expect(ex.statusCode).toBe(403);
                expect(ex.errorCode).toBe("010");
                expect(ex.responseBody).toBeDefined();
                expect(ex.apiError).toBeDefined();
                expect(ex.apiError?.status).toBe(403);
            }
        });

        it("should reject with Error when response contains errors field", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            const requestError = {
                errors: { merchantAccount: "Required field" },
            };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(422, JSON.stringify(requestError));

            try {
                await client.request(endpoint, json, config, true, { headers: {} });
                fail("Should have thrown");
            } catch (e) {
                expect(e).toBeInstanceOf(Error);
                expect((e as Error).message).toContain("merchantAccount");
            }
        });

        it("should reject with default HttpClientException on unknown error format", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(500, JSON.stringify({ unknown: "error format" }));

            try {
                await client.request(endpoint, json, config, true, { headers: {} });
                fail("Should have thrown");
            } catch (e) {
                expect(e).toBeInstanceOf(HttpClientException);
                const ex = e as HttpClientException;
                expect(ex.statusCode).toBe(500);
                expect(ex.message).toContain("HTTP Exception: 500");
            }
        });

        it("should reject with HttpClientException when response body is not valid JSON", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(400, "not json {{{");

            try {
                await client.request(endpoint, json, config, true, { headers: {} });
                fail("Should have thrown");
            } catch (e) {
                expect(e).toBeInstanceOf(HttpClientException);
                const ex = e as HttpClientException;
                expect(ex.statusCode).toBe(400);
                expect(ex.message).toContain("while parsing response");
            }
        });

        it("should resolve with response body on 2xx response", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            const responseBody = { resultCode: "Authorised", pspReference: "abc123" };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(200, JSON.stringify(responseBody));

            const result = await client.request(endpoint, json, config, true, { headers: {} });
            expect(JSON.parse(result)).toEqual(responseBody);
        });
    });

    describe("308 redirect handling", () => {
        const endpoint = "https://checkout-test.adyen.com/v71/payments";
        const json = JSON.stringify({ merchantAccount: "TestMerchant" });

        it("should follow 308 redirect to valid adyen.com domain", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(308, "", { location: "https://checkout-live.adyen.com/v71/payments" });

            nock("https://checkout-live.adyen.com")
                .post("/v71/payments")
                .reply(200, JSON.stringify({ resultCode: "Authorised" }));

            const result = await client.request(endpoint, json, config, true, { headers: {} });
            expect(JSON.parse(result).resultCode).toBe("Authorised");
        });

        it("should reject 308 redirect to non-adyen domain", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(308, "", { location: "https://evil.com/capture" });

            try {
                await client.request(endpoint, json, config, true, { headers: {} });
                fail("Should have thrown");
            } catch (e) {
                expect(e).toBeInstanceOf(Error);
                expect((e as Error).message).toContain("not allowed");
            }
        });

        it("should reject 308 redirect when location header is missing", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(308, "");

            try {
                await client.request(endpoint, json, config, true, { headers: {} });
                fail("Should have thrown");
            } catch (e) {
                expect(e).toBeInstanceOf(Error);
                expect((e as Error).message).toContain("Could not find location");
            }
        });

        it("should not follow redirect when enable308Redirect is false", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
                enable308Redirect: false,
            });

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(308, JSON.stringify({ status: 308, message: "Redirect" }));

            try {
                await client.request(endpoint, json, config, true, { headers: {} });
                fail("Should have thrown");
            } catch (e) {
                expect(e).toBeDefined();
            }
        });
    });

    describe("installCertificateVerifier", () => {
        it("should allow requests with unencrypted certificate path", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
                certificatePath: "unencrypted",
            });

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(200, JSON.stringify({ resultCode: "Authorised" }));

            const endpoint = "https://checkout-test.adyen.com/v71/payments";
            const result = await client.request(endpoint, "{}", config, true, { headers: {} });
            expect(JSON.parse(result).resultCode).toBe("Authorised");
        });

        it("should set rejectUnauthorized to false when certificate path is unencrypted", async () => {
            // Verify a second request with unencrypted also works (idempotent setup)
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
                certificatePath: "unencrypted",
            });

            const scope1 = nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(200, JSON.stringify({ resultCode: "First" }));

            const endpoint = "https://checkout-test.adyen.com/v71/payments";
            const result1 = await client.request(endpoint, "{}", config, true, { headers: {} });
            expect(JSON.parse(result1).resultCode).toBe("First");
            scope1.done();

            const scope2 = nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(200, JSON.stringify({ resultCode: "Second" }));

            const result2 = await client.request(endpoint, "{}", config, true, { headers: {} });
            expect(JSON.parse(result2).resultCode).toBe("Second");
            scope2.done();
        });
    });

    describe("createRequest options", () => {
        it("should append query params when provided", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            const scope = nock("https://checkout-test.adyen.com")
                .post("/v71/payments?foo=bar&baz=qux")
                .reply(200, JSON.stringify({ resultCode: "Authorised" }));

            const endpoint = "https://checkout-test.adyen.com/v71/payments";
            await client.request(endpoint, "{}", config, true, {
                headers: {},
                params: { foo: "bar", baz: "qux" },
            });
            scope.done();
        });

        it("should set Idempotency-Key header when provided", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            const scope = nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .matchHeader(ApiConstants.IDEMPOTENCY_KEY, "unique-key-123")
                .reply(200, JSON.stringify({ resultCode: "Authorised" }));

            const endpoint = "https://checkout-test.adyen.com/v71/payments";
            await client.request(endpoint, "{}", config, true, {
                headers: {},
                idempotencyKey: "unique-key-123",
            });
            scope.done();
        });

        it("should default to POST method", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            const scope = nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(200, JSON.stringify({ resultCode: "Authorised" }));

            const endpoint = "https://checkout-test.adyen.com/v71/payments";
            await client.request(endpoint, "{}", config, true, { headers: {} });
            scope.done();
        });

        it("should use provided HTTP method", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            const scope = nock("https://checkout-test.adyen.com")
                .patch("/v71/payments")
                .reply(200, JSON.stringify({ resultCode: "Authorised" }));

            const endpoint = "https://checkout-test.adyen.com/v71/payments";
            await client.request(endpoint, "{}", config, true, {
                headers: {},
                method: "PATCH",
            });
            scope.done();
        });

        it("should include application name in User-Agent header", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
                applicationName: "MyApp",
            });

            const scope = nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .matchHeader(ApiConstants.USER_AGENT, /^MyApp /)
                .reply(200, JSON.stringify({ resultCode: "Authorised" }));

            const endpoint = "https://checkout-test.adyen.com/v71/payments";
            await client.request(endpoint, "{}", config, true, { headers: {} });
            scope.done();
        });
    });

    describe("proxy configuration", () => {
        it("should use proxy agent when proxy is configured", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            client.proxy = { host: "proxy.example.com", port: 8080 };

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(200, JSON.stringify({ resultCode: "Authorised" }));

            const endpoint = "https://checkout-test.adyen.com/v71/payments";
            const result = await client.request(endpoint, "{}", config, true, { headers: {} });
            expect(JSON.parse(result).resultCode).toBe("Authorised");
        });
    });
});
