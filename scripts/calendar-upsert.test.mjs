import assert from "node:assert/strict";
import test from "node:test";
import { upsertCalendarEvents } from "./calendar-upsert.mjs";

const syncTag = "bassic-test";
const entry = {
  key: "facebook-1234567890", sourceId: "1234567890",
  body: { summary: "Test event", start: { dateTime: "2026-12-01T19:00:00", timeZone: "Asia/Tokyo" }, extendedProperties: { private: { sourceId: "1234567890", sourceType: "facebook" } } }
};
function sync(events, entries = [entry]) {
  return upsertCalendarEvents({ calendar: { events }, calendarId: "test-calendar", syncTag, entries });
}

test("isolated lifecycle adds, reschedules and retries one event without deleting withdrawn or manual events", async () => {
  const stored = new Map([["manual", { id: "manual", summary: "Staff-created appointment" }]]);
  const writes = [];
  const api = {
    list: async () => ({ data: { items: structuredClone([...stored.values()]) } }),
    insert: async ({ calendarId, requestBody }) => {
      assert.equal(calendarId, "test-calendar");
      assert.ok(!stored.has(requestBody.id));
      stored.set(requestBody.id, structuredClone(requestBody));
      writes.push("insert");
    },
    patch: async ({ eventId, requestBody }) => {
      assert.ok(stored.has(eventId));
      stored.set(eventId, { ...stored.get(eventId), ...structuredClone(requestBody) });
      writes.push("patch");
    },
    delete: async () => assert.fail("withdrawal requires staff action; automatic deletion is forbidden")
  };
  const original = structuredClone(entry);
  original.body.end = { dateTime: "2026-12-01T21:00:00", timeZone: "Asia/Tokyo" };
  assert.deepEqual(await sync(api, [original]), { inserted: 1, updated: 0, unchanged: 0 });
  const id = [...stored.keys()].find(key => key !== "manual");
  const changed = structuredClone(original);
  changed.body.summary = "Rescheduled test event";
  changed.body.start.dateTime = "2026-12-02T20:00:00";
  changed.body.end.dateTime = "2026-12-02T22:00:00";
  assert.deepEqual(await sync(api, [changed]), { inserted: 0, updated: 1, unchanged: 0 });
  assert.deepEqual(await sync(api, [changed]), { inserted: 0, updated: 0, unchanged: 1 });
  assert.equal(stored.size, 2);
  assert.equal(stored.get(id).start.dateTime, changed.body.start.dateTime);
  assert.deepEqual(await sync(api, []), { inserted: 0, updated: 0, unchanged: 0 });
  assert.equal(stored.size, 2);
  assert.equal(stored.get("manual").summary, "Staff-created appointment");
  assert.deepEqual(writes, ["insert", "patch"]);
});

test("updates the legacy synchronized event, preserving its ID and unrelated properties", async () => {
  const calls = [];
  const old = { id: "legacy-id", summary: "Old title", extendedProperties: { private: { syncTag, sourceId: entry.sourceId, unrelated: "keep" }, shared: { note: "keep" } } };
  const result = await sync({
    list: async () => ({ data: { items: [old] } }),
    patch: async call => calls.push(call),
    insert: async () => assert.fail("must not insert a duplicate"),
    delete: async () => assert.fail("must never delete an event")
  });
  assert.equal(result.updated, 1);
  assert.equal(calls[0].eventId, "legacy-id");
  assert.equal(calls[0].requestBody.extendedProperties.private.unrelated, "keep");
  assert.deepEqual(calls[0].requestBody.extendedProperties.shared, { note: "keep" });
});

test("retry after a lost insert response does not duplicate or rewrite the event", async () => {
  const items = [];
  let calls = 0;
  const api = {
    list: async () => ({ data: { items } }),
    insert: async ({ requestBody }) => { items.push(requestBody); calls++; throw Error("response lost"); },
    patch: async () => assert.fail("unchanged event should not be rewritten")
  };
  await assert.rejects(sync(api), /response lost/);
  const result = await sync(api);
  assert.equal(calls, 1);
  assert.equal(result.unchanged, 1);
  assert.match(items[0].id, /^[0-9a-f]{64}$/);
});

test("reads every list page before writing and leaves unmentioned and manual events intact", async () => {
  const calls = [];
  const api = {
    list: async ({ pageToken }) => {
      calls.push(pageToken || "first");
      return { data: pageToken ? { items: [{ id: "manual" }] } : { items: [], nextPageToken: "second" } };
    },
    insert: async () => { assert.deepEqual(calls, ["first", "second"]); },
    delete: async () => assert.fail("must not delete manual or missing events")
  };
  assert.equal((await sync(api)).inserted, 1);
});

test("pagination failure aborts before any write", async () => {
  await assert.rejects(sync({
    list: async ({ pageToken }) => { if (pageToken) throw Error("unavailable"); return { data: { items: [], nextPageToken: "next" } }; },
    insert: async () => assert.fail("must not write with an incomplete existing-event list")
  }), /unavailable/);
});

test("manual Facebook events are not duplicated or silently adopted, including rescheduled dates", async () => {
  const sourceUrl = "https://www.facebook.com/events/1234567890/";
  for (const [manual, reason] of [
    [{ id: "manual-url", summary: "Old title", description: sourceUrl, start: { dateTime: "2020-01-01T19:00:00+09:00" } }, /FacebookイベントのID/],
    [{ id: "manual-title", summary: "Test event", start: { dateTime: "2026-12-01T10:00:00Z" } }, /予定名と開始日時/],
  ]) {
    await assert.rejects(sync({
      list: async () => ({ data: { items: [manual] } }),
      insert: async () => assert.fail("must not duplicate a manually registered event"),
      patch: async () => assert.fail("must not adopt a manually registered event"),
    }), error => {
      assert.match(error.message, reason);
      assert.match(error.message, /全件の書き込みを停止/);
      assert.doesNotMatch(error.message, /manual-|Old title|1234567890/);
      return true;
    });
  }
});

test("a conflict in a later event prevents changes to earlier events too", async () => {
  const later = { ...entry, key: "facebook-22222222", body: { ...entry.body, summary: "Later event" } };
  await assert.rejects(sync({
    list: async () => ({ data: { items: [{ id: "manual", description: "https://www.facebook.com/events/22222222/" }] } }),
    insert: async () => assert.fail("preflight must finish before any write"),
  }, [entry, later]), /手動登録済み/);
});

test("repeated calendar pagination aborts before writing", async () => {
  await assert.rejects(sync({
    list: async () => ({ data: { items: [], nextPageToken: "repeated" } }),
    insert: async () => assert.fail("must not write with a repeated page"),
  }), /ページが重複/);
});

test("malformed event identities abort before writing", async () => {
  await assert.rejects(sync({
    list: async () => ({ data: { items: [{ summary: "Missing provider ID" }] } }),
    insert: async () => assert.fail("must not write when the existing identities are unknown"),
  }), /IDを確認/);
});

test("duplicate legacy identities abort before any write", async () => {
  const owned = id => ({ id, extendedProperties: { private: { syncTag, sourceId: entry.sourceId } } });
  await assert.rejects(sync({
    list: async () => ({ data: { items: [owned("one"), owned("two")] } }),
    patch: async () => assert.fail("ambiguous events must not be changed")
  }), /重複/);
});

test("an insert collision is reconciled only when the existing event belongs to this source", async () => {
  const conflict = Object.assign(Error("conflict"), { code: 409 });
  let requested;
  const api = {
    list: async () => ({ data: { items: [] } }),
    insert: async ({ requestBody }) => { requested = requestBody; throw conflict; },
    get: async () => ({ data: { ...requested, start: { ...requested.start, dateTime: "2026-12-01T19:00:00+09:00" } } }),
    patch: async () => assert.fail("matching event must not be rewritten")
  };
  assert.equal((await sync(api)).unchanged, 1);
  api.get = async () => ({ data: { id: requested.id, extendedProperties: { private: { syncTag: "someone-else" } } } });
  await assert.rejects(sync(api), /conflict/);
});

test("only a newer staff save may restore an owned cancelled event", async () => {
  let requested, restored;
  const conflict = Object.assign(Error("conflict"), { code: 409 });
  const api = {
    list: async () => ({ data: { items: [] } }),
    insert: async ({ requestBody }) => { requested = requestBody; throw conflict; },
    get: async () => ({ data: { ...requested, status: "cancelled", updated: "2026-11-13T10:00:00Z" } }),
    patch: async ({ requestBody }) => { restored = requestBody; }
  };
  for (const sourceUpdatedAt of [undefined, "invalid", "2026-11-13T09:59:59Z"]) {
    await assert.rejects(sync(api, [{ ...entry, sourceUpdatedAt }]), /conflict/);
    assert.equal(restored, undefined);
  }
  assert.equal((await sync(api, [{ ...entry, sourceUpdatedAt: "2026-11-13T10:00:01Z" }])).updated, 1);
  assert.equal(restored.status, "confirmed");
});
