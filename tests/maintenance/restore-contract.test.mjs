import test from "node:test";
import assert from "node:assert/strict";
import {
  restoreFingerprint,
  serializeJson,
  sha256,
} from "../../scripts/maintenance/lib/backup-contract.mjs";
import { assertRestorableTarget } from "../../scripts/maintenance/lib/restore-client.mjs";

const createBackup = () => ({
  manifest: {
    format: "ecube-itdims-application-backup",
    version: 1,
    created_at: "2026-11-26T00:00:00.000Z",
    rooms: [{ id: "00000000-0000-4000-8000-000000000001", name: "Area 1" }],
  },
  payloads: {
    users: {
      users: [
        {
          id: "restore-manager",
          name: "Restore Manager",
          username: "restore.manager",
          password: "admin1.2",
          role: "IT",
          status: "ACTIVE",
        },
      ],
    },
    devices: { devices: [] },
    bundles: { bundles: [] },
    deployment: { deployments: [] },
  },
});

const createClient = ({ authUsers = [] } = {}) => ({
  from(table) {
    return {
      select() {
        return this;
      },
      order() {
        return this;
      },
      range(start, end) {
        const rows =
          table === "room"
            ? [{ id: "00000000-0000-4000-8000-000000000001", name: "Area 1" }]
            : [];
        return Promise.resolve({
          data: rows.slice(start, end + 1),
          error: null,
        });
      },
    };
  },
  auth: {
    admin: {
      listUsers: async () => ({
        data: { users: authUsers },
        error: null,
      }),
    },
  },
});

test("restore fingerprints are stable for the same validated package", () => {
  const backup = createBackup();
  const expected = sha256(
    serializeJson({
      format: "ecube-itdims-application-backup",
      version: 1,
      manifest: backup.manifest,
      payloads: backup.payloads,
    }),
  );
  assert.equal(restoreFingerprint(backup), expected);
  assert.equal(restoreFingerprint(backup), restoreFingerprint(backup));
});

test("restore target permits only unlinked Auth accounts marked for this package", async () => {
  const backup = createBackup();
  const fingerprint = restoreFingerprint(backup);
  const account = {
    id: "00000000-0000-4000-8000-000000000002",
    email: "restore.manager@gmail.com",
    app_metadata: { restore_operation: fingerprint },
  };

  const target = await assertRestorableTarget(
    createClient({ authUsers: [account] }),
    backup,
    fingerprint,
  );
  assert.equal(target.empty, false);

  await assert.rejects(
    assertRestorableTarget(
      createClient({
        authUsers: [{ ...account, app_metadata: {} }],
      }),
      backup,
      fingerprint,
    ),
    /unlinked or extra Auth account/,
  );
});
