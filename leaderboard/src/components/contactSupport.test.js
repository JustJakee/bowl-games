import assert from "node:assert/strict";
import test from "node:test";
import { sendSupportRequest, SUPPORT_CATEGORIES, SUPPORT_EMAIL, SupportDeliveryError } from "./contactSupport.js";

const request = {
  category: SUPPORT_CATEGORIES[0],
  email: " player@example.com ",
  message: " I need help signing in. ",
  username: " BowlFan ",
};

test("sends only support fields with category-specific branding", async () => {
  let sent;
  await sendSupportRequest(request, async (url, options) => {
    sent = { url, options };
    return { ok: true, json: async () => ({ success: "true" }) };
  });
  assert.equal(sent.url, `https://formsubmit.co/ajax/${SUPPORT_EMAIL}`);
  assert.equal(sent.options.method, "POST");
  assert.deepEqual(JSON.parse(sent.options.body), {
    category: "Report an Issue",
    email: "player@example.com",
    _replyto: "player@example.com",
    message: "I need help signing in.",
    username: "BowlFan",
    _subject: "[Bowl Games App] New Support Request — Report an Issue",
  });
});

test("username is omitted when unavailable and zero captcha disabling fields are sent", async () => {
  let payload;
  await sendSupportRequest({ ...request, username: "" }, async (_url, options) => {
    payload = JSON.parse(options.body);
    return { ok: true, json: async () => ({ success: true }) };
  });
  assert.equal("username" in payload, false);
  assert.equal("_captcha" in payload, false);
});

test("rejects invalid input before sending", async () => {
  const fetcher = () => { throw new Error("Should not send"); };
  await assert.rejects(sendSupportRequest({ ...request, email: "bad" }, fetcher), /valid reply email/);
  await assert.rejects(sendSupportRequest({ ...request, message: "   " }, fetcher), /Enter a message/);
  await assert.rejects(sendSupportRequest({ ...request, category: "Other" }, fetcher), /support category/);
});

test("distinguishes provider and network failures from field validation", async () => {
  await assert.rejects(
    sendSupportRequest(request, async () => ({ ok: true, json: async () => ({ success: "false" }) })),
    SupportDeliveryError,
  );
  await assert.rejects(
    sendSupportRequest(request, async () => ({ ok: false, json: async () => ({ success: "true" }) })),
    SupportDeliveryError,
  );
  await assert.rejects(
    sendSupportRequest(request, async () => { throw new TypeError("Failed to fetch"); }),
    SupportDeliveryError,
  );
  await assert.rejects(
    sendSupportRequest(request, async () => ({ ok: false, json: async () => { throw new SyntaxError("Web server is down"); } })),
    SupportDeliveryError,
  );
});
