import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";

const database = process.env.BP07_TEST_DATABASE;
if (!database || !/^ecube_bp07_(fresh|verification)$/.test(database))
  throw new Error(
    "Set BP07_TEST_DATABASE to an explicitly prepared disposable BP07 database.",
  );
const args = [
  "exec",
  "-i",
  "supabase_db_ecube-itdims",
  "psql",
  "-U",
  "supabase_admin",
  "-d",
  database,
  "-v",
  "ON_ERROR_STOP=1",
  "-Atq",
];
const q = (value) => `'${value.replaceAll("'", "''")}'`;
const json = (value) => `${q(JSON.stringify(value))}::jsonb`;
const start = (sql, onReady = () => {}) => {
  const child = spawn("docker", args, { stdio: ["pipe", "pipe", "pipe"] });
  let out = "",
    err = "",
    ready = false;
  child.stdout.on("data", (chunk) => {
    out += chunk;
    if (!ready && out.includes("BP07_LOCKED")) {
      ready = true;
      onReady();
    }
  });
  child.stderr.on("data", (chunk) => {
    err += chunk;
  });
  child.stdin.end(sql);
  return new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, out: out.trim(), err }));
  });
};
const run = async (sql) => {
  const result = await start(sql);
  assert.equal(result.code, 0, result.err);
  return result.out;
};
const race = async (first, second) => {
  let release;
  const ready = new Promise((resolve) => {
    release = resolve;
  });
  const winner = start(
    `begin; ${first}; select 'BP07_LOCKED'; select pg_sleep(1); commit;`,
    release,
  );
  await Promise.race([
    ready,
    winner.then((result) => {
      throw new Error(
        `First transaction did not reach its barrier: ${result.err}`,
      );
    }),
  ]);
  const loser = start(second);
  const [a, b] = await Promise.all([winner, loser]);
  assert.equal(a.code, 0, a.err);
  assert.notEqual(b.code, 0, "Conflicting second write succeeded");
  return b.err;
};

test(
  "competing picture saves and cleanup-versus-reference races are safe",
  { timeout: 30000 },
  async () => {
    const auth = randomUUID(),
      actor = `__bp07_${randomUUID()}`;
    await run(
      `insert into auth.users(id,email) values(${q(auth)},${q(`${randomUUID()}@example.invalid`)}); insert into public."user"(id,auth_id,name,role,status) values(${q(actor)},${q(auth)},'Concurrent self','AGENT','ACTIVE');`,
    );
    const upload = async () => {
      const task = JSON.parse(
        await run(
          `select public.prepare_file_upload(${q(actor)},${q(auth)},'image.png','image/png',128,'profile-pictures','png');`,
        ),
      );
      await run(
        `insert into storage.objects(bucket_id,name) values('profile-pictures',${q(task.path)});`,
      );
      return task;
    };
    const first = await upload(),
      second = await upload();
    const original = { name: "Concurrent self", picture_file_id: null };
    const save = (id) =>
      `select public.save_me_profile(${q(actor)},${q(auth)},${json(original)},'Concurrent self','replace',${q(id)},'{"mime_type":"image/png","size_bytes":128}',gen_random_uuid())`;
    assert.match(
      await race(save(first.id), `${save(second.id)};`),
      /Profile changed/,
    );
    assert.equal(
      await run(
        `select picture_file_id from public."user" where id=${q(actor)};`,
      ),
      first.id,
    );
    assert.equal(
      await run(
        `select count(*) from public.file where uploaded_by=${q(actor)};`,
      ),
      "1",
    );
    await run(
      `select public.save_me_profile(${q(actor)},${q(auth)},${json({ name: "Concurrent self", picture_file_id: first.id })},'Concurrent self','remove',null,null,gen_random_uuid()); update private.file_lifecycle set available_at=now()-interval '1 second' where id=${q(first.id)};`,
    );
    const reference = `update public."user" set picture_file_id=${q(first.id)} where id=${q(actor)};`;
    assert.match(
      await race(`select public.claim_file_cleanup(${q(actor)})`, reference),
      /scheduled for cleanup/,
    );
    assert.equal(
      await run(
        `select picture_file_id is null from public."user" where id=${q(actor)};`,
      ),
      "t",
    );
  },
);
