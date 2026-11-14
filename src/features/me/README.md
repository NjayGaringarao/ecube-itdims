# Me

## Feature Description

Allows the signed-in user to edit their own profile picture and account details.

## Capabilities

- Edit picture, name, username, and password; user ID remains read-only.
- Show Reset and Save only when fields differ from saved values.
- Profile and password forms save and reset independently. Password actions appear when either field is filled; Save requires matching values and the password rule.

## Decomposition Rules

The workspace composes the form. The provider owns saved records, drafts, validation, and actions. Components use the feature hook. Keep state independent from other features and preserve drafts across responsive changes.

## Data Flow

Auth email and public profile -> draft -> validation -> save -> saved values.

Username is derived from Auth email; saving maps it to username@gmail.com. Never store passwords or username in the public profile. File selection is limited to profile images, independent of the general file storage model.

## Persistence Contract

The provider starts from the verified App Shell actor and Auth email. Changes still save only for the mounted session. Auth updates and file uploads are not connected; passwords are validated and discarded. Profile images accept JPEG, PNG, and WebP up to 20 MiB.

For integration, add nullable USER.picture_file_id referencing FILE.id. FILE supports all content types with id, bucket, path, original_name, mime_type, size_bytes, nullable uploaded_by referencing USER.id, and created_at. Enforce unique (bucket, path). Store object locations, not expiring URLs. A picture must reference an allowed image type; upload success supplies picture_file_id. File removal/replacement must account for other references before deleting stored objects.
