import NotificationRequest from "../notification/notificationRequest";
import { NotificationItem, NotificationRequestItem } from "../typings/notification/models";

describe("NotificationRequest - extended coverage", () => {

    test("should return undefined when notificationItemContainers is falsy", () => {
        // Create a notification with empty notificationItems array
        // then manually set notificationItemContainers to undefined to test the branch
        const notification = new NotificationRequest({
            live: "false",
            notificationItems: [],
        });

        // Force the containers to be undefined to test the branch
        (notification as { notificationItemContainers: NotificationItem[] | undefined }).notificationItemContainers = undefined;

        expect(notification.notificationItems).toBeUndefined();
    });

    test("should correctly map notificationItemContainers to notificationItems", () => {
        const item: NotificationRequestItem = {
            pspReference: "testPsp",
            originalReference: "testOrig",
            merchantAccountCode: "testMerchant",
            merchantReference: "testRef",
            amount: { currency: "EUR", value: 1000 },
            eventCode: NotificationRequestItem.EventCodeEnum.Authorisation,
            eventDate: "2024-01-01T00:00:00Z",
            paymentMethod: "VISA",
            reason: "reason",
            success: NotificationRequestItem.SuccessEnum.True,
        };

        const notificationItem = {
            NotificationRequestItem: item,
        } as unknown as NotificationItem;

        const notification = new NotificationRequest({
            live: "false",
            notificationItems: [notificationItem],
        });

        expect(notification.notificationItems).toBeDefined();
        expect(notification.notificationItems!.length).toBe(1);
        expect(notification.notificationItems![0].pspReference).toBe("testPsp");
    });

    test("should set live property correctly", () => {
        const notification = new NotificationRequest({
            live: "true",
            notificationItems: [],
        });

        expect(notification.live).toBe("true");
    });

    test("should handle notification with multiple items", () => {
        const item1 = {
            NotificationRequestItem: {
                pspReference: "psp1",
                originalReference: "orig1",
                merchantAccountCode: "merchant1",
                merchantReference: "ref1",
                amount: { currency: "EUR", value: 100 },
                eventCode: "AUTHORISATION",
                eventDate: "2024-01-01T00:00:00Z",
                paymentMethod: "VISA",
                reason: "reason1",
                success: "true",
            },
        } as unknown as NotificationItem;

        const item2 = {
            NotificationRequestItem: {
                pspReference: "psp2",
                originalReference: "orig2",
                merchantAccountCode: "merchant2",
                merchantReference: "ref2",
                amount: { currency: "USD", value: 200 },
                eventCode: "CAPTURE",
                eventDate: "2024-01-02T00:00:00Z",
                paymentMethod: "MC",
                reason: "reason2",
                success: "true",
            },
        } as unknown as NotificationItem;

        const notification = new NotificationRequest({
            live: "false",
            notificationItems: [item1, item2],
        });

        expect(notification.notificationItems).toBeDefined();
        expect(notification.notificationItems!.length).toBe(2);
        expect(notification.notificationItems![0].pspReference).toBe("psp1");
        expect(notification.notificationItems![1].pspReference).toBe("psp2");
    });
});
