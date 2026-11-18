# File maintenance

Run `node scripts/maintenance/cleanup_files.mjs` from the project root with the same root `.env.local` Supabase URL and server-only secret key used by bootstrap scripts. Apply the current Files lifecycle migrations first. The command consumes Files-owned cleanup RPCs and has no dependency on Me code.

The command retries protected cleanup tasks only; it does not enumerate or delete arbitrary objects. Claimed files cannot gain new profile references. Referenced files are retained. Successful object deletion is followed by metadata cleanup; failures remain retryable. Missing objects are safe to retry. A run handles up to 1,000 tasks.

Unlinked uploads are retained for at least three hours and until one hour after the actual signed authorization expires. Old replaced/removed pictures become eligible after their profile transaction commits and any original signed upload authorization has expired. Failed attempts back off for five minutes; interrupted claims expire after five minutes.

Profile saves attempt one cleanup batch for their owner. Run or schedule this maintenance command to process expired uploads and deferred failures; no automatic scheduler is installed. Keep credentials out of command-line arguments and logs.
