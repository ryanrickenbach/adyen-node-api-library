import NotificationRequest from "../notification/notificationRequest";
import { NotificationItem, NotificationRequestItem } from "../typings/notification/models";
import { ApiConstants } from "../constants/apiConstants";

describe("NotificationRequest", () => {
    it("should return undefined for notificationItems when notificationItemContainers is falsy", () => {
        const notification = new NotificationRequest({
            live: "false",
            notificationItems: undefined as unknown as NotificationItem[],
        });
        expect(notification.notificationItems).toBeUndefined();
    });

    it("should return notification items from containers", () => {
        const expectedSign = "testSign123";
        const notificationRequestItem: NotificationRequestItem = {
            pspReference: "pspReference",
            originalReference: "originalReference",
            merchantAccountCode: "merchantAccount",
            merchantReference: "reference",
            amount: { currency: "EUR", value: 1000 },
            eventCode: NotificationRequestItem.EventCodeEnum.ReportAvailable,
            eventDate: "2019-09-21T11:45:24.637Z",
            paymentMethod: "VISA",
            reason: "reason",
            success: NotificationRequestItem.SuccessEnum.True,
            additionalData: { [ApiConstants.HMAC_SIGNATURE]: expectedSign },
        };

        const notification = new NotificationRequest({
            live: "false",
            notificationItems: [
                { NotificationRequestItem: notificationRequestItem } as unknown as NotificationItem,
            ],
        });

        expect(notification.notificationItems).toBeDefined();
        expect(notification.notificationItems!.length).toBe(1);
        expect(notification.notificationItems![0].pspReference).toBe("pspReference");
    });

    it("should correctly set the live property", () => {
        const notification = new NotificationRequest({
            live: "true",
            notificationItems: [],
        });
        expect(notification.live).toBe("true");
    });
});
