import nock from "nock";
import HttpURLConnectionClient from "../httpClient/httpURLConnectionClient";
import Config, { EnvironmentEnum } from "../config";
import { IRequest } from "../typings/requestOptions";
import HttpClientException from "../httpClient/httpClientException";
import ApiException from "../services/exception/apiException";

describe("HttpURLConnectionClient", () => {
    let client: HttpURLConnectionClient;

    beforeEach(() => {
        client = new HttpURLConnectionClient();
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
        beforeEach(() => {
            nock.cleanAll();
        });

        test("should reject with ApiException when API key is required but missing", async () => {
            const config = new Config({ environment: EnvironmentEnum.TEST });
            const requestOptions: IRequest.Options = {};

            try {
                await client.request("https://checkout-test.adyen.com/v71/payments", "{}", config, true, requestOptions);
                fail("Expected request to reject");
            } catch (e) {
                expect(e).toBeInstanceOf(ApiException);
                expect((e as ApiException).message).toContain("Invalid X-API-Key was used");
            }
        });

        test("should use basic auth when API key is not provided", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                username: "testUser",
                password: "testPass",
            });

            const scope = nock("https://checkout-test.adyen.com", {
                reqheaders: {
                    "Authorization": (val) => val.startsWith("Basic "),
                },
            })
                .post("/v71/payments")
                .reply(200, "{\"status\":\"ok\"}");

            const requestOptions: IRequest.Options = {};
            const response = await client.request(
                "https://checkout-test.adyen.com/v71/payments", "{}", config, false, requestOptions
            );

            expect(response).toEqual("{\"status\":\"ok\"}");
            expect(scope.isDone()).toBe(true);
        });

        test("should use API key header when provided", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_api_key_123",
            });

            const scope = nock("https://checkout-test.adyen.com", {
                reqheaders: {
                    "X-API-Key": "test_api_key_123",
                },
            })
                .post("/v71/payments")
                .reply(200, "{\"status\":\"ok\"}");

            const requestOptions: IRequest.Options = {};
            const response = await client.request(
                "https://checkout-test.adyen.com/v71/payments", "{}", config, true, requestOptions
            );

            expect(response).toEqual("{\"status\":\"ok\"}");
            expect(scope.isDone()).toBe(true);
        });
    });

    describe("installCertificateVerifier", () => {
        test("should set rejectUnauthorized to false for 'unencrypted' cert path", () => {
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - accessing private method
            client.installCertificateVerifier("unencrypted");

            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - accessing private field
            expect(client.agentOptions).toEqual({ rejectUnauthorized: false });
        });

        test("should reject with HttpClientException for invalid certificate path", () => {
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - accessing private method
            const result = client.installCertificateVerifier("/nonexistent/path/cert.pem");

            expect(result).toBeInstanceOf(Promise);
            return expect(result).rejects.toBeInstanceOf(HttpClientException);
        });
    });

    describe("doRequest error handling", () => {
        beforeEach(() => {
            nock.cleanAll();
        });

        test("should throw HttpClientException with API error details for structured error responses", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(422, {
                    status: 422,
                    errorCode: "130",
                    message: "Reference Missing",
                    errorType: "validation",
                });

            const requestOptions: IRequest.Options = {};
            try {
                await client.request(
                    "https://checkout-test.adyen.com/v71/payments", "{}", config, true, requestOptions
                );
                fail("Expected request to throw");
            } catch (e) {
                expect(e).toBeInstanceOf(HttpClientException);
                if (e instanceof HttpClientException) {
                    expect(e.statusCode).toBe(422);
                    expect(e.message).toContain("Reference Missing");
                }
            }
        });

        test("should handle 'errors' key in response body (request errors)", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            const errorBody = { errors: [{ code: "invalid", message: "bad field" }] };
            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(400, errorBody);

            const requestOptions: IRequest.Options = {};
            try {
                await client.request(
                    "https://checkout-test.adyen.com/v71/payments", "{}", config, true, requestOptions
                );
                fail("Expected request to throw");
            } catch (e) {
                expect(e).toBeInstanceOf(Error);
                expect((e as Error).message).toContain("errors");
            }
        });

        test("should handle unparseable JSON error response", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(500, "this is not json");

            const requestOptions: IRequest.Options = {};
            try {
                await client.request(
                    "https://checkout-test.adyen.com/v71/payments", "{}", config, true, requestOptions
                );
                fail("Expected request to throw");
            } catch (e) {
                expect(e).toBeInstanceOf(HttpClientException);
                if (e instanceof HttpClientException) {
                    expect(e.statusCode).toBe(500);
                    expect(e.message).toContain("Error");
                    expect(e.message).toContain("while parsing");
                }
            }
        });
    });

    describe("308 redirect handling", () => {
        beforeEach(() => {
            nock.cleanAll();
        });

        test("should follow 308 redirect to valid Adyen domain", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(308, "", { Location: "https://checkout-live.adyen.com/v71/payments" });

            nock("https://checkout-live.adyen.com")
                .post("/v71/payments")
                .reply(200, "{\"result\":\"success\"}");

            const requestOptions: IRequest.Options = {};
            const response = await client.request(
                "https://checkout-test.adyen.com/v71/payments", "{}", config, true, requestOptions
            );

            expect(response).toEqual("{\"result\":\"success\"}");
        });

        test("should reject 308 redirect to non-Adyen domain", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(308, "", { Location: "https://evil.com/steal-data" });

            const requestOptions: IRequest.Options = {};
            try {
                await client.request(
                    "https://checkout-test.adyen.com/v71/payments", "{}", config, true, requestOptions
                );
                fail("Expected request to throw");
            } catch (e) {
                expect(e).toBeInstanceOf(Error);
                expect((e as Error).message).toContain("not allowed");
            }
        });

        test("should reject 308 redirect with missing Location header", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(308, "");

            const requestOptions: IRequest.Options = {};
            try {
                await client.request(
                    "https://checkout-test.adyen.com/v71/payments", "{}", config, true, requestOptions
                );
                fail("Expected request to throw");
            } catch (e) {
                expect(e).toBeInstanceOf(Error);
                expect((e as Error).message).toContain("Could not find location");
            }
        });

        test("should not follow 308 redirect when enable308Redirect is false", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
                enable308Redirect: false,
            });

            nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .reply(308, "", { Location: "https://checkout-live.adyen.com/v71/payments" });

            const requestOptions: IRequest.Options = {};
            try {
                await client.request(
                    "https://checkout-test.adyen.com/v71/payments", "{}", config, true, requestOptions
                );
                fail("Expected request to throw");
            } catch (e) {
                expect(e).toBeInstanceOf(HttpClientException);
                if (e instanceof HttpClientException) {
                    expect(e.statusCode).toBe(308);
                }
            }
        });
    });

    describe("createRequest options", () => {
        beforeEach(() => {
            nock.cleanAll();
        });

        test("should include idempotency key header when provided", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            const scope = nock("https://checkout-test.adyen.com", {
                reqheaders: {
                    "Idempotency-Key": "unique-key-123",
                },
            })
                .post("/v71/payments")
                .reply(200, "{\"status\":\"ok\"}");

            const requestOptions: IRequest.Options = { idempotencyKey: "unique-key-123" };
            await client.request(
                "https://checkout-test.adyen.com/v71/payments", "{}", config, true, requestOptions
            );

            expect(scope.isDone()).toBe(true);
        });

        test("should append query params to the path", async () => {
            const config = new Config({
                environment: EnvironmentEnum.TEST,
                apiKey: "test_key",
            });

            const scope = nock("https://checkout-test.adyen.com")
                .post("/v71/payments")
                .query({ pageSize: "10", offset: "0" })
                .reply(200, "{\"status\":\"ok\"}");

            const requestOptions: IRequest.Options = { params: { pageSize: "10", offset: "0" } };
            const response = await client.request(
                "https://checkout-test.adyen.com/v71/payments", "{}", config, true, requestOptions
            );

            expect(response).toEqual("{\"status\":\"ok\"}");
            expect(scope.isDone()).toBe(true);
        });
    });
});
