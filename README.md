# Pipedrive Data Sync Assignment

Implements `syncPdPerson()` in `src/index.ts`, which reads `inputData.json`,
maps it onto a Pipedrive person using `mappings.json`, and either updates an
existing person (matched by name) or creates a new one.


## Edge Cases Handled

1. **Mapping points to a field that doesn't exist in `inputData.json`.**
   The provided `mappings.json` actually has this: it maps `phone` to
   `phone.home`, but the real field in `inputData.json` is
   `phoneNumber.home`. Instead of crashing or writing `"undefined"` into
   Pipedrive, the code skips that field and logs a warning
   (`Skipping "phone" - no value found at inputData.phone.home`).

2. **The `name` mapping is missing or empty.**
   `name` is required both to create/update a person in Pipedrive and to
   search for an existing one, so if it can't be resolved, the function
   throws a clear error before making any API calls, instead of sending an
   incomplete request.

3. **Pipedrive returns more than one person with the same exact name.**
   Rather than silently picking one, the code logs a warning showing how
   many matches were found, then falls back to updating the first match so
   the sync still completes predictably.

4. **Missing or invalid environment variables / API errors.**
   If `PIPEDRIVE_API_KEY` or `PIPEDRIVE_COMPANY_DOMAIN` aren't set, or a
   Pipedrive API call fails (bad token, network issue, etc.), the error is
   caught and logged with a readable message instead of an unhandled crash.
