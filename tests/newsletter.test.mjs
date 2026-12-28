import test from "node:test";
import assert from "node:assert/strict";
test("confirmation and broadcast use the same dedicated list", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push([url, options.body && JSON.parse(options.body)]);
    if (url.endsWith("/lists/17")) return Response.json({ name: "Ayaale", totalSubscribers: 3 });
    return url.endsWith("/emailCampaigns")
      ? Response.json({ id: 99 })
      : new Response(null, { status: 204 });
  });
  Object.assign(process.env, {
    NODE_ENV: "production",
    BREVO_LIST_ID: "17",
    BREVO_DOI_TEMPLATE_ID: "18",
    BREVO_API_KEY: "mock",
    BREVO_SENDER_EMAIL: "test@example.com",
  });
  const { subscribe, campaign, audience } = await import("../app/api/newsletter/provider.ts");
  await subscribe("reader@example.com");
  assert.deepEqual(calls[0][1].includeListIds, [17]);
  assert.equal(calls[0][1].templateId, 18);
  assert.match(calls[0][0], /doubleOptinConfirmation$/);
  assert.equal((await audience()).count, 3);
  assert.equal(await campaign("Holiday deals", "<script> & {{test}}"), 99);
  assert.deepEqual(calls[2][1].recipients, { listIds: [17] });
  assert.match(calls[2][1].htmlContent, /href="{{ unsubscribe }}"/);
  assert.doesNotMatch(calls[2][1].htmlContent, /<script>|{{test}}/);
  assert.match(calls[3][0], /emailCampaigns\/99\/sendNow$/);
});
