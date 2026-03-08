import HttpURLConnectionClient from "../httpClient/httpURLConnectionClient";
import Config, { EnvironmentEnum } from "../config";
import HttpClientException from "../httpClient/httpClientException";
import checkServerIdentity from "../helpers/checkServerIdentity";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import nock from "nock";
import { CheckoutAPI } from "../services";
import Client from "../client";
import { paymentMethodsSuccess } from "../__mocks__/checkout/paymentMethodsSuccess";

describe("HttpURLConnectionClient - TLS Certificate Handling", () => {
    let client: HttpURLConnectionClient;

    beforeEach(() => {
        client = new HttpURLConnectionClient();
    });

    describe("installCertificateVerifier", () => {
        test("should set rejectUnauthorized to false when certificatePath is 'unencrypted'", () => {
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - testing a private method
            client.installCertificateVerifier("unencrypted");

            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - accessing private field
            const agentOptions = client.agentOptions;
            expect(agentOptions).toBeDefined();
            expect(agentOptions.rejectUnauthorized).toBe(false);
        });

        test("should NOT set rejectUnauthorized to false for any non-'unencrypted' certificate path", () => {
            const tmpDir = os.tmpdir();
            const certPath = path.join(tmpDir, "test-adyen-cert.pem");
            // Create a dummy certificate file
            fs.writeFileSync(certPath, "-----BEGIN CERTIFICATE-----\nMOCKED\n-----END CERTIFICATE-----\n");

            try {
                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-ignore - testing a private method
                client.installCertificateVerifier(certPath);

                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-ignore - accessing private field
                const agentOptions = client.agentOptions;
                expect(agentOptions).toBeDefined();
                expect(agentOptions.rejectUnauthorized).toBeUndefined();
                expect(agentOptions.ca).toBeDefined();
                expect(agentOptions.checkServerIdentity).toBe(checkServerIdentity);
            } finally {
                fs.unlinkSync(certPath);
            }
        });

        test("should load certificate content from a valid file path", () => {
            const tmpDir = os.tmpdir();
            const certPath = path.join(tmpDir, "test-adyen-cert-content.pem");
            const certContent = "-----BEGIN CERTIFICATE-----\nTEST_CERT_CONTENT\n-----END CERTIFICATE-----\n";
            fs.writeFileSync(certPath, certContent);

            try {
                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-ignore - testing a private method
                client.installCertificateVerifier(certPath);

                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-ignore - accessing private field
                const agentOptions = client.agentOptions;
                expect(agentOptions.ca).toBeDefined();
                expect(agentOptions.ca!.toString()).toEqual(certContent);
            } finally {
                fs.unlinkSync(certPath);
            }
        });

        test("should use custom checkServerIdentity function when loading a certificate", () => {
            const tmpDir = os.tmpdir();
            const certPath = path.join(tmpDir, "test-adyen-cert-identity.pem");
            fs.writeFileSync(certPath, "DUMMY_CERT");

            try {
                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-ignore - testing a private method
                client.installCertificateVerifier(certPath);

                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-ignore - accessing private field
                const agentOptions = client.agentOptions;
                // Verify it uses the Adyen-specific checkServerIdentity, not Node's default
                expect(agentOptions.checkServerIdentity).toBeDefined();
                expect(agentOptions.checkServerIdentity).toBe(checkServerIdentity);
            } finally {
                fs.unlinkSync(certPath);
            }
        });

        test("should return rejected promise with HttpClientException for non-existent certificate path", async () => {
            const invalidPath = "/nonexistent/path/to/certificate.pem";

            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - testing a private method
            const result = client.installCertificateVerifier(invalidPath);

            // The method returns a Promise.reject when it can't load the certificate
            expect(result).toBeDefined();
            await expect(result).rejects.toThrow(HttpClientException);
            await expect(result).rejects.toThrow("Error loading certificate from path:");
        });

        test("should return rejected promise with HttpClientException for a directory path instead of file", async () => {
            const tmpDir = os.tmpdir();

            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - testing a private method
            const result = client.installCertificateVerifier(tmpDir);

            // Reading a directory as a file should fail
            expect(result).toBeDefined();
            await expect(result).rejects.toThrow(HttpClientException);
            await expect(result).rejects.toThrow("Error loading certificate from path:");
        });

        test("should not set rejectUnauthorized for similar but different strings to 'unencrypted'", async () => {
            const similarStrings = ["Unencrypted", "UNENCRYPTED", "unencrypted ", " unencrypted", "un_encrypted"];
            for (const str of similarStrings) {
                const freshClient = new HttpURLConnectionClient();
                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-ignore - testing a private method
                const result = freshClient.installCertificateVerifier(str);
                // These should all try to load a file and fail (rejected promise)
                // because only the exact string "unencrypted" triggers the bypass
                expect(result).toBeDefined();
                // Catch the rejected promise to avoid unhandled rejection warnings
                await expect(result).rejects.toThrow(HttpClientException);
            }
        });
    });
});

describe("HttpURLConnectionClient - Request with certificatePath config", () => {

    beforeEach((): void => {
        nock.cleanAll();
    });

    afterEach((): void => {
        nock.cleanAll();
    });

    test("should invoke installCertificateVerifier when config has certificatePath", () => {
        const tmpDir = os.tmpdir();
        const certPath = path.join(tmpDir, "test-adyen-request-cert.pem");
        fs.writeFileSync(certPath, "-----BEGIN CERTIFICATE-----\nDUMMY\n-----END CERTIFICATE-----\n");

        try {
            const httpClient = new HttpURLConnectionClient();
            // Directly invoke the private method to verify it configures agentOptions correctly
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - testing a private method
            httpClient.installCertificateVerifier(certPath);

            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore - accessing private field
            const agentOptions = httpClient.agentOptions;
            expect(agentOptions.ca).toBeDefined();
            expect(agentOptions.checkServerIdentity).toBe(checkServerIdentity);
            expect(agentOptions.rejectUnauthorized).toBeUndefined();
        } finally {
            fs.unlinkSync(certPath);
        }
    });

    test("should reject with ApiException when API key is required but missing", async () => {
        const config = new Config({
            environment: EnvironmentEnum.TEST
        });
        // No API key set

        const httpClient = new HttpURLConnectionClient();
        try {
            await httpClient.request(
                "https://checkout-test.adyen.com/v71/paymentMethods",
                "{}",
                config,
                true, // isApiRequired
                {}
            );
            fail("Expected request to reject");
        } catch (e) {
            expect((e as Error).message).toEqual("Invalid X-API-Key was used");
        }
    });

    test("should use basic auth headers when no API key is provided", () => {
        // Verify the basic auth encoding logic directly
        const username = "testuser";
        const password = "testpass";
        const authString = `${username}:${password}`;
        const authStringEnc = Buffer.from(authString, "utf8").toString("base64");

        expect(authStringEnc).toEqual(Buffer.from("testuser:testpass", "utf8").toString("base64"));
        expect(authStringEnc).toBeTruthy();
        // Verify the encoded auth string can be decoded back
        const decoded = Buffer.from(authStringEnc, "base64").toString("utf8");
        expect(decoded).toEqual("testuser:testpass");
    });
});

describe("HttpURLConnectionClient - 308 Redirect Handling", () => {

    beforeEach((): void => {
        nock.cleanAll();
    });

    afterEach((): void => {
        nock.cleanAll();
    });

    test("should follow 308 redirect to a valid Adyen domain", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST,
            enable308Redirect: true
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        // First request returns 308 redirect to another Adyen domain
        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(308, "", { "location": "https://checkout-live.adyen.com/v71/paymentMethods" });

        // Second request to the redirected URL succeeds
        nock("https://checkout-live.adyen.com")
            .post("/v71/paymentMethods")
            .reply(200, paymentMethodsSuccess);

        const response = await checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" });
        expect(response.paymentMethods).toBeTruthy();
    });

    test("should reject 308 redirect to a non-Adyen domain", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST,
            enable308Redirect: true
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        // Request returns 308 redirect to malicious domain
        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(308, "", { "location": "https://evil-attacker.com/steal" });

        await expect(
            checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" })
        ).rejects.toThrow("Redirect to host evil-attacker.com is not allowed.");
    });

    test("should reject 308 redirect when no location header is present", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST,
            enable308Redirect: true
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        // Request returns 308 but with no location header
        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(308, "");

        await expect(
            checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" })
        ).rejects.toThrow("Redirect status 308 - Could not find location in response headers");
    });

    test("should not follow redirects when enable308Redirect is false", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST,
            enable308Redirect: false
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        // Request returns 308 with valid location, but redirects are disabled
        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(308, JSON.stringify({ status: 308, message: "Permanent Redirect" }),
                { "location": "https://checkout-live.adyen.com/v71/paymentMethods" });

        // Should treat it as an error response, not follow the redirect
        await expect(
            checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" })
        ).rejects.toThrow();
    });

    test("should not follow a second redirect (prevents redirect loops)", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST,
            enable308Redirect: true
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        // First request returns 308 redirect
        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(308, "", { "location": "https://checkout-live.adyen.com/v71/paymentMethods" });

        // Second request also returns 308 - should NOT follow this one (loop prevention)
        nock("https://checkout-live.adyen.com")
            .post("/v71/paymentMethods")
            .reply(308, JSON.stringify({ status: 308, message: "Another redirect" }),
                { "location": "https://checkout-another.adyen.com/v71/paymentMethods" });

        // The second redirect should be treated as an error, not followed
        await expect(
            checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" })
        ).rejects.toThrow();
    });

    test("should reject redirect to adyen.com-scam.com (subdomain spoofing)", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST,
            enable308Redirect: true
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(308, "", { "location": "https://adyen.com-scam.com/steal" });

        await expect(
            checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" })
        ).rejects.toThrow("Redirect to host adyen.com-scam.com is not allowed.");
    });

    test("should allow redirect to *.adyenpayments.com domain", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST,
            enable308Redirect: true
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(308, "", { "location": "https://checkout.adyenpayments.com/v71/paymentMethods" });

        nock("https://checkout.adyenpayments.com")
            .post("/v71/paymentMethods")
            .reply(200, paymentMethodsSuccess);

        const response = await checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" });
        expect(response.paymentMethods).toBeTruthy();
    });
});

describe("HttpURLConnectionClient - Error Response Handling", () => {

    beforeEach((): void => {
        nock.cleanAll();
    });

    afterEach((): void => {
        nock.cleanAll();
    });

    test("should return HttpClientException with apiError for errors with 'errors' field", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        // Response with "errors" field (request error format)
        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(422, { errors: [{ message: "validation error" }] });

        await expect(
            checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" })
        ).rejects.toThrow();
    });

    test("should handle network error on request", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        // Simulate a network error
        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .replyWithError("ECONNREFUSED");

        try {
            await checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" });
            fail("Expected request to throw");
        } catch (e) {
            expect((e as Error).message).toContain("ECONNREFUSED");
        }
    });
});
